# Produto: dores, hipótese e plano

> Documento vivo. A família do autor é a prova de conceito (POC); o produto só escala depois de funcionar de ponta a ponta em casa.

## As dores da família brasileira

| Dor | Evidência | O que a Central faz |
|---|---|---|
| **Conta atrasada por esquecimento, não por falta de dinheiro** | Pesquisa "Brasil no Limite" (fev/2026): 32% dos atrasos foram por esquecimento ou desorganização; esquecer o vencimento foi citado por 16,6% e ter que emitir boleto todo mês por 10,7%. | Lê a conta (e-mail, foto, DDA), lembra antes do vencimento, entrega o código pronto e dá baixa quando o débito aparece. |
| **Orçamento no limite** | CNC/Peic: recorde de famílias endividadas em 2026 (80,9% em abril; 82% em julho), com cartão de crédito em 85% dos casos. | Multa e juros de atraso são dinheiro jogado fora; a Central ataca a parte evitável. Resumo semanal do que vence. |
| **Carga mental concentrada numa pessoa** | ONU Mulheres e pesquisas nacionais: o trabalho invisível de lembrar, planejar e conferir recai sobre as mães. | A casa toda conversa com o mesmo assistente; lembretes para "a gente"; quem anotou e quem resolveu fica visível. |
| **Informação espalhada em grupos e apps** | 94% dos usuários de WhatsApp estão em grupos (família 74%, escola 39%); 73% dos pais falam com a escola pelo WhatsApp. | Recados de escola (ClassApp, grupos, e-mails) viram datas e lembretes; um lugar só. |
| **Ninguém quer mais um app** | O WhatsApp é usado diariamente por 97% dos usuários; 59% não gostam de resposta automática genérica. | Mora no WhatsApp/Telegram, fala como gente (IA), e só responde a quem é da casa. |

## Hipótese de produto

**"A secretária da casa no WhatsApp":** um assistente que a família inteira usa por mensagem, que entende o jeito brasileiro de falar, cuida das contas de consumo e da escola, e conversa com a casa física (Alexa, Home Assistant).

O que já existe e não resolve (detalhes em [comparativo.md](comparativo.md)):

- **Organizadores familiares** (Cozi, FamilyWall, TimeTree): exigem abrir um app; não tratam boleto, concessionária nem Pix.
- **Assistentes de IA para famílias** (Fambot, Ollie, Ohai): focados nos EUA, SMS/iMessage.
- **Assistentes financeiros no WhatsApp** (Porquim, Pierre, Friday): finanças individuais, não a rotina da casa.
- **Comunidade Home Assistant** (Beacon, ChoreOps, Billy): fragmentada, presa ao tablet da parede, contas sempre manuais.

## IA: Claude no centro

A Central usa duas camadas para entender as mensagens:

1. **Interpretador determinístico** ([`n8n/interpretar.js`](../n8n/interpretar.js)): instantâneo e gratuito para as frases mais comuns ("põe leite na lista", "me lembra amanhã às 8h").
2. **Claude** (API da Anthropic): entra quando a frase foge do padrão, para ler fotos (conta de água, boleto, bilhete da escola) e para conversar. Sempre responde por *tool use* com uma ação estruturada, validada antes de tocar no banco.

Regras: a IA nunca move dinheiro, nunca fala com quem não é da casa, e toda ação passa por `processar_comando` (a mesma porta de entrada das frases comuns).

## Plano

### Fase 1: POC em casa (agora)

- [x] Listas e lembretes por mensagem; disparo com recorrência; Alexa avisando a casa
- [x] Canal funcionando: Telegram (sem custo) enquanto o número de WhatsApp não chega
- [x] Claude: frases fora do padrão e conversa
- [x] Resumo da manhã às 7h
- [ ] Lembrete com "✅ feito" + escalonamento para a Alexa
- [x] Contas a pagar por mensagem e painel, com aviso e recorrência
- [x] Casa conectada: aparelhos pela Alexa, na hora ou agendado
- [ ] Contas lidas sozinhas: CPFL por e-mail, água por foto, boleto da escola pelo DDA
- [ ] Baixa automática via Open Finance (somente leitura)

**Critério para sair da fase 1:** 30 dias seguidos usando todos os dias, sem conta paga com atraso e sem "esqueci" na escola.

### Fase 2: amigos (5 a 10 famílias)

- Cadastro de casa por convite, sem eu mexer no banco
- Número próprio de WhatsApp por casa, ou um número central com várias casas
- Medir: mensagens por dia, lembretes confirmados, contas pagas em dia, NPS

### Fase 3: produto

- Doum Tecnologia como Tech Provider da Meta (verificação da empresa), para conectar o WhatsApp de cada família por coexistência
- Plano gratuito (listas e lembretes) e pago (contas, IA com fotos, Open Finance, Alexa)
- LGPD: política por casa, exclusão de dados pelo próprio usuário, dados de crianças com consentimento dos responsáveis

## Riscos

| Risco | Mitigação |
|---|---|
| Custo do WhatsApp (modelos de mensagem) | Lembretes dentro da janela de 24 h; Telegram como alternativa gratuita |
| Bancos lançando assistentes no WhatsApp | Foco na casa (escola, concessionárias, Alexa), não em operação bancária |
| Erro da IA marcar data errada | Confirmação na resposta ("📅 sex 20/12 às 08:00"); cancelamento por mensagem |
| Dados sensíveis de família | Supabase com RLS, chave secreta só no servidor, nada de dado real no Git |
