-- Coelho, a central da casa — migração 0020: quem mudou o modo e resposta conforme a hora.
-- 1) Quem liga/desliga o alarme ou a casa vazia pelo Telegram já recebe a resposta do Coelho;
--    o aviso do vigia ("Alarme da noite desligado") vai só para os outros moradores.
--    Mudanças fora do Telegram (6h automática, Home Assistant, painel) continuam avisando todo mundo.
-- 2) "desliga o alarme" de dia não responde mais "Boa noite!".

alter table casas add column if not exists modo_por_membro uuid references membros(id) on delete set null;
alter table casas add column if not exists modo_por_em timestamptz;

do $$
begin
  if not exists (select 1 from pg_proc where proname = 'processar_comando_visita') then
    alter function processar_comando(text, text, text, jsonb) rename to processar_comando_visita;
  end if;
end $$;
revoke all on function processar_comando_visita(text, text, text, jsonb) from public, anon, authenticated;

create or replace function processar_comando(p_whatsapp text, p_wa_id text, p_texto text, p_acao jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v        jsonb := processar_comando_visita(p_whatsapp, p_wa_id, p_texto, p_acao);
  v_tipo   text := coalesce(p_acao ->> 'tipo', '');
  v_membro membros;
  v_hora   int := extract(hour from now() at time zone 'America/Sao_Paulo');
  v_texto  text;
begin
  if v is null or v ->> 'ha_servico' is null then return v; end if;
  v_membro := membro_por_whatsapp(p_whatsapp);
  if v_membro.id is null then return v; end if;
  update casas set modo_por_membro = v_membro.id, modo_por_em = now() where id = v_membro.casa_id;

  if v_tipo in ('alarme', 'sim_nao') and v ->> 'ha_servico' = 'turn_off' and v_hora between 6 and 17 then
    v_texto := E'🌅 Alarme da noite desligado. As câmeras de fora param de vigiar.';
    update mensagens set texto = v_texto
     where id = (select id from mensagens where membro_id = v_membro.id and direcao = 'saida' order by criado_em desc limit 1);
    v := v || jsonb_build_object('resposta', v_texto);
  end if;
  return v;
end;
$$;
revoke all on function processar_comando(text, text, text, jsonb) from public, anon, authenticated;

-- n8n (vigia): agora diz também quem acabou de mudar o modo (últimos 90 s), para não repetir o aviso para essa pessoa.
drop function if exists contexto_vigia();
create function contexto_vigia()
returns table (telegram_id bigint, nome text, visita text, mudou_modo boolean)
language sql stable security definer set search_path = public as $$
  select m.telegram_id, m.nome, visita_agora(m.casa_id),
         coalesce(c.modo_por_membro = m.id and c.modo_por_em > now() - interval '90 seconds', false)
    from membros m join casas c on c.id = m.casa_id
   where m.ativo and m.telegram_id is not null;
$$;
revoke all on function contexto_vigia() from public, anon, authenticated;
