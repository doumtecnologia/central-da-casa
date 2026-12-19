-- Central da Casa — migração 0004: Telegram como segundo canal
-- Cada morador liga o Telegram compartilhando o próprio contato com o bot; o número precisa bater com o WhatsApp cadastrado.

alter table membros add column if not exists telegram_id bigint unique;

-- Liga o Telegram ao membro pelo telefone do contato compartilhado.
create or replace function vincular_telegram(p_telegram_id bigint, p_telefone text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_membro membros;
  v_num    text := regexp_replace(coalesce(p_telefone, ''), '\D', '', 'g');
begin
  if length(v_num) in (10, 11) then
    v_num := '55' || v_num; -- número brasileiro sem o código do país
  end if;
  v_membro := membro_por_whatsapp(v_num);
  if v_membro.id is null then
    return jsonb_build_object('resposta', 'Este número não faz parte da Central da Casa.');
  end if;
  update membros set telegram_id = null where telegram_id = p_telegram_id and id <> v_membro.id;
  update membros set telegram_id = p_telegram_id where id = v_membro.id;
  return jsonb_build_object(
    'resposta', 'Pronto, ' || split_part(v_membro.nome, ' ', 1) || E'! Seu Telegram está ligado à Central da Casa 🏠\n\nMande *ajuda* para ver o que eu sei fazer.',
    'tirar_teclado', true);
end;
$$;

-- Mesmo cérebro do WhatsApp: acha o membro pelo Telegram e delega para processar_comando.
create or replace function processar_telegram(p_telegram_id bigint, p_msg_id text, p_texto text, p_acao jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_whatsapp text;
begin
  select whatsapp into v_whatsapp from membros where telegram_id = p_telegram_id and ativo;
  if v_whatsapp is null then
    return jsonb_build_object(
      'resposta', E'Oi! Eu sou a Central da Casa 🏠\nPara começar, toque em *Compartilhar meu número* aqui embaixo.',
      'pedir_contato', true);
  end if;
  return processar_comando(v_whatsapp, 'tg:' || p_telegram_id || ':' || p_msg_id, p_texto, p_acao);
end;
$$;

-- O disparo passa a dizer também o Telegram de cada destinatário.
drop function if exists lembretes_para_enviar(int);

create function lembretes_para_enviar(limite int default 20)
returns table (lembrete_id uuid, texto text, whatsapp text, nome text, para_todos boolean, telegram_id bigint)
language sql
security definer
set search_path = public
as $$
  select l.id, l.texto, m.whatsapp, m.nome, cardinality(l.destinatarios) > 1, m.telegram_id
    from pegar_lembretes_vencidos(limite) l
    cross join lateral unnest(l.destinatarios) d(membro_id)
    join membros m on m.id = d.membro_id and m.ativo
$$;

revoke all on function vincular_telegram(bigint, text) from public, anon, authenticated;
revoke all on function processar_telegram(bigint, text, text, jsonb) from public, anon, authenticated;
revoke all on function lembretes_para_enviar(int) from public, anon, authenticated;
