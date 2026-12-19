# Fluxos do n8n

O n8n é a ponte entre o WhatsApp (Cloud API da Meta) e o Supabase. A inteligência fica em dois lugares versionados aqui:

- **`interpretar.js`**: entende frases em português ("põe leite na lista", "me lembra amanhã às 8h de pagar a luz") e devolve uma ação estruturada. É uma função pura, testada com `node --test n8n/interpretar.test.js`.
- **`resumo-manha.json`**: todo dia às 7h, um resumo por morador (lembretes de hoje e o que falta nas listas), via `resumo_manha()` (migração 0006).
- **Casa conectada**: ações do tipo `casa` voltam do banco com `alexa` (o apelido já trocado pelo nome do aparelho na Alexa, tabela `aparelhos`) e o n8n chama `alexa_devices.send_text_command` no Home Assistant, como se alguém tivesse falado com o Echo. Só moradores conseguem: a validação acontece antes, em `processar_comando`.
- **`ia.js`**: segunda camada, com o Claude (API da Anthropic). Só entra quando o interpretador não entende; responde por *tool use* com a mesma ação estruturada, validada por `lerRespostaIA` (`node --test n8n/ia.test.js`).
- **`supabase/migrations/0002_whatsapp.sql`**: `processar_comando()` grava a ação e monta a resposta; `lembretes_para_enviar()` e `finalizar_lembrete()` cuidam do disparo e da recorrência.

| Fluxo | O que faz |
|---|---|
| `whatsapp-entrada.json` | Webhook da Meta → interpreta → `processar_comando` → responde no WhatsApp |
| `telegram-entrada.json` | Mesmo cérebro pelo Telegram: o morador compartilha o próprio contato, `vincular_telegram` confere o número com o WhatsApp cadastrado e daí em diante `processar_telegram` delega para `processar_comando` |
| `lembretes-disparo.json` | A cada minuto: lembretes vencidos → envia no WhatsApp → marca enviado (ou agenda o próximo, se recorrente). Lembretes da casa toda também são falados na Alexa, via Home Assistant, fora do horário de silêncio (22h–7h) |

Os JSON são gerados por `montar.js`, que embute o interpretador no nó Code. No repositório eles vêm com marcadores (`__SUPABASE_URL__`, `__PHONE_ID__`, `__CAMINHO_WEBHOOK__`, `__VERIFY_TOKEN__`). Para gerar a sua versão:

```bash
SAIDA=/tmp/meus-fluxos SUPABASE_URL=https://xxxx.supabase.co PHONE_ID=123 \
CAMINHO_WEBHOOK="wa-$(openssl rand -hex 12)" VERIFY_TOKEN="$(openssl rand -hex 16)" \
HA_URL=http://192.168.0.10 ALEXA_NOTIFY=notify.sala_echo_dot_anunciar \
node n8n/montar.js
```

## Credenciais no n8n (tipo *Header Auth*)

| Nome | Header | Valor |
|---|---|---|
| `Supabase casa` | `apikey` | chave secreta do projeto (`sb_secret_…`) |
| `WhatsApp token` | `Authorization` | `Bearer <token do usuário de sistema>` |
| `Telegram casa` | (credencial Telegram API) | token do @BotFather |
| `Anthropic casa` | `x-api-key` | chave da API em console.anthropic.com |
| `HA token` | `Authorization` | `Bearer <token de longa duração do Home Assistant>` |

## Segurança

- A URL do webhook tem um trecho aleatório; o `GET` de verificação confere o `verify_token`.
- `processar_comando` só responde a números cadastrados em `membros` (aceita o wa_id brasileiro sem o 9) e ignora reenvios da Meta pelo `wa_message_id`.
- As funções são revogadas de `anon` e `authenticated`: só a chave secreta, guardada no n8n, chega nelas.

## Limite da API

Fora da janela de 24 h após a última mensagem da pessoa, a Meta só entrega **modelos aprovados**. O disparo hoje manda texto livre; o próximo passo é o modelo `lembrete_casa` (categoria utilidade).

## Armadilhas da Meta (resolvidas na montagem)

- **App não publicado só recebe webhooks de teste.** Mensagens reais, mesmo dos administradores, só chegam ao n8n depois de publicar o app (exige URL de política de privacidade; a da Central é `/privacidade`).
- **Token permanente = usuário do sistema.** Crie no portfólio empresarial, com validade "Nunca" e as permissões `whatsapp_business_messaging` e `whatsapp_business_management`.
- **Atribua três ativos ao usuário do sistema:** o app, a *conta do WhatsApp* **e** a *conta de mensagens*. Na estrutura nova da Meta, o ID que o painel chama de "conta de mensagens" é o que a API usa; sem ele, o envio falha com `(#133010) Account not registered` e as consultas com `Object ... does not exist`.
- **Inscreva a conta de mensagens no app:** `POST /{WABA_ID}/subscribed_apps` com o token. Sem isso o webhook é verificado, mas as mensagens reais nunca chegam.
- **Header Auth do n8n manda o valor como está:** o campo precisa ser `Bearer <token>`. Sem o prefixo, a Meta responde `code 190 Authentication Error`.
