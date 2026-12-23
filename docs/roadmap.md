# Onde estamos e o que vem (23/12/2026)

## No ar
- **Bot (Telegram)**: listas, lembretes, agenda, contas (PDF/foto, comprovante), finanças (entradas, resumo, perguntas ao Claude), áudio (Groq), Alexa (ar e TV, com hora marcada), modo casa vazia, alarme da noite.
- **Painel** (Vercel): Hoje (cockpit), Finanças, Listas, Agenda, Casa (aparelhos e segurança).
- **Casa** (Home Assistant no notebook): 3 câmeras (entrada e fundo iCSee, sala webcam) via go2rtc; detecção de movimento só quando alguém está vigiando; sirene e aviso na Alexa; alerta crítico no celular.
- **n8n**: entrada do Telegram, lembretes, resumo das 7h, comandos do painel, análise financeira, vigia, pergunta do alarme.

## Pendências de segurança
1. **Senha nas câmeras iCSee** (hoje sem senha: qualquer um no Wi-Fi vê). Depois, a senha entra no go2rtc.
2. App do Home Assistant no iPhone da Mariana (alerta crítico).
3. Tudo roda num notebook só, em Wi-Fi: se ele desligar, não há vigia. Falta um aviso externo de "a casa ficou fora do ar".

## Próximos passos sugeridos
| Ideia | Valor | Esforço |
|---|---|---|
| Aviso "casa fora do ar" (Supabase cron sem sinal do vigia → mensagem) | alto | baixo |
| O Claude olhar a foto do alarme (pessoa, animal, nada) e filtrar falso alarme | alto | médio |
| Visitas combinadas ("diarista quinta 8–12") | médio | baixo |
| Ligar casa vazia pela localização dos celulares (pergunta antes) | médio | médio |
| Simular presença à noite (TV/luz pela Alexa) | médio | baixo |
| Frigate (detecção de pessoas) se o notebook aguentar | alto | alto |
| Extrato do Santander e DDA no financeiro | alto | médio |
| Mariana no bot e no painel no dia a dia | alto | baixo |
