-- Coelho, a central da casa — migração 0017: casa fora do ar e visitas combinadas
-- 1) Batimento: o n8n avisa a cada minuto que está vivo e se o Home Assistant responde. Um job do próprio Supabase
--    (pg_cron + pg_net) confere: 5 min sem sinal → mensagem no Telegram direto pela API, sem depender do notebook.
--    O token do bot fica no Vault do Supabase (segredo "telegram_bot_token", cadastrado pelo morador).
-- 2) Visitas: "a diarista vem quinta das 8 às 12" — os avisos nesse horário dizem quem provavelmente é.

alter table casas add column if not exists ultimo_batimento timestamptz;
alter table casas add column if not exists ha_ok_em timestamptz;
alter table casas add column if not exists fora_desde timestamptz;   -- preenchido quando o aviso de fora do ar saiu

-- n8n (a cada minuto). Devolve se a casa acabou de voltar, para o n8n avisar.
create or replace function batimento(p_ha_ok boolean)
returns table (voltou boolean, minutos_fora int)
language plpgsql security definer set search_path = public as $$
declare v casas;
begin
  select * into v from casas limit 1;
  update casas set ultimo_batimento = now(), ha_ok_em = case when p_ha_ok then now() else ha_ok_em end,
                   fora_desde = case when p_ha_ok then null else fora_desde end
   where id = v.id;
  voltou := v.fora_desde is not null and p_ha_ok;
  minutos_fora := case when voltou then greatest(1, extract(epoch from now() - v.fora_desde)::int / 60) else 0 end;
  return next;
end;
$$;
revoke all on function batimento(boolean) from public, anon, authenticated;

-- Visitas combinadas ----------------------------------------------------------
create table if not exists visitas (
  id         uuid primary key default gen_random_uuid(),
  casa_id    uuid not null references casas(id) on delete cascade,
  nome       text not null check (length(nome) <= 60),
  inicio     timestamptz not null,
  fim        timestamptz not null check (fim > inicio),
  semanal    boolean not null default false,   -- repete no mesmo dia da semana e horário
  ativo      boolean not null default true,
  criado_por uuid references membros(id) on delete set null,
  criado_em  timestamptz not null default now()
);
alter table visitas enable row level security;
drop policy if exists visitas_tudo on visitas;
create policy visitas_tudo on visitas for all using (casa_id in (select minhas_casas())) with check (casa_id in (select minhas_casas()));

/** Visita acontecendo agora (ou nos próximos/últimos 15 min). */
create or replace function visita_agora(p_casa uuid)
returns text language sql stable security definer set search_path = public as $$
  with agora as (select now() at time zone 'America/Sao_Paulo' as t)
  select v.nome || ' (' || to_char(v.inicio at time zone 'America/Sao_Paulo', 'HH24:MI') || '–'
         || to_char(v.fim at time zone 'America/Sao_Paulo', 'HH24:MI') || ')'
    from visitas v, agora a
   where v.casa_id = p_casa and v.ativo and v.inicio <= now() + interval '15 minutes'
     and (
       (not v.semanal and now() between v.inicio - interval '15 minutes' and v.fim + interval '15 minutes')
       or (v.semanal and extract(dow from a.t) = extract(dow from v.inicio at time zone 'America/Sao_Paulo')
           and a.t::time between (v.inicio at time zone 'America/Sao_Paulo')::time - interval '15 minutes'
                             and (v.fim at time zone 'America/Sao_Paulo')::time + interval '15 minutes')
     )
   order by v.inicio limit 1;
$$;

-- n8n (vigia): quem recebe e se há visita agora, numa chamada só.
create or replace function contexto_vigia()
returns table (telegram_id bigint, nome text, visita text)
language sql stable security definer set search_path = public as $$
  select m.telegram_id, m.nome, visita_agora(m.casa_id) from membros m where m.ativo and m.telegram_id is not null;
$$;
revoke all on function visita_agora(uuid) from public, anon, authenticated;
revoke all on function contexto_vigia() from public, anon, authenticated;

-- Porteiro: visita, ver_visitas, cancelar_visita.
do $$
begin
  if not exists (select 1 from pg_proc where proname = 'processar_comando_alarme') then
    alter function processar_comando(text, text, text, jsonb) rename to processar_comando_alarme;
  end if;
end $$;
revoke all on function processar_comando_alarme(text, text, text, jsonb) from public, anon, authenticated;

