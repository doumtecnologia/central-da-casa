-- Coelho, a central da casa — migração 0014: modo casa vazia
-- "saímos" / "modo viagem" liga; "voltamos" / "chegamos" desliga. O estado manda no Home Assistant
-- (input_boolean.casa_vazia); o vigia do n8n avisa no Telegram tudo o que as câmeras e sensores virem.

alter table casas add column if not exists casa_vazia boolean not null default false;
alter table casas add column if not exists casa_vazia_desde timestamptz;
alter table casas add column if not exists casa_vazia_por uuid references membros(id) on delete set null;

-- Histórico do que o vigia avisou (o painel mostra depois).
create table if not exists alertas (
  id        uuid primary key default gen_random_uuid(),
  casa_id   uuid not null references casas(id) on delete cascade,
  origem    text not null check (length(origem) <= 120),   -- entidade do Home Assistant
  texto     text not null check (length(texto) <= 500),
  modo      text not null default 'casa_vazia',
  criado_em timestamptz not null default now()
);
create index if not exists alertas_casa on alertas (casa_id, criado_em desc);
alter table alertas enable row level security;
drop policy if exists alertas_ver on alertas;
create policy alertas_ver on alertas for select using (casa_id in (select minhas_casas()));

-- Para o vigia: quem recebe os avisos (todos os moradores com Telegram).
create or replace function moradores_telegram()
returns table (casa_id uuid, telegram_id bigint, nome text)
language sql stable security definer set search_path = public as $$
  select casa_id, telegram_id, nome from membros where ativo and telegram_id is not null;
$$;

create or replace function registrar_alerta(p_origem text, p_texto text)
returns void language sql security definer set search_path = public as $$
  insert into alertas (casa_id, origem, texto) select id, left(p_origem, 120), left(p_texto, 500) from casas limit 1;
$$;

-- Porteiro: modo_casa entra antes do corpo anterior.
do $$
begin
  if not exists (select 1 from pg_proc where proname = 'processar_comando_fin') then
    alter function processar_comando(text, text, text, jsonb) rename to processar_comando_fin;
  end if;
end $$;
revoke all on function processar_comando_fin(text, text, text, jsonb) from public, anon, authenticated;

create or replace function processar_comando(p_whatsapp text, p_wa_id text, p_texto text, p_acao jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_membro   membros;
  v_ligar    boolean;
  v_casa     casas;
  v_resposta text;
  v_base     jsonb;
begin
  if coalesce(p_acao ->> 'tipo', '') = 'ajuda' then
    v_base := processar_comando_fin(p_whatsapp, p_wa_id, p_texto, p_acao);
    if v_base is null then return null; end if;
    return v_base || jsonb_build_object('resposta', (v_base ->> 'resposta')
      || E'\n\n🔒 *Casa vazia*: *saímos* liga o vigia das câmeras / *voltamos* desliga');
  end if;
  if coalesce(p_acao ->> 'tipo', '') <> 'modo_casa' then
    return processar_comando_fin(p_whatsapp, p_wa_id, p_texto, p_acao);
  end if;

  v_membro := membro_por_whatsapp(p_whatsapp);
  if v_membro.id is null then return null; end if;
  insert into mensagens (casa_id, membro_id, direcao, texto, wa_message_id)
  values (v_membro.casa_id, v_membro.id, 'entrada', p_texto, p_wa_id)
  on conflict (wa_message_id) do nothing;
  if not found then return null; end if;

  v_ligar := coalesce((p_acao ->> 'ligar')::boolean, true);
  select * into v_casa from casas where id = v_membro.casa_id;

  if v_ligar and v_casa.casa_vazia then
    v_resposta := E'🔒 O modo casa vazia já está ligado desde ' || quando_curto(v_casa.casa_vazia_desde) || E'.\nMande *voltamos* para desligar.';
  elsif not v_ligar and not v_casa.casa_vazia then
    v_resposta := E'🏠 O modo casa vazia já está desligado.';
  else
    update casas set casa_vazia = v_ligar, casa_vazia_desde = case when v_ligar then now() end,
                     casa_vazia_por = v_membro.id
     where id = v_membro.casa_id;
    v_resposta := case when v_ligar
      then E'🔒 *Modo casa vazia ligado.*\nEstou de olho: qualquer movimento nas câmeras eu aviso aqui, com foto, para vocês dois.\nQuem vier em casa nesses dias também vai aparecer nos avisos.\n\nMande *voltamos* quando chegarem.'
      else E'🏠 *Bem-vindos de volta!* Modo casa vazia desligado; as câmeras param de avisar.' end;
  end if;

  insert into mensagens (casa_id, membro_id, direcao, texto) values (v_membro.casa_id, v_membro.id, 'saida', v_resposta);
  return jsonb_build_object('resposta', v_resposta, 'para', p_whatsapp,
                            'ha_servico', case when v_ligar then 'turn_on' else 'turn_off' end);
end;
$$;

revoke all on function processar_comando(text, text, text, jsonb) from public, anon, authenticated;
revoke all on function moradores_telegram() from public, anon, authenticated;
revoke all on function registrar_alerta(text, text) from public, anon, authenticated;
