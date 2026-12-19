-- Central da Casa — migração 0003: avisar na Alexa os lembretes da casa toda
-- lembretes_para_enviar passa a dizer se o lembrete é para mais de uma pessoa ("lembra a gente").

drop function if exists lembretes_para_enviar(int);

create function lembretes_para_enviar(limite int default 20)
returns table (lembrete_id uuid, texto text, whatsapp text, nome text, para_todos boolean)
language sql
security definer
set search_path = public
as $$
  select l.id, l.texto, m.whatsapp, m.nome, cardinality(l.destinatarios) > 1
    from pegar_lembretes_vencidos(limite) l
    cross join lateral unnest(l.destinatarios) d(membro_id)
    join membros m on m.id = d.membro_id and m.ativo
$$;

revoke all on function lembretes_para_enviar(int) from public, anon, authenticated;