create or replace function processar_comando(p_whatsapp text, p_wa_id text, p_texto text, p_acao jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_tipo     text := coalesce(p_acao ->> 'tipo', '');
  v_membro   membros;
  v_resposta text;
  v_base     jsonb;
  v_visita   visitas;
  v_lista    text;
  v_dias     text[] := array['domingo','segunda','terça','quarta','quinta','sexta','sábado'];
begin
  if v_tipo = 'ajuda' then
    v_base := processar_comando_alarme(p_whatsapp, p_wa_id, p_texto, p_acao);
    if v_base is null then return null; end if;
    return v_base || jsonb_build_object('resposta', (v_base ->> 'resposta')
      || E'\n👋 *Visitas*: *a diarista vem quinta das 8 às 12* / *visitas* / *cancela a visita da diarista*');
  end if;
  if v_tipo not in ('visita', 'ver_visitas', 'cancelar_visita') then
    return processar_comando_alarme(p_whatsapp, p_wa_id, p_texto, p_acao);
  end if;

  v_membro := membro_por_whatsapp(p_whatsapp);
  if v_membro.id is null then return null; end if;
  insert into mensagens (casa_id, membro_id, direcao, texto, wa_message_id)
  values (v_membro.casa_id, v_membro.id, 'entrada', p_texto, p_wa_id)
  on conflict (wa_message_id) do nothing;
  if not found then return null; end if;

  case v_tipo
  when 'visita' then
    begin
      insert into visitas (casa_id, nome, inicio, fim, semanal, criado_por)
      values (v_membro.casa_id, left(upper(left(trim(p_acao ->> 'nome'), 1)) || substr(trim(p_acao ->> 'nome'), 2), 60), (p_acao ->> 'inicio')::timestamptz, (p_acao ->> 'fim')::timestamptz,
              coalesce((p_acao ->> 'semanal')::boolean, false), v_membro.id)
      returning * into v_visita;
      v_resposta := E'👋 Anotei: *' || v_visita.nome || '* ' ||
        case when v_visita.semanal then 'toda ' || v_dias[extract(dow from v_visita.inicio at time zone 'America/Sao_Paulo')::int + 1]
             else quando_curto(v_visita.inicio) end
        || ', das ' || to_char(v_visita.inicio at time zone 'America/Sao_Paulo', 'HH24:MI') || ' às ' || to_char(v_visita.fim at time zone 'America/Sao_Paulo', 'HH24:MI')
        || E'.\nSe as câmeras pegarem movimento nesse horário, eu aviso que provavelmente é ' || case when v_visita.nome ~* '^(a|o) ' then lower(v_visita.nome) else v_visita.nome end || '.';
    exception when others then
      v_resposta := E'Não consegui entender o horário da visita 🤔 Ex.: *a diarista vem quinta das 8 às 12*.';
    end;

  when 'ver_visitas' then
    select string_agg('• ' || nome || ' — ' ||
             case when semanal then 'toda ' || v_dias[extract(dow from inicio at time zone 'America/Sao_Paulo')::int + 1]
                  else quando_curto(inicio) end
             || ', ' || to_char(inicio at time zone 'America/Sao_Paulo', 'HH24:MI') || '–' || to_char(fim at time zone 'America/Sao_Paulo', 'HH24:MI'),
             E'\n' order by inicio)
      into v_lista
      from visitas where casa_id = v_membro.casa_id and ativo and (semanal or fim > now());
    v_resposta := E'👋 *Visitas combinadas*\n' || coalesce(v_lista, 'Nenhuma. Ex.: *a diarista vem quinta das 8 às 12*.');

  when 'cancelar_visita' then
    with c as (
      update visitas set ativo = false
       where id = (select id from visitas where casa_id = v_membro.casa_id and ativo
                      and (coalesce(p_acao ->> 'busca', '') = '' or sem_acento(nome) like '%' || sem_acento(p_acao ->> 'busca') || '%')
                    order by criado_em desc limit 1)
      returning nome)
    select nome into v_lista from c;
    v_resposta := coalesce(E'🗑️ Visita de *' || v_lista || '* cancelada.', 'Não achei essa visita 🤔 Mande *visitas* para ver a lista.');
  end case;

  insert into mensagens (casa_id, membro_id, direcao, texto) values (v_membro.casa_id, v_membro.id, 'saida', v_resposta);
  return jsonb_build_object('resposta', v_resposta, 'para', p_whatsapp);
end;
$$;
revoke all on function processar_comando(text, text, text, jsonb) from public, anon, authenticated;
