-- Central da Casa — migração 0009: contas a pagar e comandos do painel
-- Contas: anotadas por mensagem ou pelo painel, avisadas no resumo da manhã, recorrentes geram a do mês seguinte ao pagar.
-- Comandos do painel: o botão "Ligar o ar" grava em comandos_casa; o n8n busca a cada 10 s e entrega à Alexa.

create table if not exists contas (
  id          uuid primary key default gen_random_uuid(),
  casa_id     uuid not null references casas(id) on delete cascade,
  descricao   text not null,
  categoria   text not null default 'outros',   -- luz, agua, escola, internet, cartao, moradia, saude, outros
  valor       numeric(12,2),
  vencimento  date not null,
  status      text not null default 'aberta' check (status in ('aberta', 'paga', 'cancelada')),
  recorrente  boolean not null default false,     -- mensal
  codigo      text,                               -- linha digitável ou Pix copia e cola
  origem      text not null default 'painel',     -- painel, mensagem, email, foto
  criado_por  uuid references membros(id) on delete set null,
  paga_por    uuid references membros(id) on delete set null,
  paga_em     timestamptz,
  criado_em   timestamptz not null default now()
);
create index if not exists contas_abertas on contas (casa_id, vencimento) where status = 'aberta';
alter table contas enable row level security;
drop policy if exists contas_tudo on contas;
create policy contas_tudo on contas for all using (casa_id in (select minhas_casas()))
                                        with check (casa_id in (select minhas_casas()));

-- Só passa para a Alexa comando de aparelho: verbo de controle e nada de compra ou pedido.
create or replace function comando_permitido(p_comando text) returns boolean language sql immutable as $$
  select sem_acento(coalesce(p_comando, '')) ~ '^(liga|ligar|desliga|desligar|acende|acender|apaga|apagar|aumenta|aumentar|abaixa|abaixar|diminui|diminuir|muda|mudar|coloca|colocar|pausa|pausar|para|continua|volta)\M'
     and sem_acento(p_comando) !~ '(compr|pedid|pedir|pagar|pague|carrinho|ligue para|ligar para|liga para|chamar|mensagem)'
     and length(p_comando) <= 120
$$;

create table if not exists comandos_casa (
  id          uuid primary key default gen_random_uuid(),
  casa_id     uuid not null references casas(id) on delete cascade,
  comando     text not null check (length(comando) <= 120),
  status      text not null default 'pendente' check (status in ('pendente', 'enviado')),
  criado_por  uuid references membros(id) on delete set null,
  criado_em   timestamptz not null default now(),
  enviado_em  timestamptz
);
alter table comandos_casa enable row level security;
drop policy if exists comandos_ver on comandos_casa;
drop policy if exists comandos_criar on comandos_casa;
create policy comandos_ver   on comandos_casa for select using (casa_id in (select minhas_casas()));
create policy comandos_criar on comandos_casa for insert with check (casa_id in (select minhas_casas()) and status = 'pendente' and comando_permitido(comando));

-- Só comandos de aparelhos cadastrados saem do painel (o texto é montado pelo próprio painel).
create or replace function pegar_comandos_casa()
returns table (id uuid, comando text)
language sql security definer set search_path = public as $$
  update comandos_casa c set status = 'enviado', enviado_em = now()
   where c.id in (select x.id from comandos_casa x
                   where x.status = 'pendente' and x.criado_em > now() - interval '2 minutes'
                   order by x.criado_em limit 5 for update skip locked)
  returning c.id, c.comando;
$$;

create or replace function brl(v numeric) returns text language sql immutable as $$
  select 'R$ ' || replace(replace(replace(to_char(v, 'FM999G999G990D00'), ',', '#'), '.', ','), '#', '.')
$$;

create or replace function data_curta(d date) returns text language sql immutable as $$
  select (array['dom','seg','ter','qua','qui','sex','sáb'])[extract(dow from d)::int + 1] || ' ' || to_char(d, 'DD/MM')
$$;

create or replace function categoria_conta(t text) returns text language sql immutable as $$
  select case
    when sem_acento(t) ~ '\m(luz|energia|cpfl|eletric)' then 'luz'
    when sem_acento(t) ~ '\m(agua|sabesp|saneamento|sae)' then 'agua'
    when sem_acento(t) ~ '\m(escola|colegio|mensalidade|bagozi|faculdade)' then 'escola'
    when sem_acento(t) ~ '\m(internet|net|vivo|claro|tim|oi|celular|telefone)' then 'internet'
    when sem_acento(t) ~ '\m(cartao|fatura|nubank|itau|santander)' then 'cartao'
    when sem_acento(t) ~ '\m(aluguel|condominio|iptu|financiamento)' then 'moradia'
    when sem_acento(t) ~ '\m(unimed|plano|saude|farmacia|medic)' then 'saude'
    else 'outros' end
$$;

create or replace function icone_conta(c text) returns text language sql immutable as $$
  select case c when 'luz' then '💡' when 'agua' then '💧' when 'escola' then '🎒' when 'internet' then '📶'
                when 'cartao' then '💳' when 'moradia' then '🏠' when 'saude' then '🩺' else '🧾' end
$$;

