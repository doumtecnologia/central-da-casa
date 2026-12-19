-- Central da Casa — migração 0006: resumo da manhã
-- Uma mensagem por morador: lembretes de hoje (dele e da casa) e o que falta nas listas.

create or replace function resumo_manha()
returns table (membro_id uuid, nome text, whatsapp text, telegram_id bigint, texto text)
language plpgsql
security definer
set search_path = public
as $$
declare
  m      membros;
  v_hoje text;
  v_lemb text;
  v_list text;
  v_dia  date := (now() at time zone 'America/Sao_Paulo')::date;
begin
  v_hoje := (array['domingo','segunda','terça','quarta','quinta','sexta','sábado'])[extract(dow from v_dia)::int + 1]
            || ', ' || to_char(v_dia, 'DD/MM');

  for m in select * from membros where ativo order by nome loop
    select string_agg('• ' || to_char(l.quando at time zone 'America/Sao_Paulo', 'HH24:MI') || ' ' || l.texto, E'\n' order by l.quando)
      into v_lemb
      from lembretes l
     where l.casa_id = m.casa_id
       and l.status = 'pendente'
       and m.id = any(l.destinatarios)
       and (l.quando at time zone 'America/Sao_Paulo')::date = v_dia;

    select string_agg(icone_lista(x.nome) || ' ' || x.nome || ': ' || x.qtd || case when x.qtd = 1 then ' item' else ' itens' end, E'\n' order by x.nome)
      into v_list
      from (select li.nome, count(*) qtd
              from listas li join itens_lista i on i.lista_id = li.id and not i.feito
             where li.casa_id = m.casa_id
             group by li.nome) x;

    membro_id   := m.id;
    nome        := m.nome;
    whatsapp    := m.whatsapp;
    telegram_id := m.telegram_id;
    texto := E'☀️ Bom dia, ' || split_part(m.nome, ' ', 1) || '! ' || v_hoje
          || E'\n\n⏰ *Hoje*\n' || coalesce(v_lemb, 'Nenhum lembrete. Dia livre ✨')
          || coalesce(E'\n\n🛒 *Faltando em casa*\n' || v_list, '');
    return next;
  end loop;
end;
$$;

revoke all on function resumo_manha() from public, anon, authenticated;
