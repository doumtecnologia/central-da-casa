# 0011 — Painel financeiro e a IA respondendo pelo n8n

**Data:** 2026-12-19 · **Situação:** aceita

## Contexto
A casa tem duas fontes de renda fixas (dois aluguéis) além das contas. Só ver as contas a pagar não deixa o casal planejar: falta saber o que entra, como o mês fecha e para onde o dinheiro vai. Pediram também a IA pensando junto: onde economizar, o que pagar primeiro e previsões.

## Decisão
- **Entradas** ganham tabela própria (`entradas`), com "Recebi" e repetição mensal, do mesmo jeito que as contas: ao receber, a do mês seguinte fica prevista.
- **Fluxo de caixa** é calculado no banco (`fluxo_mensal`): 5 meses para trás, o atual e 3 à frente. Itens mensais sem lançamento futuro viram projeção. O painel e a IA usam a mesma função, então os números batem.
- **Orçamento** por categoria (`orcamentos`), comparado com o gasto do mês.
- **IA pelo n8n, não pelo painel.** O painel grava a pergunta em `analises`; o n8n pega a cada 4 s, junta o contexto (`contexto_financeiro`), chama o Claude com a credencial que já existe e grava a resposta. A chave da Anthropic continua só no n8n.
- Modelo: `claude-sonnet-5-5`, porque a resposta envolve contas e priorização. Limite de 20 perguntas por hora por casa, na política do banco.
- A IA só lê e sugere. Não paga, não move dinheiro e não indica investimento específico (segue a 0005).

## Consequências
- Nenhum segredo novo no Vercel.
- A resposta leva alguns segundos; o painel se atualiza sozinho enquanto espera.
- Os números enviados ao Claude são os da casa (valores, descrições, datas); nada de documento, conta bancária ou senha.

## Atualização (0.17.0)
O bot do Telegram usa o mesmo caminho: a pergunta vira um pedido em `analises` com o `telegram_id` de quem perguntou, e o n8n responde lá e no painel.
