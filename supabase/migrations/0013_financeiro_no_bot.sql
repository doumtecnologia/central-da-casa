-- Coelho, a central da casa — migração 0013: financeiro pelo bot
-- "recebi o aluguel da casa da vila", "aluguel da sala 1850 todo dia 10", "finanças" e perguntas para o Coelho pensar junto.
-- processar_comando vira um porteiro: trata os tipos novos e passa o resto para o corpo anterior (processar_comando_base).

do $$
begin
  if not exists (select 1 from pg_proc where proname = 'processar_comando_base') then
    alter function processar_comando(text, text, text, jsonb) rename to processar_comando_base;
  end if;
end $$;
revoke all on function processar_comando_base(text, text, text, jsonb) from public, anon, authenticated;

-- Receber: a mesma regra do painel, com o morador vindo do bot.
create or replace function receber_entrada_id(p_id uuid, p_membro uuid)
returns entradas language plpgsql security definer set search_path = public as $$
declare v entradas;
begin
  update entradas set status = 'recebida', recebida_em = now(), recebida_por = p_membro
   where id = p_id and status = 'prevista' returning * into v;
  if v.id is not null and v.recorrente and not exists (
       select 1 from entradas
        where casa_id = v.casa_id and sem_acento(descricao) = sem_acento(v.descricao)
          and status <> 'cancelada' and previsto_em > v.previsto_em) then
    insert into entradas (casa_id, descricao, categoria, valor, previsto_em, recorrente, criado_por)
    values (v.casa_id, v.descricao, v.categoria, v.valor, (v.previsto_em + interval '1 month')::date, true, v.criado_por);
  end if;
  return v;
end;
$$;

