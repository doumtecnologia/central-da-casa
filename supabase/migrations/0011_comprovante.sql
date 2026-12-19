-- Central da Casa — migração 0011: comprovante confere a conta; mês seguinte vira previsão
-- Antes: pagar uma conta mensal criava a do mês seguinte já pagável, e cliques repetidos pagavam meses futuros.
-- Agora: a do mês seguinte nasce como *prevista* (não pode ser paga); vira real quando chega o PDF/foto/mensagem da conta.
-- Comprovante (PDF ou foto) só dá baixa se achar conta aberta com o mesmo valor.

alter table contas add column if not exists prevista boolean not null default false;
alter table contas add column if not exists comprovante_em date; -- data do pagamento lida do comprovante

drop function if exists pagar_conta_id(uuid, uuid);
create or replace function pagar_conta_id(p_id uuid, p_membro uuid, p_comprovante date default null)
returns void language plpgsql security definer set search_path = public as $$
declare v contas;
begin
  update contas set status = 'paga', paga_em = now(), paga_por = p_membro, comprovante_em = p_comprovante
   where id = p_id and status = 'aberta' and not prevista returning * into v;
  if v.id is not null and v.recorrente and not exists (
       select 1 from contas
        where casa_id = v.casa_id and categoria = v.categoria and sem_acento(descricao) = sem_acento(v.descricao)
          and status <> 'cancelada' and vencimento > v.vencimento) then
    insert into contas (casa_id, descricao, categoria, valor, vencimento, recorrente, criado_por, origem, prevista)
    values (v.casa_id, v.descricao, v.categoria, v.valor, (v.vencimento + interval '1 month')::date, true, v.criado_por, 'recorrente', true);
  end if;
end;
$$;

