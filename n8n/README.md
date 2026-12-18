# Fluxos do n8n

Os fluxos ficam aqui exportados em JSON, **sem credenciais** (o n8n não exporta segredos).

| Fluxo | Status |
|---|---|
| `whatsapp-entrada.json` — recebe mensagens, entende e grava | em construção |
| `lembretes-disparo.json` — roda a cada minuto e envia lembretes | em construção |

## Credenciais necessárias no n8n

- **Supabase:** URL do projeto + chave `service_role` (só no n8n).
- **WhatsApp Cloud API:** token permanente do usuário de sistema + ID do número.
- **Home Assistant (opcional):** token de longa duração.

## Regra de ouro

O fluxo de entrada responde **apenas** a números presentes em `membros`. Qualquer outro remetente é ignorado — importante quando o número é compartilhado com um WhatsApp Business.