create or replace function receber_entrada(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_membro uuid;
begin
  select m.id into v_membro from membros m join entradas e on e.casa_id = m.casa_id
   where e.id = p_id and m.auth_user_id = auth.uid() and m.ativo;
  if v_membro is null then raise exception 'entrada não encontrada'; end if;
  perform receber_entrada_id(p_id, v_membro);
end;
$$;

-- Quem perguntou pelo Telegram recebe a resposta lá.
alter table analises add column if not exists telegram_id bigint;

drop function if exists pegar_analises();
create function pegar_analises()
returns table (id uuid, pergunta text, contexto jsonb, telegram_id bigint)
language plpgsql security definer set search_path = public as $$
begin
  update analises set status = 'erro', resposta = 'Demorou demais para responder. Tente de novo.', respondida_em = now()
   where status = 'processando' and criado_em < now() - interval '3 minutes';
  return query
  update analises a set status = 'processando'
   where a.id in (select x.id from analises x
                   where x.status = 'pendente' and x.criado_em > now() - interval '10 minutes'
                   order by x.criado_em limit 2 for update skip locked)
  returning a.id, a.pergunta, contexto_financeiro(a.casa_id), a.telegram_id;
end;
$$;
revoke all on function pegar_analises() from public, anon, authenticated;

create or replace function processar_comando(p_whatsapp text, p_wa_id text, p_texto text, p_acao jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_tipo     text := p_acao ->> 'tipo';
  v_membro   membros;
  v_resposta text;
  v_base     jsonb;
  v_hoje     date := (now() at time zone 'America/Sao_Paulo')::date;
  v_chave    text;
  v_qtd      int;
  v_lista    text;
  v_ent      entradas;
  v_data     date;
  v_valor    numeric;
  v_f        record;
  v_mes      text := to_char((now() at time zone 'America/Sao_Paulo')::date, 'YYYY-MM');
begin
  if v_tipo = 'ajuda' then
    v_base := processar_comando_base(p_whatsapp, p_wa_id, p_texto, p_acao);
    if v_base is null then return null; end if;
    return v_base || jsonb_build_object('resposta', (v_base ->> 'resposta')
      || E'\n\n💰 *Finanças*: *recebi o aluguel da casa X* / *aluguel da sala 1850 todo dia 10* / *finanças* / ou pergunte: *dá para guardar quanto por mês?*');
  end if;

  if v_tipo is null or v_tipo not in ('entrada', 'receber', 'ver_financas', 'analise') then
    return processar_comando_base(p_whatsapp, p_wa_id, p_texto, p_acao);
  end if;

  v_membro := membro_por_whatsapp(p_whatsapp);
  if v_membro.id is null then return null; end if;
  insert into mensagens (casa_id, membro_id, direcao, texto, wa_message_id)
  values (v_membro.casa_id, v_membro.id, 'entrada', p_texto, p_wa_id)
  on conflict (wa_message_id) do nothing;
  if not found then return null; end if;

  case v_tipo

  when 'entrada' then
    v_valor := nullif(p_acao ->> 'valor', '')::numeric;
    v_data := nullif(p_acao ->> 'data', '')::date;
    if coalesce(p_acao ->> 'descricao', '') = '' or v_valor is null or v_valor <= 0 or v_data is null then
      v_resposta := E'Para anotar uma entrada preciso do nome, do valor e do dia. Ex.: *aluguel da sala 1850 todo dia 10*.';
    else
      insert into entradas (casa_id, descricao, categoria, valor, previsto_em, recorrente, criado_por)
      values (v_membro.casa_id, left(p_acao ->> 'descricao', 120),
              case when p_acao ->> 'categoria' in ('aluguel', 'salario', 'extra', 'outros') then p_acao ->> 'categoria' else 'outros' end,
              round(v_valor, 2), v_data, coalesce((p_acao ->> 'mensal')::boolean, false), v_membro.id)
      returning * into v_ent;
      v_resposta := E'💰 Anotei a entrada *' || v_ent.descricao || E'*\n' || brl(v_ent.valor) || ' · entra ' || data_curta(v_ent.previsto_em)
                    || case when v_ent.recorrente then E'\n🔁 todo mês' else '' end
                    || E'\nQuando cair, é só me dizer: *recebi o ' || lower(v_ent.descricao) || '*';
    end if;

  when 'receber' then
    -- "aluguel da casa da vila" → procura "casa da vila"; só "aluguel" → qualquer aluguel previsto.
    v_chave := trim(regexp_replace(sem_acento(coalesce(p_acao ->> 'busca', '')), '^(o |a )?(aluguel|aluguer)( d[aoe]s?)?\s*', ''));
    select count(*), string_agg('• ' || descricao || ' · ' || brl(valor) || ' · ' || data_curta(previsto_em), E'\n' order by previsto_em)
      into v_qtd, v_lista
      from entradas
     where casa_id = v_membro.casa_id and status = 'prevista' and previsto_em <= v_hoje + 20
       and (case when v_chave = '' then (sem_acento(coalesce(p_acao ->> 'busca', '')) !~ 'aluguel' or categoria = 'aluguel')
                 else sem_acento(descricao) like '%' || v_chave || '%' end);
    if v_qtd = 0 then
      v_resposta := E'Não achei essa entrada prevista 🤔 Anote primeiro, ex.: *' || coalesce(nullif(p_acao ->> 'busca', ''), 'aluguel da sala') || E' 1850 todo dia 10*.';
    elsif v_qtd > 1 then
      v_resposta := E'Qual delas? 🤔\n' || v_lista || E'\n\nMe diga, ex.: *recebi o aluguel da* + o nome.';
    else
      select * into v_ent from entradas
       where casa_id = v_membro.casa_id and status = 'prevista' and previsto_em <= v_hoje + 20
         and (case when v_chave = '' then (sem_acento(coalesce(p_acao ->> 'busca', '')) !~ 'aluguel' or categoria = 'aluguel')
                   else sem_acento(descricao) like '%' || v_chave || '%' end);
      v_ent := receber_entrada_id(v_ent.id, v_membro.id);
      v_resposta := E'✅ Recebido: *' || v_ent.descricao || '* · ' || brl(v_ent.valor)
                    || case when v_ent.recorrente then E'\n🔁 O de ' || data_curta((v_ent.previsto_em + interval '1 month')::date) || ' já ficou previsto.' else '' end;
    end if;

  when 'ver_financas' then
    select * into v_f from fluxo_mensal(v_membro.casa_id) f where f.mes = v_mes;
    select string_agg('• ' || data_curta(previsto_em) || ' ' || descricao || ' · ' || brl(valor), E'\n' order by previsto_em)
      into v_lista from (select * from entradas where casa_id = v_membro.casa_id and status = 'prevista' and previsto_em <= v_hoje + 31
                          order by previsto_em limit 6) x;
    v_resposta := E'📊 *' || initcap((array['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'])[extract(month from v_hoje)::int]) || E'*\n'
                  || '💰 Entra ' || brl(v_f.entradas) || ' (' || brl(v_f.recebido) || E' já recebido)\n'
                  || '💸 Sai ' || brl(v_f.saidas) || ' (' || brl(v_f.pago) || E' já pago)\n'
                  || case when v_f.entradas - v_f.saidas < 0 then '⚠️ Falta ' || brl(v_f.saidas - v_f.entradas) else '🟢 Sobra ' || brl(v_f.entradas - v_f.saidas) end
                  || coalesce(E'\n\n⏳ *Para entrar*\n' || v_lista, '')
                  || E'\n\nQuer que eu pense junto? Pergunte, ex.: *onde dá para economizar?*';

  when 'analise' then
    select count(*) into v_qtd from analises where casa_id = v_membro.casa_id and criado_em > now() - interval '1 hour';
    if v_qtd >= 20 then
      v_resposta := 'Já fiz muitas contas na última hora 🐇 Tente de novo daqui a pouco.';
    else
      insert into analises (casa_id, pergunta, criado_por, telegram_id)
      values (v_membro.casa_id, left(coalesce(nullif(p_acao ->> 'pergunta', ''), p_texto), 500), v_membro.id,
              case when p_wa_id like 'tg:%' then v_membro.telegram_id end);
      v_resposta := '🐇 Deixa eu fazer as contas… já te respondo' || case when p_wa_id like 'tg:%' then ' aqui.' else ' no painel, em Finanças.' end;
    end if;

  end case;

  insert into mensagens (casa_id, membro_id, direcao, texto) values (v_membro.casa_id, v_membro.id, 'saida', v_resposta);
  return jsonb_build_object('resposta', v_resposta, 'para', p_whatsapp);
end;
$$;

revoke all on function processar_comando(text, text, text, jsonb) from public, anon, authenticated;
revoke all on function receber_entrada_id(uuid, uuid) from public, anon, authenticated;
revoke all on function receber_entrada(uuid) from public, anon;
grant execute on function receber_entrada(uuid) to authenticated;
