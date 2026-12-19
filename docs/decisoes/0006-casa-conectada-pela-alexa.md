# 0006 — Casa conectada pela Alexa, via Home Assistant

**Data:** 2026-12-19 · **Situação:** aceita

## Contexto
O ar da sala e a TV já são controlados pela Alexa por integrações próprias. Recriar cada integração no Home Assistant seria lento e frágil.

## Decisão
- Usar a Alexa como ponte: o Home Assistant manda o texto para o Echo com `alexa_devices.send_text_command`, como se alguém tivesse falado.
- O pedido entra como ação `casa` (do interpretador ou do Claude), passa por `processar_comando` (só moradores) e volta com o campo `alexa`. O n8n só executa o que o banco devolveu.
- A tabela `aparelhos` guarda o nome exato na Alexa e os apelidos da família ("ar da sala" → "ar").

- Com hora, o pedido vira lembrete com `comando_alexa` e quem executa é o disparo de lembretes, no minuto certo (0.9.0).

## Consequências
- Qualquer aparelho que a Alexa controla passa a funcionar pelo bot, sem integração nova.
- Não há confirmação do estado real: a resposta diz "pedi para a Alexa", não "ligado".
- Depende do nome exato do aparelho no app Alexa; nomes novos entram como linhas em `aparelhos`.
