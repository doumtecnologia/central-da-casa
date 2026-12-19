# 0007 — Comandos da casa com lista permitida e entrega por consulta

**Data:** 2026-12-19 · **Situação:** aceita

## Contexto
A Alexa obedece a qualquer texto enviado por `send_text_command`, inclusive "compra papel higiênico" ou "liga para a Mariana". Com o Claude interpretando frases livres e o painel enviando comandos, um pedido mal entendido poderia virar uma compra.

O painel roda na Vercel e não alcança o Home Assistant, que fica na rede de casa.

## Decisão
- `comando_permitido()` no banco: o comando precisa começar com um verbo de controle (liga, desliga, aumenta, abaixa…) e não pode falar em compra, pedido, pagamento, ligação ou mensagem.
- A regra vale para o bot (`processar_comando`) e para o painel (política de insert em `comandos_casa`).
- Os botões do painel gravam em `comandos_casa`. O n8n consulta `pegar_comandos_casa()` a cada 10 segundos e entrega à Alexa. Comandos com mais de 2 minutos são descartados.

## Consequências
- Nenhum segredo novo na Vercel e nenhum endpoint novo exposto.
- Até 10 segundos entre o toque e a ação.
- Para liberar um verbo novo, é preciso uma migração que altere `comando_permitido`.
