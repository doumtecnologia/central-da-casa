# Telas

Capturas da versão 0.13.0 (19/12/2026). O painel aparece com os dados fictícios da [demonstração pública](https://central-da-casa-delta.vercel.app/demo); as conversas são do bot real, na casa que serve de prova de conceito.

## Cockpit (computador)

![Cockpit do Coelho no computador](img/cockpit.png)

![Cockpit no modo escuro](img/cockpit-escuro.png)

## Painel (celular)

| Hoje | Contas | Casa |
|---|---|---|
| ![Hoje](img/telas/inicio.png) | ![Contas](img/telas/contas.png) | ![Casa](img/telas/casa.png) |
| ![Hoje no modo escuro](img/telas/inicio-escuro.png) | ![Contas no modo escuro](img/telas/contas-escuro.png) | ![Casa no modo escuro](img/telas/casa-escuro.png) |

| Listas | Lembretes |
|---|---|
| ![Listas](img/telas/listas.png) | ![Lembretes](img/telas/lembretes.png) |
| ![Listas no modo escuro](img/telas/listas-escuro.png) | ![Lembretes no modo escuro](img/telas/lembretes-escuro.png) |

- **Hoje:** a semana da casa (sete dias com o que vence e o que está marcado), o que precisa de atenção, agenda, próximas contas, aparelhos e listas.
- **Contas:** quanto falta pagar no mês, quanto já foi pago, atrasadas em vermelho, código de barras ou Pix. Contas mensais deixam a do mês seguinte como previsão, que vira conta quando a real chega.
- **Casa:** um cartão por aparelho da Alexa, com ligar, desligar e volume da TV. Chega na Alexa em até 3 segundos.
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

## Agenda (0.15.0)

Calendário do mês com lembretes, repetições, comandos da casa e vencimentos. À direita, o detalhe do dia e o formulário para marcar algo nele.

![Agenda no computador](img/telas/agenda-desktop.png)

![Agenda no celular](img/telas/agenda-celular.png)

## Finanças (0.16.0)

Entradas e saídas do mês, fluxo de caixa com previsão, entradas (aluguéis) com "Recebi", orçamento por categoria e o Coelho analisando os números com o Claude. As contas a pagar ficam logo abaixo, em "Saídas".

![Finanças no computador](img/telas/financas-desktop.png)

![Finanças no celular](img/telas/financas-celular.png)

## Casa com segurança (0.20.0)

Aparelhos pela Alexa e, embaixo, o estado do modo casa vazia e do alarme da noite com os últimos avisos das câmeras.

![Casa e segurança no computador](img/telas/casa-seguranca-desktop.png)
