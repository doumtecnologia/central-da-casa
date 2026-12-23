-- Coelho, a central da casa — migração 0016: segurança no painel e refinos
-- 1) O vigia espelha no banco o estado da casa vazia e do alarme (mesmo quando muda pelo Home Assistant).
-- 2) O resumo da manhã conta o que o vigia viu de noite.
-- 3) O bot se apresenta como Coelho.

alter table casas add column if not exists alarme_noite boolean not null default false;
alter table casas add column if not exists alarme_noite_desde timestamptz;

-- n8n (vigia): chamado quando o modo muda no Home Assistant.
create or replace function sincronizar_modos(p_casa_vazia boolean, p_alarme boolean)
returns void language sql security definer set search_path = public as $$
  update casas set
    casa_vazia_desde   = case when casa_vazia is distinct from p_casa_vazia then (case when p_casa_vazia then now() end) else casa_vazia_desde end,
    casa_vazia         = p_casa_vazia,
    alarme_noite_desde = case when alarme_noite is distinct from p_alarme then (case when p_alarme then now() end) else alarme_noite_desde end,
    alarme_noite       = p_alarme
   where id = (select id from casas limit 1);
$$;
revoke all on function sincronizar_modos(boolean, boolean) from public, anon, authenticated;

-- Resumo da manhã: igual ao da 0011, mais o bloco "Noite" quando houve aviso do vigia desde as 20h de ontem.
create or replace function resumo_manha()
returns table (membro_id uuid, nome text, whatsapp text, telegram_id bigint, texto text)
language plpgsql security definer set search_path = public as $$
declare
  m       membros;
  v_hoje  text;
  v_lemb  text;
  v_list  text;
  v_cont  text;
  v_noite text;
  v_qtd   int;
  v_dia   date := (now() at time zone 'America/Sao_Paulo')::date;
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
    -- Noite: movimentos registrados pelo vigia (não conta liga/desliga de modo).
    select count(*), string_agg('• ' || to_char(a.criado_em at time zone 'America/Sao_Paulo', 'HH24:MI') || ' '
                                || regexp_replace(regexp_replace(a.texto, '<[^>]+>', '', 'g'), '\s·\s\d\d:\d\d.*$', ''), E'\n' order by a.criado_em)
           filter (where a.rn <= 4)
      into v_qtd, v_noite
      from (select *, row_number() over (order by criado_em desc) rn from alertas
             where casa_id = m.casa_id and origem like 'binary_sensor.%'
               and criado_em >= ((v_dia - 1) + time '20:00') at time zone 'America/Sao_Paulo') a;
    membro_id := m.id; nome := m.nome; whatsapp := m.whatsapp; telegram_id := m.telegram_id;
    texto := E'☀️ Bom dia, ' || split_part(m.nome, ' ', 1) || '! ' || v_hoje
          || E'\n\n⏰ *Hoje*\n' || coalesce(v_lemb, 'Nenhum lembrete. Dia livre ✨')
          || coalesce(E'\n\n💸 *Contas*\n' || v_cont, '')
          || coalesce(E'\n\n🛒 *Faltando em casa*\n' || v_list, '')
          || case when v_qtd > 0 then E'\n\n🌙 *Noite*: ' || v_qtd || case when v_qtd = 1 then ' aviso' else ' avisos' end
                                      || ' das câmeras' || case when v_qtd > 4 then ' (os 4 últimos)' else '' end || E'\n' || v_noite
                  else '' end;
    return next;
  end loop;
end;
$$;
revoke all on function resumo_manha() from public, anon, authenticated;

-- O bot se apresenta como Coelho.
create or replace function vincular_telegram(p_telegram_id bigint, p_telefone text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_membro membros;
  v_num    text := regexp_replace(coalesce(p_telefone, ''), '\D', '', 'g');
begin
  if length(v_num) in (10, 11) then v_num := '55' || v_num; end if;
  v_membro := membro_por_whatsapp(v_num);
  if v_membro.id is null then
    return jsonb_build_object('resposta', 'Este número não faz parte desta casa.');
  end if;
  update membros set telegram_id = null where telegram_id = p_telegram_id and id <> v_membro.id;
  update membros set telegram_id = p_telegram_id where id = v_membro.id;
  return jsonb_build_object(
    'resposta', 'Pronto, ' || split_part(v_membro.nome, ' ', 1) || E'! Eu sou o Coelho 🐇, a central da casa. Seu Telegram está ligado.\n\nMande *ajuda* para ver o que eu sei fazer.',
    'tirar_teclado', true);
end;
$$;

create or replace function processar_telegram(p_telegram_id bigint, p_msg_id text, p_texto text, p_acao jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_whatsapp text; v_r jsonb;
begin
  select whatsapp into v_whatsapp from membros where telegram_id = p_telegram_id and ativo;
  if v_whatsapp is null then
    return jsonb_build_object(
      'resposta', E'Oi! Eu sou o Coelho 🐇, a central da casa.\nPara começar, toque em *Compartilhar meu número* aqui embaixo.',
      'pedir_contato', true);
  end if;
  v_r := processar_comando(v_whatsapp, 'tg:' || p_telegram_id || ':' || p_msg_id, p_texto, p_acao);
  if v_r ? 'resposta' then
    v_r := v_r || jsonb_build_object('resposta', replace(v_r ->> 'resposta', 'Eu sou a Central da Casa 🏠', 'Eu sou o Coelho 🐇, a central da casa.'));
  end if;
  return v_r;
end;
$$;
revoke all on function vincular_telegram(bigint, text) from public, anon, authenticated;
revoke all on function processar_telegram(bigint, text, text, jsonb) from public, anon, authenticated;
