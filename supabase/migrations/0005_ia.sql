-- Central da Casa — migração 0005: respostas livres da IA (Claude)
-- processar_comando ganha o tipo 'responder'. Corpo igual ao da 0002, mais esse caso.
-- Corrige também: "põe X na lista" sem nome de lista tentava recriar a lista Mercado (sem_acento(null) devolve '').

create or replace function processar_comando(p_whatsapp text, p_wa_id text, p_texto text, p_acao jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_membro   membros;
  v_lista    listas;
  v_tipo     text := p_acao ->> 'tipo';
  v_resposta text;
  v_nomes    text;
  v_dest     uuid[];
  v_lembrete lembretes;
  v_qtd      int;
  v_item     jsonb;
  v_itens    text[] := '{}';
begin
  v_membro := membro_por_whatsapp(p_whatsapp);
  if v_membro.id is null then
    return null; -- número de fora da casa: ignora sem responder
  end if;

  -- Evita processar a mesma mensagem duas vezes (a Meta reenvia em caso de demora)
  insert into mensagens (casa_id, membro_id, direcao, texto, wa_message_id)
  values (v_membro.casa_id, v_membro.id, 'entrada', p_texto, p_wa_id)
  on conflict (wa_message_id) do nothing;
  if not found then
    return null;
  end if;

  case v_tipo

  when 'adicionar' then
    select * into v_lista from listas
     where casa_id = v_membro.casa_id
       and sem_acento(nome) = sem_acento(coalesce(nullif(p_acao ->> 'lista', ''), 'mercado'));
    if v_lista.id is null then
      insert into listas (casa_id, nome)
      values (v_membro.casa_id, initcap(coalesce(nullif(p_acao ->> 'lista', ''), 'Mercado')))
      returning * into v_lista;
    end if;
    for v_item in select * from jsonb_array_elements(p_acao -> 'itens') loop
      insert into itens_lista (lista_id, texto, quantidade, criado_por)
      values (v_lista.id, v_item ->> 'texto', v_item ->> 'quantidade', v_membro.id);
      v_itens := v_itens || (coalesce((v_item ->> 'quantidade') || ' ', '') || (v_item ->> 'texto'));
    end loop;
    select count(*) into v_qtd from itens_lista where lista_id = v_lista.id and not feito;
    v_resposta := icone_lista(v_lista.nome) || ' Anotei na lista *' || v_lista.nome || '*: ' || array_to_string(v_itens, ', ')
                  || case when v_qtd = 1 then E'.\nÉ o único item da lista.' else E'.\nAgora são ' || v_qtd || ' itens.' end;

  when 'ver_lista' then
    if p_acao ->> 'lista' is null then
      select string_agg('• ' || icone_lista(l.nome) || ' ' || l.nome || ': ' || coalesce(c.qtd, 0), E'\n' order by l.nome)
        into v_resposta
        from listas l
        left join (select lista_id, count(*) qtd from itens_lista where not feito group by lista_id) c on c.lista_id = l.id
       where l.casa_id = v_membro.casa_id;
      v_resposta := E'📋 *Listas da casa*\n' || coalesce(v_resposta, 'Nenhuma lista ainda.')
                    || E'\n\nMande "lista do mercado" para ver os itens.';
    else
      select * into v_lista from listas
       where casa_id = v_membro.casa_id and sem_acento(nome) like sem_acento(p_acao ->> 'lista') || '%'
       order by nome limit 1;
      if v_lista.id is null then
        v_resposta := 'Não achei a lista *' || (p_acao ->> 'lista') || '*.';
      else
        select string_agg('• ' || texto || coalesce(' — ' || quantidade, ''), E'\n' order by criado_em)
          into v_nomes
          from itens_lista where lista_id = v_lista.id and not feito;
        v_resposta := icone_lista(v_lista.nome) || ' *' || v_lista.nome || E'*\n' || coalesce(v_nomes, 'Nada faltando ✨');
      end if;
    end if;

  when 'concluir' then
    for v_item in select * from jsonb_array_elements(p_acao -> 'itens') loop
      with feitos as (
        update itens_lista i set feito = true, feito_em = now()
          from listas l
         where i.lista_id = l.id and l.casa_id = v_membro.casa_id and not i.feito
           and sem_acento(i.texto) like '%' || sem_acento(v_item #>> '{}') || '%'
        returning i.texto)
      select v_itens || coalesce(array_agg(texto), '{}') into v_itens from feitos;
    end loop;
    v_resposta := case when cardinality(v_itens) > 0
                       then '✅ Riscado: ' || array_to_string(v_itens, ', ') || '.'
                       else 'Não achei esses itens nas listas abertas.' end;

  when 'lembrete' then
    if p_acao ->> 'para' = 'eu' then
      v_dest := array[v_membro.id];
    elsif p_acao ->> 'para' = 'todos' then
      select array_agg(id) into v_dest from membros where casa_id = v_membro.casa_id and ativo;
    else
      select array_agg(id) into v_dest from membros
       where casa_id = v_membro.casa_id and ativo and sem_acento(nome) like sem_acento(p_acao ->> 'para') || '%';
    end if;
    if v_dest is null then
      v_resposta := 'Não achei *' || (p_acao ->> 'para') || '* na casa. Use "me lembra" ou "lembra a gente".';
    else
      insert into lembretes (casa_id, texto, quando, recorrencia, destinatarios, criado_por)
      values (v_membro.casa_id, p_acao ->> 'texto', (p_acao ->> 'quando')::timestamptz, p_acao ->> 'recorrencia', v_dest, v_membro.id)
      returning * into v_lembrete;
      select string_agg(nome, ' e ' order by nome) into v_nomes from membros where id = any(v_dest);
      v_resposta := E'⏰ Combinado!\n*' || v_lembrete.texto || E'*\n📅 ' || quando_curto(v_lembrete.quando)
                    || coalesce(E'\n🔁 ' || case v_lembrete.recorrencia when 'diaria' then 'todo dia' when 'semanal' then 'toda semana'
                                                                        when 'mensal' then 'todo mês' end, '')
                    || E'\n👥 ' || v_nomes;
    end if;

  when 'lembrete_incompleto' then
    v_resposta := case p_acao ->> 'motivo'
      when 'passado' then 'Essa data já passou. Pode mandar de novo com outra data?'
      when 'sem_texto' then 'Lembrar do quê? Ex.: "me lembra amanhã às 8h de pagar a luz".'
      else 'Quando eu te lembro' || coalesce(' de *' || lower(p_acao ->> 'texto') || '*', '')
           || E'? Ex.: "amanhã às 8h", "sexta às 19h", "dia 20", "todo dia 10".' end;

  when 'ver_lembretes' then
    select string_agg('• ' || quando_curto(quando) || ' — ' || texto, E'\n' order by quando)
      into v_nomes
      from (select * from lembretes
             where casa_id = v_membro.casa_id and status = 'pendente'
             order by quando limit 8) x;
    v_resposta := E'📅 *Próximos lembretes*\n' || coalesce(v_nomes, 'Nada agendado.');

  when 'cancelar_lembrete' then
    update lembretes set status = 'cancelado'
     where id = (select id from lembretes
                  where casa_id = v_membro.casa_id and status = 'pendente'
                    and (p_acao ->> 'busca' is null or sem_acento(texto) like '%' || sem_acento(p_acao ->> 'busca') || '%')
                  order by case when p_acao ->> 'busca' is null then criado_em end desc nulls last, quando
                  limit 1)
    returning * into v_lembrete;
    v_resposta := case when v_lembrete.id is null then 'Não achei esse lembrete.'
                       else '🗑️ Cancelado: *' || v_lembrete.texto || '* (' || quando_curto(v_lembrete.quando) || ')' end;

  when 'responder' then
    -- Resposta livre do Claude (perguntas, conversa). Já vem validada e limitada pelo n8n.
    v_resposta := left(coalesce(p_acao ->> 'texto', ''), 1000);
    if v_resposta = '' then
      v_resposta := E'Não entendi 🤔 Mande *ajuda* para ver o que eu sei fazer.';
    end if;

  when 'nao_texto' then
    v_resposta := 'Por enquanto eu só leio mensagens de texto ✍️';

  when 'ajuda' then
    v_resposta := 'Oi, ' || split_part(v_membro.nome, ' ', 1) || E'! Eu sou a Central da Casa 🏠\n\n'
      || E'🛒 *põe leite e pão na lista*\n'
      || E'💊 *falta pomada na farmácia*\n'
      || E'📋 *lista do mercado*\n'
      || E'✅ *comprei leite*\n'
      || E'⏰ *me lembra amanhã às 8h de pagar a luz*\n'
      || E'👥 *lembra a gente toda segunda às 7h do lixo*\n'
      || E'📅 *lembretes*\n'
      || E'🗑️ *cancela o último lembrete*\n\nPode escrever do seu jeito também: eu entendo.';

  else
    v_resposta := E'Não entendi 🤔 Mande *ajuda* para ver o que eu sei fazer.';
  end case;

  insert into mensagens (casa_id, membro_id, direcao, texto)
  values (v_membro.casa_id, v_membro.id, 'saida', v_resposta);

  return jsonb_build_object('resposta', v_resposta, 'para', p_whatsapp);
end;
$$;

revoke all on function processar_comando(text, text, text, jsonb) from public, anon, authenticated;
