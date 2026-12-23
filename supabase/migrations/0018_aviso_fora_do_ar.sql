-- Coelho, a central da casa — migração 0018: aviso de "casa fora do ar" pelo próprio Supabase
-- Precisa das extensões pg_cron e pg_net e do segredo "telegram_bot_token" no Vault (cadastrado pelo morador,
-- em Project Settings → Vault; nunca vai para o repositório).

create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

create or replace function verificar_batimento()
returns void language plpgsql security definer set search_path = public, extensions as $$
declare
  v_casa  casas;
  v_token text;
  v_texto text;
  m       record;
begin
  select * into v_casa from casas limit 1;
  if v_casa.id is null or v_casa.fora_desde is not null then return; end if;   -- já avisou
  if v_casa.ultimo_batimento is null then return; end if;                    -- ainda nunca bateu

  if v_casa.ultimo_batimento < now() - interval '5 minutes' then
    v_texto := '⚠️ A casa ficou fora do ar: o notebook (Home Assistant e n8n) não dá sinal desde '
               || to_char(v_casa.ultimo_batimento at time zone 'America/Sao_Paulo', 'HH24:MI')
               || '. Câmeras, alarme e lembretes estão parados. Confira se o notebook está ligado e no Wi-Fi.';
  elsif v_casa.ha_ok_em is null or v_casa.ha_ok_em < now() - interval '5 minutes' then
    v_texto := '⚠️ O Home Assistant não responde desde '
               || coalesce(to_char(v_casa.ha_ok_em at time zone 'America/Sao_Paulo', 'HH24:MI'), 'agora')
               || '. Câmeras, alarme e Alexa estão parados. O resto do Coelho segue funcionando.';
  else
    return;
  end if;

  select decrypted_secret into v_token from vault.decrypted_secrets where name = 'telegram_bot_token' limit 1;
  update casas set fora_desde = least(coalesce(v_casa.ha_ok_em, v_casa.ultimo_batimento), v_casa.ultimo_batimento) where id = v_casa.id;
  if v_token is null then return; end if;

  for m in select telegram_id from membros where casa_id = v_casa.id and ativo and telegram_id is not null loop
    perform net.http_post(
      url     := 'https://api.telegram.org/bot' || v_token || '/sendMessage',
      body    := jsonb_build_object('chat_id', m.telegram_id, 'text', '🐇 ' || v_texto),
      headers := '{"Content-Type": "application/json"}'::jsonb);
  end loop;
end;
$$;
revoke all on function verificar_batimento() from public, anon, authenticated;

select cron.unschedule('casa-fora-do-ar') where exists (select 1 from cron.job where jobname = 'casa-fora-do-ar');
select cron.schedule('casa-fora-do-ar', '*/2 * * * *', 'select public.verificar_batimento()');
