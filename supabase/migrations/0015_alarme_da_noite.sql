-- Coelho, a central da casa — migração 0015: alarme da noite
-- Às 20h o Coelho pergunta no Telegram se liga o alarme e repete a cada 15 min até alguém responder (até 23h45).
-- Alarme ligado: câmeras de fora vigiam; movimento → foto, sirene e aviso na Alexa, alerta crítico no celular;
-- sem "ok" o Coelho insiste a cada 2 minutos (sirene, Alexa e alerta crítico), até 3 vezes. Desliga sozinho às 6h (automação no Home Assistant).
-- O estado do alarme vive no Home Assistant (input_boolean.alarme_noite); aqui fica a conversa.

alter table casas add column if not exists alarme_pergunta_dia date;      -- dia (noite) em que a pergunta foi feita
alter table casas add column if not exists alarme_respondido_dia date;    -- dia em que alguém respondeu
alter table casas add column if not exists alarme_disparo_em timestamptz; -- último disparo
alter table casas add column if not exists alarme_disparo_local text;
alter table casas add column if not exists alarme_visto_em timestamptz;   -- alguém respondeu "ok" depois do disparo

-- n8n (a cada 15 min, das 20h às 23h45): quem precisa receber a pergunta agora.
create or replace function alarme_perguntar()
returns table (telegram_id bigint, nome text)
language plpgsql security definer set search_path = public as $$
declare v_hoje date := (now() at time zone 'America/Sao_Paulo')::date; v_casa casas;
begin
  select * into v_casa from casas limit 1;
  if v_casa.id is null or v_casa.alarme_respondido_dia = v_hoje then return; end if;
  update casas set alarme_pergunta_dia = v_hoje where id = v_casa.id;
  return query select m.telegram_id, m.nome from membros m where m.casa_id = v_casa.id and m.ativo and m.telegram_id is not null;
end;
$$;

-- n8n (vigia): o alarme disparou.
drop function if exists alarme_disparou(text);
create function alarme_disparou(p_local text)
returns table (disparo timestamptz) language sql security definer set search_path = public as $$
  update casas set alarme_disparo_em = now(), alarme_disparo_local = left(p_local, 80), alarme_visto_em = null
   where id = (select id from casas limit 1)
  returning alarme_disparo_em;
$$;

-- n8n (a cada 2 min depois do disparo): ninguém respondeu? Devolve uma linha por morador (vazio = alguém respondeu ok).
drop function if exists alarme_quem_ligar(timestamptz);
create function alarme_quem_ligar(p_disparo timestamptz)
returns table (telefone text, nome text, local text)
language sql stable security definer set search_path = public as $$
  select '+' || m.whatsapp, m.nome, coalesce(c.alarme_disparo_local, 'casa') from casas c join membros m on m.casa_id = c.id and m.ativo
   where c.alarme_disparo_em = p_disparo and (c.alarme_visto_em is null or c.alarme_visto_em < c.alarme_disparo_em);
$$;

-- Porteiro: alarme, resposta da pergunta das 20h e "ok" depois de um disparo.
do $$
begin
  if not exists (select 1 from pg_proc where proname = 'processar_comando_modo') then
    alter function processar_comando(text, text, text, jsonb) rename to processar_comando_modo;
  end if;
end $$;
revoke all on function processar_comando_modo(text, text, text, jsonb) from public, anon, authenticated;

create or replace function processar_comando(p_whatsapp text, p_wa_id text, p_texto text, p_acao jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_tipo     text := coalesce(p_acao ->> 'tipo', '');
  v_membro   membros;
  v_casa     casas;
  v_hoje     date := (now() at time zone 'America/Sao_Paulo')::date;
  v_ligar    boolean;
  v_resposta text;
  v_base     jsonb;
  v_servico  text;
begin
  if v_tipo = 'ajuda' then
    v_base := processar_comando_modo(p_whatsapp, p_wa_id, p_texto, p_acao);
    if v_base is null then return null; end if;
    return v_base || jsonb_build_object('resposta', (v_base ->> 'resposta')
      || E'\n🚨 *Alarme da noite*: *liga o alarme* / *desliga o alarme* (às 20h eu pergunto)');
  end if;
  if v_tipo not in ('alarme', 'sim_nao', 'visto') then
    return processar_comando_modo(p_whatsapp, p_wa_id, p_texto, p_acao);
  end if;

  v_membro := membro_por_whatsapp(p_whatsapp);
  if v_membro.id is null then return null; end if;
  select * into v_casa from casas where id = v_membro.casa_id;

  -- "sim"/"não" só valem como resposta da pergunta do alarme feita hoje e ainda sem resposta.
  if v_tipo = 'sim_nao' and not coalesce(v_casa.alarme_pergunta_dia = v_hoje and v_casa.alarme_respondido_dia is distinct from v_hoje, false) then
    return processar_comando_modo(p_whatsapp, p_wa_id, p_texto, '{"tipo":"desconhecido"}'::jsonb);
  end if;
  -- "ok" só vale até 30 min depois de um disparo.
  if v_tipo = 'visto' and (v_casa.alarme_disparo_em is null or v_casa.alarme_disparo_em < now() - interval '30 minutes') then
    return processar_comando_modo(p_whatsapp, p_wa_id, p_texto, '{"tipo":"desconhecido"}'::jsonb);
  end if;

  insert into mensagens (casa_id, membro_id, direcao, texto, wa_message_id)
  values (v_membro.casa_id, v_membro.id, 'entrada', p_texto, p_wa_id)
  on conflict (wa_message_id) do nothing;
  if not found then return null; end if;

  if v_tipo = 'visto' then
    update casas set alarme_visto_em = now() where id = v_casa.id;
    v_resposta := E'✅ Entendido, ' || split_part(v_membro.nome, ' ', 1) || E'. Parei de insistir.\nO alarme continua ligado; mande *desliga o alarme* se quiser desligar.';
  else
    v_ligar := coalesce((p_acao ->> 'ligar')::boolean, (p_acao ->> 'sim')::boolean, true);
    update casas set alarme_respondido_dia = v_hoje where id = v_casa.id;
    v_servico := case when v_ligar then 'turn_on' else 'turn_off' end;
    v_resposta := case when v_ligar
      then E'🚨 *Alarme da noite ligado.*\nAs câmeras de fora (entrada e fundo) estão vigiando. Se algo se mexer: foto aqui, sirene e aviso na Alexa e alerta no celular. Sem *ok*, eu insisto a cada 2 minutos.\nDesliga sozinho às 6h ou com *desliga o alarme*.'
      else E'🌙 Combinado, sem alarme hoje. Boa noite!' end;
  end if;

  insert into mensagens (casa_id, membro_id, direcao, texto) values (v_membro.casa_id, v_membro.id, 'saida', v_resposta);
  return jsonb_build_object('resposta', v_resposta, 'para', p_whatsapp)
         || case when v_servico is not null then jsonb_build_object('ha_servico', v_servico, 'ha_entidade', 'input_boolean.alarme_noite') else '{}'::jsonb end;
end;
$$;

revoke all on function processar_comando(text, text, text, jsonb) from public, anon, authenticated;
revoke all on function alarme_perguntar() from public, anon, authenticated;
revoke all on function alarme_disparou(text) from public, anon, authenticated;
revoke all on function alarme_quem_ligar(timestamptz) from public, anon, authenticated;