create or replace function pagar_conta(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_membro uuid;
begin
  select m.id into v_membro from membros m join contas c on c.casa_id = m.casa_id
   where c.id = p_id and m.auth_user_id = auth.uid() and m.ativo;
  if v_membro is null then raise exception 'conta não encontrada'; end if;
  perform pagar_conta_id(p_id, v_membro, null);
end;
$$;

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
  v_conta    contas;
  v_venc     date;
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

  when 'conta' then
    v_venc := (p_acao ->> 'vencimento')::date;
    -- A conta real de um mês que já estava prevista substitui a previsão (não duplica).
    select * into v_conta from contas
     where casa_id = v_membro.casa_id and status = 'aberta' and prevista
       and categoria = categoria_conta(p_acao ->> 'descricao') and categoria <> 'outros'
       and abs(vencimento - v_venc) <= 20
     order by abs(vencimento - v_venc) limit 1;
    if v_conta.id is not null then
      update contas set descricao = left(p_acao ->> 'descricao', 80), valor = coalesce(nullif(p_acao ->> 'valor', '')::numeric, valor),
                        vencimento = v_venc, codigo = coalesce(nullif(left(p_acao ->> 'codigo', 512), ''), codigo), prevista = false,
                        origem = coalesce(nullif(p_acao ->> 'origem', ''), 'mensagem')
       where id = v_conta.id returning * into v_conta;
    else
      -- Mesma conta mandada duas vezes (mesmo código ou mesma descrição, valor e vencimento): não duplica.
      select * into v_conta from contas
       where casa_id = v_membro.casa_id and status <> 'cancelada'
         and ((nullif(p_acao ->> 'codigo', '') is not null and codigo = p_acao ->> 'codigo')
              or (sem_acento(descricao) = sem_acento(p_acao ->> 'descricao') and vencimento = v_venc
                  and valor is not distinct from nullif(p_acao ->> 'valor', '')::numeric))
       limit 1;
      if v_conta.id is not null then
        v_resposta := 'Essa conta já estava anotada: *' || v_conta.descricao || '*' || coalesce(' · ' || brl(v_conta.valor), '')
                      || ' · ' || case v_conta.status when 'paga' then 'paga ✅' else 'vence ' || data_curta(v_conta.vencimento) end;
      else
        insert into contas (casa_id, descricao, categoria, valor, vencimento, recorrente, codigo, criado_por, origem)
        values (v_membro.casa_id, left(p_acao ->> 'descricao', 80), categoria_conta(p_acao ->> 'descricao'),
                nullif(p_acao ->> 'valor', '')::numeric, v_venc, coalesce((p_acao ->> 'recorrente')::boolean, false),
                nullif(left(p_acao ->> 'codigo', 512), ''), v_membro.id, coalesce(nullif(p_acao ->> 'origem', ''), 'mensagem'))
        returning * into v_conta;
      end if;
    end if;
    if v_resposta is null then
      v_resposta := icone_conta(v_conta.categoria) || ' Anotei: *' || v_conta.descricao || '*'
                    || coalesce(' · ' || brl(v_conta.valor), '')
                    || E'\n📅 vence ' || data_curta(v_conta.vencimento)
                    || case when v_conta.vencimento < (now() at time zone 'America/Sao_Paulo')::date then ' ⚠️ já venceu' else '' end
                    || case when v_conta.recorrente then E'\n🔁 todo mês' else '' end
                    || E'\nQuando pagar, mande o *comprovante* aqui (PDF ou foto) que eu confiro e dou baixa.';
    end if;

  when 'pagar_conta' then
    select * into v_conta from contas
     where casa_id = v_membro.casa_id and status = 'aberta' and not prevista
       and (p_acao ->> 'busca' is null or sem_acento(descricao) like '%' || sem_acento(p_acao ->> 'busca') || '%'
            or sem_acento(categoria) = sem_acento(p_acao ->> 'busca'))
     order by vencimento limit 1;
    if v_conta.id is null then
      v_resposta := 'Não achei conta em aberto' || coalesce(' de *' || (p_acao ->> 'busca') || '*', '')
                    || E'. Se a conta deste mês ainda não chegou, mande o PDF ou a foto dela quando chegar.';
    else
      perform pagar_conta_id(v_conta.id, v_membro.id, null);
      v_resposta := '✅ Paga: *' || v_conta.descricao || '*' || coalesce(' (' || brl(v_conta.valor) || ')', '')
                    || case when v_conta.recorrente then E'\n🔁 Deixei a do mês que vem como *previsão*; quando ela chegar, é só mandar.' else '' end;
    end if;

  when 'comprovante' then
    -- Comprovante lido pelo Claude: só dá baixa se achar conta aberta (não prevista) com o mesmo valor.
    select * into v_conta from contas
     where casa_id = v_membro.casa_id and status = 'aberta' and not prevista
       and (nullif(p_acao ->> 'valor', '') is null or abs(valor - (p_acao ->> 'valor')::numeric) <= greatest(0.05, valor * 0.01))
       and (p_acao ->> 'busca' is null or sem_acento(descricao) like '%' || sem_acento(p_acao ->> 'busca') || '%'
            or categoria = categoria_conta(p_acao ->> 'busca'))
     order by abs(coalesce(valor, 0) - coalesce(nullif(p_acao ->> 'valor', '')::numeric, 0)), vencimento
     limit 1;
    if v_conta.id is null then
      v_resposta := E'🧾 Recebi um comprovante' || coalesce(' de *' || brl(nullif(p_acao ->> 'valor', '')::numeric) || '*', '')
                    || E', mas não achei conta em aberto com esse valor. Confere em *contas*.';
    else
      perform pagar_conta_id(v_conta.id, v_membro.id, coalesce(nullif(p_acao ->> 'data', '')::date, (now() at time zone 'America/Sao_Paulo')::date));
      v_resposta := E'✅ Comprovante conferido: *' || v_conta.descricao || '*' || coalesce(' · ' || brl(v_conta.valor), '')
                    || coalesce(' · pago em ' || to_char(nullif(p_acao ->> 'data', '')::date, 'DD/MM'), '')
                    || case when v_conta.recorrente then E'\n🔁 A do mês que vem ficou como *previsão*.' else '' end;
    end if;

  when 'ver_contas' then
    select string_agg(icone_conta(categoria) || ' ' || data_curta(vencimento) || ' — ' || descricao || coalesce(' · ' || brl(valor), '')
                      || case when vencimento < (now() at time zone 'America/Sao_Paulo')::date then ' ⚠️ atrasada' else '' end,
                      E'\n' order by vencimento)
      into v_nomes
      from (select * from contas where casa_id = v_membro.casa_id and status = 'aberta' and not prevista order by vencimento limit 12) x;
    v_resposta := E'💸 *Contas em aberto*\n' || coalesce(v_nomes, 'Nenhuma. Tudo pago ✨');

  when 'casa' then
    v_nomes := comando_para_alexa(v_membro.casa_id, left(p_acao ->> 'comando', 120));
    if not comando_permitido(v_nomes) then
      v_resposta := E'🏠 Pela Central eu só ligo, desligo e ajusto aparelhos (ar, TV, luzes). Compras e ligações ficam com você.';
      v_tipo := 'casa_recusada';
    elsif coalesce(p_acao ->> 'quando', '') <> '' then
      -- Para depois: vira um lembrete com comando; o disparo executa na Alexa na hora certa.
      insert into lembretes (casa_id, texto, quando, recorrencia, destinatarios, criado_por, comando_alexa)
      values (v_membro.casa_id, '🏠 ' || upper(left(v_nomes, 1)) || substr(v_nomes, 2), (p_acao ->> 'quando')::timestamptz,
              p_acao ->> 'recorrencia', array[v_membro.id], v_membro.id, v_nomes)
      returning * into v_lembrete;
      v_resposta := E'🏠 Combinado!\n📅 ' || quando_curto(v_lembrete.quando)
                    || coalesce(E'\n🔁 ' || case v_lembrete.recorrencia when 'diaria' then 'todo dia' when 'semanal' then 'toda semana'
                                                                        when 'mensal' then 'todo mês' end, '')
                    || E'\nEu peço para a Alexa: *' || v_nomes || '*';
      v_tipo := 'casa_agendada'; -- não executa agora
    else
      v_resposta := E'🏠 Pedi para a Alexa: *' || v_nomes || '*';
    end if;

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
      || E'🗑️ *cancela o último lembrete*\n'
      || E'❄️ *liga o ar* / 📺 *desliga a TV*\n'
      || E'🌙 *liga o ar todo dia às 22h*\n'
      || E'💡 *conta de luz 230 vence dia 25* / *paguei a luz* / *contas*\n\nPode escrever do seu jeito também: eu entendo.';

  else
    v_resposta := E'Não entendi 🤔 Mande *ajuda* para ver o que eu sei fazer.';
  end case;

  insert into mensagens (casa_id, membro_id, direcao, texto)
  values (v_membro.casa_id, v_membro.id, 'saida', v_resposta);

  return jsonb_build_object('resposta', v_resposta, 'para', p_whatsapp)
         || case when v_tipo = 'casa' then jsonb_build_object('alexa', v_nomes) else '{}'::jsonb end;
end;
$$;

-- Resumo da manhã: previsões não entram como conta a pagar.
create or replace function resumo_manha()
returns table (membro_id uuid, nome text, whatsapp text, telegram_id bigint, texto text)
language plpgsql security definer set search_path = public as $$
declare
  m      membros;
  v_hoje text;
  v_lemb text;
  v_list text;
  v_cont text;
  v_dia  date := (now() at time zone 'America/Sao_Paulo')::date;
begin
  v_hoje := (array['domingo','segunda','terça','quarta','quinta','sexta','sábado'])[extract(dow from v_dia)::int + 1]
            || ', ' || to_char(v_dia, 'DD/MM');
  for m in select * from membros where ativo order by nome loop
    select string_agg('• ' || to_char(l.quando at time zone 'America/Sao_Paulo', 'HH24:MI') || ' ' || l.texto, E'\n' order by l.quando)
      into v_lemb from lembretes l
     where l.casa_id = m.casa_id and l.status = 'pendente' and m.id = any(l.destinatarios)
       and (l.quando at time zone 'America/Sao_Paulo')::date = v_dia;
    select string_agg(icone_conta(c.categoria) || ' ' || c.descricao || coalesce(' · ' || brl(c.valor), '') || ' — '
                      || case when c.vencimento < v_dia then '⚠️ atrasada desde ' || data_curta(c.vencimento)
                              when c.vencimento = v_dia then '*vence hoje*'
                              else 'vence ' || data_curta(c.vencimento) end, E'\n' order by c.vencimento)
      into v_cont from contas c
     where c.casa_id = m.casa_id and c.status = 'aberta' and not c.prevista and c.vencimento <= v_dia + 3;
    select string_agg(icone_lista(x.nome) || ' ' || x.nome || ': ' || x.qtd || case when x.qtd = 1 then ' item' else ' itens' end, E'\n' order by x.nome)
      into v_list
      from (select li.nome, count(*) qtd from listas li join itens_lista i on i.lista_id = li.id and not i.feito
             where li.casa_id = m.casa_id group by li.nome) x;
    membro_id := m.id; nome := m.nome; whatsapp := m.whatsapp; telegram_id := m.telegram_id;
    texto := E'☀️ Bom dia, ' || split_part(m.nome, ' ', 1) || '! ' || v_hoje
          || E'\n\n⏰ *Hoje*\n' || coalesce(v_lemb, 'Nenhum lembrete. Dia livre ✨')
          || coalesce(E'\n\n💸 *Contas*\n' || v_cont, '')
          || coalesce(E'\n\n🛒 *Faltando em casa*\n' || v_list, '');
    return next;
  end loop;
end;
$$;

revoke all on function processar_comando(text, text, text, jsonb) from public, anon, authenticated;
revoke all on function resumo_manha() from public, anon, authenticated;
revoke all on function pagar_conta_id(uuid, uuid, date) from public, anon, authenticated;
revoke all on function pagar_conta(uuid) from public, anon;
grant execute on function pagar_conta(uuid) to authenticated;
