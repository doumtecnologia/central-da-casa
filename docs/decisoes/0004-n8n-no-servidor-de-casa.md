# 0004 — n8n e Home Assistant no servidor de casa, expostos por túnel

**Data:** 2026-12-18 · **Situação:** aceita

## Contexto
A casa já tem um notebook ligado o tempo todo (Dell Precision 7720) e precisa falar com a Alexa e outros aparelhos da rede local.

## Decisão
- Home Assistant e n8n em VMs Hyper-V no notebook.
- O n8n fica acessível por um túnel da Cloudflare, com Cloudflare Access na frente; só `/webhook/*` passa sem login.
- O Home Assistant não é exposto: o n8n fala com ele pela rede local.

## Consequências
- Sem custo de servidor e com acesso direto aos aparelhos.
- Se o notebook desligar, lembretes e bot param. Para vender o produto, o n8n precisa ir para a nuvem e cada casa precisa de uma ponte local.
