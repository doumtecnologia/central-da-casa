-- Coelho, a central da casa — migração 0012: financeiro da casa
-- Entradas (aluguéis, salários, extras), orçamento por categoria e pedidos de análise para a IA.
-- O painel grava o pedido em `analises`; o n8n busca, monta o contexto com fluxo_mensal/contexto_financeiro,
-- pergunta ao Claude e grava a resposta. Nenhuma chave de IA fica no painel.

create table if not exists entradas (
  id           uuid primary key default gen_random_uuid(),
  casa_id      uuid not null references casas(id) on delete cascade,
  descricao    text not null check (length(descricao) <= 120),
  categoria    text not null default 'aluguel' check (categoria in ('aluguel', 'salario', 'extra', 'outros')),
  valor        numeric(12,2) not null check (valor > 0),
  previsto_em  date not null,
  status       text not null default 'prevista' check (status in ('prevista', 'recebida', 'cancelada')),
  recorrente   boolean not null default true,      -- mensal
  recebida_em  timestamptz,
  recebida_por uuid references membros(id) on delete set null,
  criado_por   uuid references membros(id) on delete set null,
  criado_em    timestamptz not null default now()
);
create index if not exists entradas_casa_data on entradas (casa_id, previsto_em);
alter table entradas enable row level security;
drop policy if exists entradas_tudo on entradas;
create policy entradas_tudo on entradas for all using (casa_id in (select minhas_casas()))
                                          with check (casa_id in (select minhas_casas()));

