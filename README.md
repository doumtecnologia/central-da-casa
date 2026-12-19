# Coelho, a central da casa

**Uma central doméstica para organizar a casa a dois: listas, lembretes, contas e aparelhos, por mensagem (Telegram e WhatsApp), por um painel web e pela Alexa, com o Claude entendendo o jeito brasileiro de falar.** Tudo em infraestrutura própria, sem um app de terceiros guardando a rotina da família.

[**Ver a demonstração →**](https://central-da-casa-delta.vercel.app/demo) &nbsp;·&nbsp; dados fictícios, sem login &nbsp;·&nbsp; [todas as telas](docs/telas.md) &nbsp;·&nbsp; [comparativo](docs/comparativo.md) &nbsp;·&nbsp; versão 0.14.0 ([changelog](CHANGELOG.md))

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/img/cockpit-escuro.png">
  <img alt="Cockpit do Coelho no computador: relógio do mês, mostradores, contas que precisam de atenção e a semana da casa" src="docs/img/cockpit.png">
</picture>

![Telas do painel: entrada, início, listas e lembretes](docs/img/vitrine.png)

<details>
<summary>Modo escuro (segue o tema do celular)</summary>

![Telas do painel no modo escuro](docs/img/vitrine-escuro.png)

</details>

## O problema

Casal com filhos, rotina cheia e a organização espalhada: lista de mercado num grupo de WhatsApp, recados da escola num app, conta de luz no e-mail, lembretes na cabeça de um só. Os apps de "organização a dois" resolvem um pedaço cada e não conversam com nada.

A Central junta tudo onde a família já está, **o WhatsApp**, e guarda os dados num banco próprio.

```text
você  ▸ põe leite, 6 ovos e pão na lista do mercado
casa  ▸ 🛒 Anotei na lista Mercado: leite, 6 ovos, pão.
        Agora são 3 itens.

você  ▸ lembra a gente toda segunda às 7h de colocar o lixo
casa  ▸ ⏰ Combinado!
        Colocar o lixo
        📅 seg 21/12 às 07:00
        🔁 toda semana
        👥 André e Mariana
```

Na segunda, às 7h, o lembrete chega no WhatsApp dos dois **e é falado pela Alexa da sala**.

## Arquitetura

```mermaid
flowchart LR
  subgraph Casa["🏠 Casa (notebook com Hyper-V)"]
    N8N["n8n<br/>(Docker, VM Debian)"]
    HA["Home Assistant<br/>(VM HAOS)"]
    ECHO["Echo Dot<br/>(Alexa)"]
  end
  WA["WhatsApp<br/>Cloud API (Meta)"] -- webhook --> CF["Cloudflare Tunnel<br/>+ Access"] --> N8N
  N8N -- resposta / lembrete --> WA
  N8N -- "RPC (chave secreta)" --> SB[("Supabase<br/>Postgres + Auth + RLS")]
  N8N -- "notify.send_message" --> HA --> ECHO
  WEB["Painel Next.js<br/>(Vercel)"] -- "chave pública + RLS" --> SB
  CEL["📱 Celulares"] -- Tailscale --> HA
```

| Peça | Papel |
|---|---|
| **Painel** (este repo) | Next.js 16 na Vercel: listas, lembretes e visão geral. Login por link mágico, PWA instalável, modo escuro. |
| **Supabase** | Postgres com Row Level Security: cada morador só enxerga a própria casa. Também guarda a lógica dos comandos (`processar_comando`). |
| **n8n** | Recebe o webhook da Meta, interpreta a frase, chama o Supabase, responde e dispara os lembretes a cada minuto. |
| **Home Assistant** | Fala os lembretes da casa no Echo Dot (integração oficial *Alexa Devices*) e, no futuro, presença e sensores. |
| **Cloudflare Tunnel** | Publica o n8n sem abrir portas no roteador. O editor fica atrás do Cloudflare Access; só `/webhook/*` é público. |

Detalhes em [docs/arquitetura.md](docs/arquitetura.md), [n8n/README.md](n8n/README.md), no [registro de decisões](docs/decisoes/README.md) e na visão de produto em [docs/produto.md](docs/produto.md).

## Decisões técnicas

- **Duas camadas de entendimento.** O Claude (API da Anthropic) entra só quando o interpretador próprio não entende a frase, e responde sempre por *tool use* com uma ação validada antes de tocar no banco.
- **Interpretador próprio para frases comuns.** [`n8n/interpretar.js`](n8n/interpretar.js) é uma função pura que entende listas, datas relativas ("amanhã às 8h", "sexta", "dia 20", "daqui a 30 minutos") e recorrência ("toda segunda", "todo dia 10") em português. Resposta instantânea, custo zero e coberta por testes (`node --test n8n/interpretar.test.js`).
- **Regras de negócio no banco.** `processar_comando()` é uma função `security definer` no Postgres: valida o número, evita processar a mesma mensagem duas vezes (`wa_message_id` único), grava e devolve a resposta pronta. O n8n fica só como cola.
- **Disparo sem duplicidade.** `pegar_lembretes_vencidos()` usa `for update skip locked`; `finalizar_lembrete()` é idempotente e reagenda recorrentes (dia, semana, mês).
- **Menor privilégio.** O painel usa a chave pública e depende do RLS; a chave secreta vive só no n8n. As funções do WhatsApp são revogadas de `anon` e `authenticated`.
- **Só convidados entram.** Login por link mágico com `shouldCreateUser: false`; e-mails enviados por SMTP próprio (Resend) com domínio verificado.
- **Demonstração pública separada dos dados reais.** As telas recebem dados por props; `/demo` monta as mesmas telas com dados fictícios e formulários inertes.
- **Pagamentos: lembrar, nunca pagar.** O sistema avisa e entrega o código; quem paga é a pessoa, no app do banco.

## Estrutura

```text
src/
  app/(painel)/      páginas autenticadas (início, listas, lembretes)
  app/demo/          mesma interface com dados fictícios
  app/entrar/        login por link mágico
  ui/telas.tsx       telas (recebem dados e ações por props)
  ui/telas-casa.tsx  contas e aparelhos
  lib/               Supabase, datas em America/Sao_Paulo
supabase/migrations/ esquema, RLS e funções (0001 base, 0002 WhatsApp, 0003 Alexa, 0004 Telegram,
                     0005 IA, 0006 resumo da manhã, 0007 casa conectada, 0008 comandos agendados,
                     0009 contas e comandos do painel, 0010 arquivos, 0011 comprovantes)
n8n/                 interpretador e camada de IA (com testes), gerador dos fluxos e os fluxos exportados
docs/                arquitetura, produto, telas e decisões (docs/decisoes)
```

## Rodando o seu

1. **Supabase:** crie um projeto e rode as migrações de [`supabase/migrations`](supabase/migrations) em ordem, no SQL Editor.
2. **Moradores:** copie [`supabase/seed.exemplo.sql`](supabase/seed.exemplo.sql), preencha nomes, WhatsApps e e-mails reais e rode. Não faça commit da cópia.
3. **Login:** em *Authentication → Users*, convide os e-mails dos moradores. Em *URL Configuration*, cadastre a URL do painel e `/auth/callback`. Para enviar mais de 2 e-mails por hora, configure SMTP próprio.
4. **Painel:** importe o repositório na Vercel com as variáveis do [`.env.example`](.env.example).
5. **WhatsApp, lembretes e Alexa:** siga [n8n/README.md](n8n/README.md). Ele inclui as armadilhas da configuração da Meta que já resolvemos.

```bash
cp .env.example .env.local   # preencha
npm install
npm run dev                  # http://localhost:3000/demo funciona sem login
node --test n8n/interpretar.test.js
```

## Segurança e privacidade

- Nenhum dado real vive neste repositório: só código, esquema e exemplos. Os fluxos do n8n vêm com marcadores no lugar de URLs e IDs.
- O robô do WhatsApp responde **somente** aos números cadastrados em `membros` e ignora todo o resto.
- A URL do webhook tem um trecho aleatório, e a verificação da Meta confere um token.
- [Política de privacidade](https://central-da-casa-delta.vercel.app/privacidade) pública, com os direitos previstos na LGPD.

## Roadmap

- [x] Esquema base: casa, membros, listas, lembretes, log de mensagens
- [x] Painel: login por link mágico, listas, lembretes, modo escuro, demonstração pública
- [x] WhatsApp → listas e lembretes (interpretador pt-BR com testes)
- [x] Disparo de lembretes com recorrência
- [x] Alexa: lembretes da casa falados no Echo, com horário de silêncio
- [x] Telegram como segundo canal (vínculo pelo contato)
- [x] Claude para frases fora do padrão e conversa
- [x] Resumo da manhã às 7h
- [x] Casa conectada: "liga o ar", "desliga a TV" pela Alexa (apelidos por casa)
- [x] Comandos da casa agendados: "liga o ar todo dia às 18h"
- [ ] Confirmar com ✅ no lembrete; se ninguém confirmar, a Alexa avisa
- [ ] Número definitivo da casa na Cloud API e modelo de mensagem para lembretes fora da janela de 24 h
- [x] Contas a pagar: anotar por mensagem ou painel, "paguei a luz", mensais que se renovam, aviso no resumo da manhã
- [x] Painel da casa e tela Casa com botões para os aparelhos
- [x] Conta lida de PDF ou foto enviada no bot (Claude com visão)
- [ ] Contas lidas sozinhas do e-mail e do DDA
- [ ] Recados da escola e boletos do DDA (via notificações do celular no Home Assistant)
- [ ] Conta conjunta via Open Finance, somente leitura, para dar baixa nas contas pagas
- [ ] Presença: "saiu do mercado e faltou o leite"

## Stack

Next.js 16 · React 19 · Tailwind CSS 4 · Schibsted Grotesk · Claude (Anthropic API) · Supabase (Postgres, Auth, RLS) · n8n · WhatsApp Cloud API · Home Assistant · Cloudflare Tunnel · Tailscale · Vercel · Resend

## Autor

**André Melo** · [Doum Tecnologia](https://doumtecnologia.com.br), Ourinhos/SP

## Licença

[MIT](LICENSE)
