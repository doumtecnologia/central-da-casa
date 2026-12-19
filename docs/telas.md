# Telas

Capturas da versão 0.8.0 (19/12/2026). O painel aparece com os dados fictícios da [demonstração pública](https://central-da-casa-delta.vercel.app/demo); as conversas são do bot real, na casa que serve de prova de conceito.

## Painel (celular)

| Início | Listas | Lembretes |
|---|---|---|
| ![Início](img/telas/inicio.png) | ![Listas](img/telas/listas.png) | ![Lembretes](img/telas/lembretes.png) |
| ![Início no modo escuro](img/telas/inicio-escuro.png) | ![Listas no modo escuro](img/telas/listas-escuro.png) | ![Lembretes no modo escuro](img/telas/lembretes-escuro.png) |

- **Início:** o próximo lembrete em destaque, as listas com quantos itens faltam e a agenda dos próximos dias. Lembretes a mais de 6 dias mostram a data.
- **Listas:** uma aba por lista, itens com quantidade e marcação de feito. O que chega pelo bot aparece aqui na hora.
- **Lembretes:** agendar para um, vários ou todos os moradores, com recorrência, e cancelar com um toque.

### Entrar

![Tela de entrar](img/telas/entrar.png)

Login sem senha: o morador recebe um link mágico no e-mail cadastrado.

## Bot no Telegram

| Listas e lembretes | Pergunta livre (Claude) | Frase livre virando lembrete |
|---|---|---|
| ![Lista e lembrete pelo bot](img/telas/bot-lista.png) | ![Pergunta respondida pelo Claude](img/telas/bot-pergunta.png) | ![Lembrete criado pelo Claude](img/telas/bot-lembrete.png) |

- Frases comuns ("me lembra daqui 5 minutos", "põe leite na lista") são entendidas pelo interpretador próprio, sem custo.
- Perguntas e frases livres vão para o Claude, que devolve uma ação validada antes de gravar ([decisão 0003](decisoes/0003-claude-como-segunda-camada.md)).
- "liga o ar" e "desliga a TV" vão para a Alexa pelo Home Assistant ([decisão 0006](decisoes/0006-casa-conectada-pela-alexa.md)).

## Como atualizar estas capturas

```bash
NEXT_PUBLIC_SUPABASE_URL=https://exemplo.supabase.co NEXT_PUBLIC_SUPABASE_ANON_KEY=demo npm run build
npx next start -p 3100
# em outro terminal: Playwright, 390×844, escala 2, pt-BR, America/Sao_Paulo, claro e escuro
```

As rotas `/demo/*` não leem o banco, então as capturas não expõem dados reais.
