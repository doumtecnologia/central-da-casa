# Arquitetura

## Princípios

1. **Os dados ficam com a família.** Supabase é a fonte da verdade; WhatsApp é só o canal.
2. **Leitura antes de escrita.** Integrações financeiras são somente leitura. O sistema nunca move dinheiro.
3. **Menor privilégio.** Painel com chave pública + RLS; n8n com `service_role`, guardada só nele.
4. **Tudo versionado.** Esquema em `supabase/migrations`, fluxos do n8n exportados em `n8n/` (sem credenciais).

## Modelo de dados (fase 1)

| Tabela | Para quê |
|---|---|
| `casas` | Uma casa (fuso horário próprio). |
| `membros` | Moradores: nome, WhatsApp pessoal, e-mail do login. |
| `listas`, `itens_lista` | Mercado, farmácia, casa… |
| `lembretes` | Texto, quando, recorrência, destinatários, status. |
| `mensagens` | Log de entrada/saída do WhatsApp; `wa_message_id` único evita processar duas vezes. |

Funções:

- `pegar_lembretes_vencidos(limite)` — marca como `enviando` e devolve os vencidos, com `for update skip locked` (o n8n chama a cada minuto, sem duplicar envio).
- `vincular_membro()` — no primeiro login, liga `auth.users` ao membro pelo e-mail.
- `minhas_casas()` — base das políticas de RLS.

## Fluxo de uma mensagem

1. Morador manda "põe leite na lista do mercado" para o número da casa.
2. A Meta chama o webhook do n8n (`/webhook/...`), protegido por assinatura.
3. O n8n confere se o número está em `membros`; se não estiver, ignora.
4. Interpreta a frase (IA com saída estruturada: ação, lista, item, data).
5. Grava no Supabase, registra em `mensagens` e responde confirmando.

## Fluxo de um lembrete

1. O n8n roda a cada minuto e chama `pegar_lembretes_vencidos`.
2. Envia a mensagem (modelo aprovado pela Meta, já que é fora da janela de 24 h).
3. Marca `enviado` ou `erro`; se for recorrente, cria a próxima ocorrência.

## Custos

- Supabase e Vercel: plano gratuito atende uma casa.
- WhatsApp Cloud API: respostas dentro de 24 h após a mensagem do morador são gratuitas; lembretes iniciados pelo sistema usam modelos de mensagem cobrados por envio.