-- Recebeu: marca e, se for mensal, deixa a do mês seguinte prevista (uma só).
create or replace function receber_entrada(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_membro uuid; v entradas;
begin
  select m.id into v_membro from membros m join entradas e on e.casa_id = m.casa_id
   where e.id = p_id and m.auth_user_id = auth.uid() and m.ativo;
  if v_membro is null then raise exception 'entrada não encontrada'; end if;
  update entradas set status = 'recebida', recebida_em = now(), recebida_por = v_membro
   where id = p_id and status = 'prevista' returning * into v;
  if v.id is not null and v.recorrente and not exists (
       select 1 from entradas
        where casa_id = v.casa_id and sem_acento(descricao) = sem_acento(v.descricao)
          and status <> 'cancelada' and previsto_em > v.previsto_em) then
    insert into entradas (casa_id, descricao, categoria, valor, previsto_em, recorrente, criado_por)
    values (v.casa_id, v.descricao, v.categoria, v.valor, (v.previsto_em + interval '1 month')::date, true, v.criado_por);
  end if;
end;
$$;

create table if not exists orcamentos (
  casa_id   uuid not null references casas(id) on delete cascade,
  categoria text not null check (length(categoria) <= 30),
  limite    numeric(12,2) not null check (limite >= 0),
  primary key (casa_id, categoria)
);
alter table orcamentos enable row level security;
drop policy if exists orcamentos_tudo on orcamentos;
create policy orcamentos_tudo on orcamentos for all using (casa_id in (select minhas_casas()))
                                              with check (casa_id in (select minhas_casas()));

/** Fluxo de caixa: 5 meses para trás, o mês atual e 3 à frente. Itens mensais sem lançamento futuro viram projeção. */
create or replace function fluxo_mensal(p_casa uuid)
returns table (mes text, entradas numeric, saidas numeric, recebido numeric, pago numeric, projetado numeric)
language sql stable security definer set search_path = public as $$
  with hoje as (select (now() at time zone 'America/Sao_Paulo')::date as d),
  meses as (
    select g::date as ini from hoje,
      generate_series(date_trunc('month', hoje.d) - interval '5 months', date_trunc('month', hoje.d) + interval '3 months', interval '1 month') g
  ),
  mov as (
    select 'e'::text as tipo, sem_acento(descricao) as chave, valor, previsto_em as dia, status = 'recebida' as feito, recorrente
      from entradas where casa_id = p_casa and status <> 'cancelada'
    union all
    select 's', sem_acento(descricao), coalesce(valor, 0), vencimento, status = 'paga', recorrente
      from contas where casa_id = p_casa and status <> 'cancelada'
  ),
  ultimos as (
    select distinct on (tipo, chave) tipo, chave, valor, dia from mov where recorrente order by tipo, chave, dia desc
  ),
  proj as (
    select u.tipo, u.valor, m.ini from ultimos u, meses m, hoje
     where m.ini > date_trunc('month', u.dia) and m.ini >= date_trunc('month', hoje.d)
  ),
  tudo as (
    select tipo, valor, date_trunc('month', dia)::date as ini, feito, false as proj from mov
    union all
    select tipo, valor, ini, false, true from proj
  )
  select to_char(m.ini, 'YYYY-MM'),
         coalesce(sum(t.valor) filter (where t.tipo = 'e'), 0),
         coalesce(sum(t.valor) filter (where t.tipo = 's'), 0),
         coalesce(sum(t.valor) filter (where t.tipo = 'e' and t.feito), 0),
         coalesce(sum(t.valor) filter (where t.tipo = 's' and t.feito), 0),
         coalesce(sum(case when t.tipo = 'e' then t.valor else -t.valor end) filter (where t.proj), 0)
    from meses m left join tudo t on t.ini = m.ini
   group by m.ini order by m.ini;
$$;

/** O que o Claude recebe para pensar junto: fluxo por mês, lançamentos de ~6 meses, gasto por categoria e orçamento. */
create or replace function contexto_financeiro(p_casa uuid)
returns jsonb language sql stable security definer set search_path = public as $$
  with hoje as (select (now() at time zone 'America/Sao_Paulo')::date as d)
  select jsonb_build_object(
    'hoje', hoje.d,
    'fluxo_por_mes', (select jsonb_agg(to_jsonb(f) order by f.mes) from fluxo_mensal(p_casa) f),
    'entradas', coalesce((select jsonb_agg(jsonb_build_object('descricao', descricao, 'categoria', categoria, 'valor', valor,
                   'data', previsto_em, 'status', status, 'mensal', recorrente) order by previsto_em)
                  from entradas where casa_id = p_casa and status <> 'cancelada' and previsto_em between hoje.d - 185 and hoje.d + 100), '[]'),
    'saidas', coalesce((select jsonb_agg(jsonb_build_object('descricao', descricao, 'categoria', categoria, 'valor', valor,
                   'vencimento', vencimento, 'status', case when prevista then 'previsao' else status end, 'mensal', recorrente) order by vencimento)
                  from contas where casa_id = p_casa and status <> 'cancelada' and vencimento between hoje.d - 185 and hoje.d + 100), '[]'),
    'gasto_por_categoria_6_meses', coalesce((select jsonb_agg(jsonb_build_object('categoria', categoria, 'total', total, 'contas', n) order by total desc)
                  from (select categoria, round(sum(valor), 2) as total, count(*) as n from contas
                         where casa_id = p_casa and status = 'paga' and vencimento >= hoje.d - 185 group by categoria) x), '[]'),
    'orcamento_mensal', coalesce((select jsonb_object_agg(categoria, limite) from orcamentos where casa_id = p_casa), '{}')
  ) from hoje;
$$;

create table if not exists analises (
  id            uuid primary key default gen_random_uuid(),
  casa_id       uuid not null references casas(id) on delete cascade,
  pergunta      text not null check (length(pergunta) between 3 and 500),
  resposta      text,
  status        text not null default 'pendente' check (status in ('pendente', 'processando', 'feita', 'erro')),
  criado_por    uuid references membros(id) on delete set null,
  criado_em     timestamptz not null default now(),
  respondida_em timestamptz
);
create index if not exists analises_casa on analises (casa_id, criado_em desc);
alter table analises enable row level security;
drop policy if exists analises_ver on analises;
drop policy if exists analises_pedir on analises;
create policy analises_ver on analises for select using (casa_id in (select minhas_casas()));
-- Pedido novo só como pendente e no máximo 20 por hora por casa (cada um custa uma chamada ao Claude).
create policy analises_pedir on analises for insert with check (
  casa_id in (select minhas_casas()) and status = 'pendente' and resposta is null
  and (select count(*) from analises a where a.casa_id = analises.casa_id and a.criado_em > now() - interval '1 hour') < 20
);

-- n8n: pega até 2 pedidos (recentes) e já leva o contexto. Pedidos travados viram erro.
create or replace function pegar_analises()
returns table (id uuid, pergunta text, contexto jsonb)
language plpgsql security definer set search_path = public as $$
begin
  update analises set status = 'erro', resposta = 'Demorou demais para responder. Tente de novo.', respondida_em = now()
   where status = 'processando' and criado_em < now() - interval '3 minutes';
  return query
  update analises a set status = 'processando'
   where a.id in (select x.id from analises x
                   where x.status = 'pendente' and x.criado_em > now() - interval '10 minutes'
                   order by x.criado_em limit 2 for update skip locked)
  returning a.id, a.pergunta, contexto_financeiro(a.casa_id);
end;
$$;

create or replace function responder_analise(p_id uuid, p_resposta text, p_ok boolean default true)
returns void language sql security definer set search_path = public as $$
  update analises set resposta = left(coalesce(nullif(p_resposta, ''), 'Não consegui analisar agora.'), 6000),
                      status = case when p_ok then 'feita' else 'erro' end, respondida_em = now()
   where id = p_id and status = 'processando';
$$;

revoke all on function receber_entrada(uuid) from public, anon;
grant execute on function receber_entrada(uuid) to authenticated;
revoke all on function fluxo_mensal(uuid) from public, anon, authenticated;
revoke all on function contexto_financeiro(uuid) from public, anon, authenticated;
revoke all on function pegar_analises() from public, anon, authenticated;
revoke all on function responder_analise(uuid, text, boolean) from public, anon, authenticated;

-- Painel: o fluxo da casa de quem está logado (mesma conta do n8n, uma fonte só).
create or replace function meu_fluxo_mensal()
returns table (mes text, entradas numeric, saidas numeric, recebido numeric, pago numeric, projetado numeric)
language sql stable security definer set search_path = public as $$
  select f.* from fluxo_mensal((select casa_id from membros where auth_user_id = auth.uid() and ativo limit 1)) f;
$$;
revoke all on function meu_fluxo_mensal() from public, anon;
grant execute on function meu_fluxo_mensal() to authenticated;
