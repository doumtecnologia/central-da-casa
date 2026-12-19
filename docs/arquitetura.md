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
2. A Meta chama o webhook do n8n (`/webhook/<trecho aleatório>`).
3. O nó Code roda `interpretar.js` e transforma a frase numa ação estruturada (lista, itens, data, recorrência, destinatários).
4. `processar_comando()` no Supabase confere se o número está em `membros` (senão ignora), descarta reenvios, grava e monta a resposta.
5. O n8n responde pelo WhatsApp.

## Fluxo de um lembrete

1. O n8n roda a cada minuto e chama `lembretes_para_enviar()`: uma linha por destinatário, já marcando o lembrete como `enviando`.
2. Envia para cada pessoa. Lembretes da casa toda também são falados na Alexa pelo Home Assistant, fora do horário de silêncio (22h–7h).
3. `finalizar_lembrete()` marca como `enviado` ou, se for recorrente, reagenda para o próximo dia, semana ou mês. Em falha, tenta de novo em 5 minutos (até 3 vezes).

## Custos

- Supabase e Vercel: plano gratuito atende uma casa.
- WhatsApp Cloud API: respostas dentro de 24 h após a mensagem do morador são gratuitas; lembretes iniciados pelo sistema usam modelos de mensagem cobrados por envio.
