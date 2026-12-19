-- Central da Casa — migração 0010: contas lidas de PDF ou foto
-- Antes de gastar uma leitura do Claude com um arquivo, o n8n confere se quem mandou é da casa.

create or replace function eh_morador_telegram(p_telegram_id bigint)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('morador', exists (select 1 from membros where telegram_id = p_telegram_id and ativo))
$$;

revoke all on function eh_morador_telegram(bigint) from public, anon, authenticated;
