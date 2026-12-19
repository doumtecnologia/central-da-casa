# 0002 — Telegram como canal enquanto o WhatsApp não tem número próprio

**Data:** 2026-12-19 · **Situação:** aceita

## Contexto
O app da Meta está publicado e o webhook funciona, mas o número de teste não entrega mensagens para celulares reais (erro 131000). Usar o número da Doum por coexistência exige ser parceiro da Meta. Falta um chip só para a API.

## Decisão
Usar um bot do Telegram com o mesmo cérebro: o n8n interpreta, `processar_telegram` liga o `chat_id` ao morador pelo contato compartilhado (só o próprio contato é aceito) e delega a `processar_comando`. Os lembretes saem no Telegram de quem tiver vínculo e, senão, no WhatsApp.

## Consequências
- Funciona hoje, sem custo e sem janela de 24 horas.
- A família precisa instalar o Telegram (o iPhone da Mariana inclusive).
- Quando o chip chegar, o WhatsApp volta a ser o canal principal sem mudar o banco.
