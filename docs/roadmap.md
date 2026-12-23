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

## Feito em 23/12
Aviso de casa fora do ar, Claude olhando a foto, visitas combinadas, simular presença (0.21.0).

## Próximos passos sugeridos
| Ideia | Valor | Esforço |
|---|---|---|
| Ligar casa vazia pela localização dos celulares (pergunta antes) | médio | médio |
| Frigate (detecção de pessoas) se o notebook aguentar | alto | alto |
| Extrato do Santander e DDA no financeiro | alto | médio |
| Mariana no bot e no painel no dia a dia | alto | baixo |
| Tablet como central fixa (painel + câmeras + alarme) | alto | baixo |
| Cópia dos backups do Home Assistant fora do notebook (Google Drive) | alto | baixo |
