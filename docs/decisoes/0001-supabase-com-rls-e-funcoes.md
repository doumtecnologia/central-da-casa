# 0001 — Supabase com RLS e funções no banco como única porta de escrita

**Data:** 2026-12-18 · **Situação:** aceita

## Contexto
A casa conversa por vários canais (painel, WhatsApp, Telegram, Alexa) e cada canal roda num lugar diferente (Vercel, n8n). Se cada um gravar direto nas tabelas, as regras (quem é da casa, deduplicação, formato da resposta) se espalham e divergem.

## Decisão
- Postgres no Supabase, com RLS em todas as tabelas: no painel, cada morador só enxerga a própria casa.
- Os canais de mensagem não escrevem em tabelas: chamam funções `security definer` (`processar_comando`, `processar_telegram`, `finalizar_lembrete`, `resumo_manha`). A função valida o morador, deduplica pelo id da mensagem, grava e devolve a resposta pronta.
- A chave secreta fica só no n8n; as funções têm `revoke` de `anon` e `authenticated`.

## Consequências
- Um canal novo custa um fluxo pequeno no n8n: o comportamento já está no banco.
- Mudar `processar_comando` exige migração com o corpo inteiro da função; cada migração repete o corpo e acrescenta o caso novo.
