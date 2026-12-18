-- Central da Casa — migração 0001: base (membros, listas, lembretes, log do WhatsApp)
-- O n8n acessa com a chave service_role (ignora RLS). O painel web usa login + RLS.

create extension if not exists pgcrypto;

-- Casa e membros --------------------------------------------------------------
create table if not exists casas (
  id         uuid primary key default gen_random_uuid(),
  nome       text not null,
  fuso       text not null default 'America/Sao_Paulo',
  criado_em  timestamptz not null default now()
);

create table if not exists membros (
  id            uuid primary key default gen_random_uuid(),
  casa_id       uuid not null references casas(id) on delete cascade,
  nome          text not null,
  whatsapp      text not null unique check (whatsapp ~ '^[0-9]{12,13}$'), -- ex.: 5514999998888
  email         text unique,                                                -- e-mail do login no painel
  auth_user_id  uuid unique references auth.users(id) on delete set null,  -- login no painel
  ativo         boolean not null default true,
  criado_em     timestamptz not null default now()
);

-- Listas ----------------------------------------------------------------------
create table if not exists listas (
  id         uuid primary key default gen_random_uuid(),
  casa_id    uuid not null references casas(id) on delete cascade,
  nome       text not null,
  criado_em  timestamptz not null default now(),
  unique (casa_id, nome)
);

create table if not exists itens_lista (
  id          uuid primary key default gen_random_uuid(),
  lista_id    uuid not null references listas(id) on delete cascade,
  texto       text not null,
  quantidade  text,
  feito       boolean not null default false,
  criado_por  uuid references membros(id) on delete set null,
  criado_em   timestamptz not null default now(),
  feito_em    timestamptz
);
create index if not exists itens_lista_aberto on itens_lista (lista_id) where not feito;

-- Lembretes -------------------------------------------------------------------
create table if not exists lembretes (
  id            uuid primary key default gen_random_uuid(),
  casa_id       uuid not null references casas(id) on delete cascade,
  texto         text not null,
  quando        timestamptz not null,
  recorrencia   text,                          -- null = uma vez; ex.: 'diaria', 'semanal', 'mensal'
  destinatarios uuid[] not null,               -- ids de membros
  criado_por    uuid references membros(id) on delete set null,
  status        text not null default 'pendente'
                check (status in ('pendente','enviando','enviado','cancelado','erro')),
  tentativas    int  not null default 0,
  enviado_em    timestamptz,
  criado_em     timestamptz not null default now()
);
create index if not exists lembretes_pendentes on lembretes (quando) where status = 'pendente';

-- Log de mensagens (auditoria e evita processar a mesma mensagem duas vezes) ----
create table if not exists mensagens (
  id             uuid primary key default gen_random_uuid(),
  casa_id        uuid references casas(id) on delete cascade,
  membro_id      uuid references membros(id) on delete set null,
  direcao        text not null check (direcao in ('entrada','saida')),
  texto          text,
  wa_message_id  text unique,
  criado_em      timestamptz not null default now()
);

-- Pega os lembretes vencidos de forma atômica (o n8n chama a cada minuto) --------
create or replace function pegar_lembretes_vencidos(limite int default 20)
returns setof lembretes
language sql
security definer
set search_path = public
as $$
  update lembretes l
     set status = 'enviando', tentativas = l.tentativas + 1
   where l.id in (
     select id from lembretes
      where status = 'pendente' and quando <= now()
      order by quando
      limit limite
      for update skip locked)
  returning l.*;
$$;
revoke all on function pegar_lembretes_vencidos(int) from public, anon, authenticated;

-- RLS: cada pessoa logada só enxerga a própria casa -----------------------------
create or replace function minhas_casas()
returns setof uuid
language sql stable security definer set search_path = public
as $$ select casa_id from membros where auth_user_id = auth.uid() and ativo $$;

alter table casas       enable row level security;
alter table membros     enable row level security;
alter table listas      enable row level security;
alter table itens_lista enable row level security;
alter table lembretes   enable row level security;
alter table mensagens   enable row level security;

create policy casa_ver       on casas       for select using (id in (select minhas_casas()));
create policy membros_ver    on membros     for select using (casa_id in (select minhas_casas()));
create policy listas_tudo    on listas      for all    using (casa_id in (select minhas_casas()))
                                                       with check (casa_id in (select minhas_casas()));
create policy itens_tudo     on itens_lista for all    using (lista_id in (select id from listas where casa_id in (select minhas_casas())))
                                                       with check (lista_id in (select id from listas where casa_id in (select minhas_casas())));
create policy lembretes_tudo on lembretes   for all    using (casa_id in (select minhas_casas()))
                                                       with check (casa_id in (select minhas_casas()));
create policy mensagens_ver  on mensagens   for select using (casa_id in (select minhas_casas()));

-- Liga o login (auth.users) ao membro pelo e-mail, no primeiro acesso ----------
create or replace function vincular_membro()
returns void
language sql security definer set search_path = public
as $$
  update membros
     set auth_user_id = auth.uid()
   where auth_user_id is null
     and lower(email) = lower(auth.jwt() ->> 'email');
$$;
revoke all on function vincular_membro() from public, anon;
grant execute on function vincular_membro() to authenticated;
