# 0005 — A IA lembra e organiza; nunca paga nem move dinheiro

**Data:** 2026-12-19 · **Situação:** aceita

## Contexto
A dor mais cara da família é a conta esquecida, e já existem assistentes que pagam boletos por mensagem. Pagar exige credenciais bancárias e abre espaço para golpes e erros caros.

## Decisão
- A Central lê contas, lembra antes do vencimento e entrega código de barras e Pix prontos; quem paga é a pessoa, no app do banco.
- O Claude é instruído a nunca inventar pagamentos ou dados bancários, e não existe nenhuma ação de pagamento no esquema.
- Open Finance, se entrar, entra só em modo leitura, para dar baixa nas contas.

## Consequências
- Menos conveniência que um assistente que paga.
- Nenhum risco de a IA mover dinheiro por engano ou por mensagem forjada.
