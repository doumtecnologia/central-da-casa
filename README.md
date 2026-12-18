# Central da Casa

Uma central para organizar a casa a dois: **listas, lembretes e rotina**, pelo **WhatsApp** e por um **painel web**, integrada ao **Home Assistant**. Tudo em infraestrutura própria, sem app de terceiros guardando a vida da família.

> Projeto pessoal, aberto para quem quiser montar o seu. Em construção — veja o [roadmap](#roadmap).

## Como funciona

```
WhatsApp (os moradores)
        │
        ▼
n8n ──► entende a mensagem ──► Supabase (Postgres + Auth + RLS)
 │                                   ▲
 ├── dispara lembretes no horário ───┤
 └── Home Assistant (casa, presença) ┘
                                     │
                     Painel web (Next.js na Vercel)
```

| Peça | Papel |
|---|---|
| **Supabase** | Banco de dados e login. Cada morador só enxerga a própria casa (Row Level Security). |
| **Painel (este repo)** | Next.js 16 na Vercel: listas, lembretes, visão geral. Instalável no celular. |
| **n8n** | Recebe e responde o WhatsApp (Cloud API), dispara os lembretes, fala com o Home Assistant. |
| **Home Assistant** | Contexto da casa: presença, dispositivos, automações. |

Mais detalhes em [docs/arquitetura.md](docs/arquitetura.md).

## Rodando o seu

1. **Supabase:** crie um projeto e rode [`supabase/migrations/0001_base.sql`](supabase/migrations/0001_base.sql) no SQL Editor.
2. **Moradores:** copie [`supabase/seed.exemplo.sql`](supabase/seed.exemplo.sql), coloque nomes, WhatsApps e e-mails reais e rode. Não faça commit da cópia.
3. **Login:** em *Authentication → Users*, convide os e-mails dos moradores. Só convidados entram (`shouldCreateUser: false`). Em *URL Configuration*, cadastre a URL do painel e `/auth/callback`.
4. **Painel:** importe o repositório na Vercel com as variáveis do [`.env.example`](.env.example).
5. **WhatsApp e lembretes:** veja [n8n/README.md](n8n/README.md).

Desenvolvimento local:

```bash
cp .env.example .env.local   # preencha
npm install
npm run dev
```

## Segurança e privacidade

- Nenhum dado real vive neste repositório: só código, esquema e exemplos.
- O painel usa a chave pública (anon/publishable); quem protege os dados é o RLS.
- A chave `service_role` fica **apenas** no n8n, nunca no painel nem no Git.
- O robô do WhatsApp responde **somente** aos números cadastrados em `membros`.
- Pagamentos não são executados pelo sistema: ele lembra e mostra o código; a pessoa paga no app do banco.

## Roadmap

- [x] Esquema base: casa, membros, listas, lembretes, log de mensagens
- [x] Painel: login por link mágico, listas, lembretes
- [ ] n8n: WhatsApp → listas e lembretes (com IA para entender a frase)
- [ ] n8n: disparo de lembretes e recorrência
- [ ] Contas a pagar (vencimentos, boletos, Pix copia e cola)
- [ ] Conta conjunta via Open Finance (somente leitura)
- [ ] Home Assistant: presença e gatilhos ("chegou em casa → lembra da lista")

## Licença

[MIT](LICENSE)
