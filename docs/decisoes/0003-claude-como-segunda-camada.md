# 0003 — Claude como segunda camada, depois do interpretador próprio

**Data:** 2026-12-19 · **Situação:** aceita

## Contexto
O interpretador em `n8n/interpretar.js` entende as frases comuns de graça e na hora, mas falha em frases livres ("semana que vem preciso renovar a CNH") e não responde perguntas.

## Decisão
- Primeiro o interpretador próprio; só quando ele devolve `desconhecido` a mensagem vai para o Claude (`claude-haiku-5-5`).
- O Claude responde sempre pela ferramenta `registrar_acao` (`tool_choice` forçado), com o mesmo formato de ação do interpretador.
- `lerRespostaIA` valida tudo antes do banco: tipos permitidos, tamanhos, datas no futuro. O resto vira `desconhecido`.
- Se a API falhar, o fluxo continua e responde "não entendi".

## Consequências
- Custo de IA só nas frases difíceis.
- Comportamento testável sem chamar a API (`n8n/ia.test.js`).
- A chave fica numa credencial do n8n (`Anthropic casa`), fora do repositório.
