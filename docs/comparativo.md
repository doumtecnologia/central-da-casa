# Comparativo de mercado

Onde a Central da Casa se encaixa entre o que as famílias já usam. Levantamento de dezembro de 2026, a partir de sites, lojas de apps e comunidades; preços e recursos mudam, então este documento é revisto a cada fase do [plano](produto.md).

## Resumo

Ninguém junta as três coisas que a família brasileira precisa num lugar só: **a rotina da casa** (listas, lembretes, escola), **as contas de consumo** (luz, água, boleto, DDA) e **a casa física** (Alexa, aparelhos), tudo **por mensagem** e **em português do Brasil**. Cada concorrente resolve uma fatia.

## Tabela

✅ resolve bem · ◐ resolve em parte · — não resolve

| | Por mensagem | Listas e lembretes | Contas de consumo | Escola | Casa conectada | IA em pt-BR | Família (multiusuário) |
|---|---|---|---|---|---|---|---|
| **Central da Casa** | ✅ Telegram (WhatsApp em breve) | ✅ | ✅ anota, avisa, recorrente | ◐ por lembrete; ClassApp no plano | ✅ Alexa, com agendamento | ✅ Claude | ✅ |
| Cozi | — app | ✅ | — | ◐ calendário | — | — | ✅ |
| FamilyWall | — app | ✅ | ◐ orçamento manual | ◐ calendário | — | — | ✅ |
| TimeTree | — app | ◐ calendário | — | ◐ calendário | — | — | ✅ |
| Skylight, Hearth, Nori (telas de parede) | — | ✅ | — | ◐ | ◐ | ◐ em inglês | ✅ |
| Fambot, Ollie, Ohai (assistentes de IA para famílias) | ◐ SMS/iMessage, EUA | ✅ | — | ◐ | — | ◐ em inglês | ✅ |
| Porquim IA, Pierre, BobiCash | ✅ WhatsApp | — | ◐ gastos individuais | — | — | ✅ | — individual |
| Friday | ✅ WhatsApp | — | ✅ paga boletos | — | — | ✅ | — individual |
| Assistentes de banco no WhatsApp (BB, Bradesco b.ia, Itaú, Mercado Pago) | ✅ WhatsApp | — | ◐ só a conta daquele banco | — | — | ✅ | — individual |
| Home Assistant + comunidade (Beacon, ChoreOps, Billy) | ◐ | ◐ | ◐ manual | — | ✅ | ◐ | ◐ tablet da parede |
| Grupo de WhatsApp do casal | ✅ | ◐ se lembrar | — | ◐ encaminhando | — | — | ✅ |

## Onde a Central ganha

1. **Família, não indivíduo.** Os assistentes financeiros brasileiros falam com uma pessoa. A Central fala com a casa: o lembrete "a gente" chega para os dois, a conta paga por um some para o outro.
2. **Conta de consumo, não investimento.** O atraso que dói é o da luz, da água e da escola, por esquecimento. A Central anota pelo jeito que a pessoa fala, avisa no resumo da manhã e renova as mensais sozinha.
3. **A casa física junto.** "Liga o ar às 22h" no mesmo lugar em que se anota o leite. Nenhum organizador familiar faz isso; o Home Assistant faz, mas só para quem configura.
4. **Sem app novo.** Mensagem para quem não quer instalar nada, painel para quem quer ver tudo, Alexa para quem está com as mãos ocupadas.
5. **Não paga contas.** Decisão de produto ([0005](decisoes/0005-ia-nunca-move-dinheiro.md)): menos conveniente que o Friday, mas sem risco de a IA mover dinheiro por engano ou por mensagem forjada.

## Onde a Central perde (hoje)

| Lacuna | Quem faz melhor | Plano |
|---|---|---|
| Não lê a conta sozinha (e-mail, foto, DDA) | Friday, bancos | Fase 1: CPFL por e-mail, água por foto (Claude com visão), DDA pelas notificações do celular |
| WhatsApp ainda não está no ar | Porquim, Pierre, bancos | Número próprio na Cloud API assim que o chip chegar |
| Depende de um computador ligado em casa | Todos os SaaS | Fase 3: n8n na nuvem e uma ponte local só para a casa conectada |
| Calendário compartilhado | Cozi, TimeTree | Integrar Google Agenda em vez de competir |
| Sem app nativo | Cozi, FamilyWall | O painel já é PWA; app nativo só se a fase 2 pedir |

## Fontes

Pesquisa feita em 19/12/2026 nas páginas oficiais e lojas de apps de cada produto citado, em reportagens sobre assistentes de banco no WhatsApp e em discussões da comunidade Home Assistant. Os números sobre as famílias brasileiras estão com as fontes em [produto.md](produto.md).