-- Marca como paga e, se for mensal, já deixa a do próximo mês em aberto.
create or replace function pagar_conta_id(p_id uuid, p_membro uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v contas;
begin
  update contas set status = 'paga', paga_em = now(), paga_por = p_membro
   where id = p_id and status = 'aberta' returning * into v;
  if v.id is not null and v.recorrente then
    insert into contas (casa_id, descricao, categoria, valor, vencimento, recorrente, criado_por, origem)
    values (v.casa_id, v.descricao, v.categoria, v.valor, (v.vencimento + interval '1 month')::date, true, v.criado_por, 'recorrente');
  end if;
end;
$$;

-- Para o painel: pagar pela tela passa pela mesma regra (recorrência), só na casa de quem está logado.
create or replace function pagar_conta(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_membro uuid;
begin
  select m.id into v_membro from membros m join contas c on c.casa_id = m.casa_id
   where c.id = p_id and m.auth_user_id = auth.uid() and m.ativo;
  if v_membro is null then raise exception 'conta não encontrada'; end if;
  perform pagar_conta_id(p_id, v_membro);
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
    insert into contas (casa_id, descricao, categoria, valor, vencimento, recorrente, codigo, criado_por, origem)
    values (v_membro.casa_id, left(p_acao ->> 'descricao', 80), categoria_conta(p_acao ->> 'descricao'),
            nullif(p_acao ->> 'valor', '')::numeric, v_venc, coalesce((p_acao ->> 'recorrente')::boolean, false),
            nullif(left(p_acao ->> 'codigo', 200), ''), v_membro.id, 'mensagem')
    returning * into v_conta;
    v_resposta := icone_conta(v_conta.categoria) || ' Anotei: *' || v_conta.descricao || '*'
                  || coalesce(' · ' || brl(v_conta.valor), '')
                  || E'\n📅 vence ' || data_curta(v_conta.vencimento)
                  || case when v_conta.recorrente then E'\n🔁 todo mês' else '' end
                  || E'\nTe aviso no resumo da manhã quando estiver perto. Quando pagar, me diga *paguei ' || case v_conta.categoria when 'luz' then 'a luz' when 'agua' then 'a água'
                    when 'escola' then 'a escola' when 'internet' then 'a internet' when 'cartao' then 'o cartão' else lower(v_conta.descricao) end || '*.';

  when 'pagar_conta' then
    select * into v_conta from contas
     where casa_id = v_membro.casa_id and status = 'aberta'
       and (p_acao ->> 'busca' is null or sem_acento(descricao) like '%' || sem_acento(p_acao ->> 'busca') || '%'
            or sem_acento(categoria) = sem_acento(p_acao ->> 'busca'))
     order by vencimento limit 1;
    if v_conta.id is null then
      v_resposta := 'Não achei conta em aberto' || coalesce(' de *' || (p_acao ->> 'busca') || '*', '') || '. Mande *contas* para ver a lista.';
    else
      perform pagar_conta_id(v_conta.id, v_membro.id);
      v_resposta := '✅ Paga: *' || v_conta.descricao || '*' || coalesce(' (' || brl(v_conta.valor) || ')', '')
                    || case when v_conta.recorrente then E'\n🔁 Já deixei a do mês que vem anotada.' else '' end;
    end if;

  when 'ver_contas' then
    select string_agg(icone_conta(categoria) || ' ' || data_curta(vencimento) || ' — ' || descricao || coalesce(' · ' || brl(valor), '')
                      || case when vencimento < (now() at time zone 'America/Sao_Paulo')::date then ' ⚠️ atrasada' else '' end,
                      E'\n' order by vencimento)
      into v_nomes
      from (select * from contas where casa_id = v_membro.casa_id and status = 'aberta' order by vencimento limit 12) x;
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

-- Resumo da manhã ganha as contas: atrasadas e as que vencem em até 3 dias.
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
  v_cont text;
  v_dia  date := (now() at time zone 'America/Sao_Paulo')::date;
begin
  v_hoje := (array['domingo','segunda','terça','quarta','quinta','sexta','sábado'])[extract(dow from v_dia)::int + 1]
            || ', ' || to_char(v_dia, 'DD/MM');

  for m in select * from membros where ativo order by nome loop
    select string_agg('• ' || to_char(l.quando at time zone 'America/Sao_Paulo', 'HH24:MI') || ' ' || l.texto, E'\n' order by l.quando)
      into v_lemb
      from lembretes l
     where l.casa_id = m.casa_id and l.status = 'pendente' and m.id = any(l.destinatarios)
       and (l.quando at time zone 'America/Sao_Paulo')::date = v_dia;

    select string_agg(icone_conta(c.categoria) || ' ' || c.descricao || coalesce(' · ' || brl(c.valor), '') || ' — '
                      || case when c.vencimento < v_dia then '⚠️ atrasada desde ' || data_curta(c.vencimento)
                              when c.vencimento = v_dia then '*vence hoje*'
                              else 'vence ' || data_curta(c.vencimento) end, E'\n' order by c.vencimento)
      into v_cont
      from contas c
     where c.casa_id = m.casa_id and c.status = 'aberta' and c.vencimento <= v_dia + 3;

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
          || coalesce(E'\n\n💸 *Contas*\n' || v_cont, '')
          || coalesce(E'\n\n🛒 *Faltando em casa*\n' || v_list, '');
    return next;
  end loop;
end;
$$;

revoke all on function processar_comando(text, text, text, jsonb) from public, anon, authenticated;
revoke all on function resumo_manha() from public, anon, authenticated;
revoke all on function pegar_comandos_casa() from public, anon, authenticated;
-- comando_permitido é usada na política de insert de comandos_casa, então fica executável por quem está logado.
revoke all on function pagar_conta_id(uuid, uuid) from public, anon, authenticated;
revoke all on function pagar_conta(uuid) from public, anon;
grant execute on function pagar_conta(uuid) to authenticated;
