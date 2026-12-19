# Changelog

Todas as mudanças relevantes da Central da Casa. Formato baseado em [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/), versões em [SemVer](https://semver.org/lang/pt-BR/). Enquanto a versão começar com 0, o projeto é uma prova de conceito usada por uma casa só.

## [0.12.0] — 2026-12-19

### Alterado
- **Visual novo, de livro-caixa.** Papel claro, tinta verde-escura e fios finos no lugar de cartões coloridos e gradientes; fonte Schibsted Grotesk; datas numa coluna à esquerda, valores alinhados à direita. Sem emojis na interface.
- **Hoje** (antigo Painel) abre com a semana da casa: sete dias com o que vence e o que está marcado em cada um. Depois vêm o que precisa de atenção, agenda, próximas contas, aparelhos e listas.
- Contas agrupadas pelo mês de vencimento, com totais; previsões aparecem apagadas, com “cerca de”, e não podem ser marcadas como pagas.
- Barra de abas fixa no rodapé; tela de entrada sem gradiente.

### Corrigido
- **Contas mensais em cascata.** Pagar uma conta mensal criava a do mês seguinte já pagável, e cliques repetidos pagavam meses futuros. Agora a do mês seguinte nasce como previsão e só vira conta quando a conta real chega (migração `0011`).
- **Comprovante.** PDF ou foto de comprovante só dá baixa se houver conta em aberto com o mesmo valor; a data do pagamento fica registrada.
- Mandar a mesma conta duas vezes não duplica.

## [0.11.0] — 2026-12-19

### Adicionado
- Conta por PDF ou foto: mande o boleto ou a fatura no bot e o Claude lê descrição, valor, vencimento e código para pagar. A conta entra em Contas e o código volta na resposta, pronto para copiar (migração `0010`).
- Só moradores têm arquivos lidos: `eh_morador_telegram` é conferido antes de chamar a IA.

### Alterado
- Comandos do painel chegam à Alexa em até 3 s.

## [0.10.0] — 2026-12-19

### Adicionado
- **Contas a pagar.** Tabela `contas` com categoria, valor, vencimento, código para pagar e recorrência mensal (migração `0009`).
  - Bot: "conta de luz 230 vence dia 25", "paguei a luz", "contas". Frases livres vão para o Claude.
  - Ao pagar uma conta mensal, a do mês seguinte já fica anotada.
  - O resumo da manhã avisa as atrasadas e as que vencem em até 3 dias.
- **Tela Contas:** total a pagar no mês, pago no mês, atrasadas, botão "Paguei", código de barras/Pix e cadastro manual.
- **Tela Casa:** botões de ligar e desligar para cada aparelho (e volume da TV). O botão grava em `comandos_casa`; o n8n entrega à Alexa em até 3 s (fluxo `comandos-painel.json`).
- **Painel da casa:** o início reúne próximo lembrete, contas mais urgentes, aparelhos, listas e agenda. Navegação com Painel, Contas, Listas, Lembretes e Casa.
- Comparativo de mercado em `docs/comparativo.md`.

### Segurança
- Só comandos de controle de aparelho chegam à Alexa (`comando_permitido`): compras, ligações e mensagens são recusadas, venham do bot, do Claude ou do painel ([decisão 0007](docs/decisoes/0007-comandos-da-casa-com-lista-permitida.md)).

## [0.9.0] — 2026-12-19

### Adicionado
- Comandos da casa com hora: "liga o ar às 22h", "desliga a TV daqui 1 hora", "liga o ar todo dia às 18h". Viram um lembrete com `comando_alexa`; o disparo executa na Alexa na hora e avisa quem pediu (migração `0008`).
- Aparelho `tv` com apelidos ("televisão", "tv da sala").

### Corrigido
- "liga o ar daqui 2 minutos" era executado na hora, ignorando o horário.
- "por favor" no fim do comando ia junto para a Alexa.

## [0.8.0] — 2026-12-19

### Adicionado
- Casa conectada: "liga o ar", "desliga a TV" pelo bot. O comando passa por `processar_comando` (só moradores) e o Home Assistant o entrega à Alexa com `alexa_devices.send_text_command` ([decisão 0006](docs/decisoes/0006-casa-conectada-pela-alexa.md)).
- Tabela `aparelhos` com o nome de cada aparelho na Alexa e os apelidos da família ("ar da sala" → "ar"). Migração `0007`.
- Documentação no padrão Doum: este changelog, registro de decisões em `docs/decisoes/` e telas em `docs/telas.md`.

## [0.7.0] — 2026-12-19

### Adicionado
- Resumo da manhã às 7h, um por morador: lembretes de hoje e o que falta nas listas. Migração `0006` e fluxo `resumo-manha.json`.

### Alterado
- Painel: lembretes a mais de 6 dias mostram a data ("Seg, 28/12"); o cartão de conversa aponta para o bot do Telegram.
- Claude: "semana que vem" sem dia vira a próxima segunda; o texto do lembrete sai sem ponto final.

### Corrigido
- "põe X na lista" sem nome da lista tentava recriar a lista Mercado e falhava.
- O botão "Compartilhar meu número" reaparecia em todas as respostas do Telegram.

## [0.6.0] — 2026-12-19

### Adicionado
- Claude (API da Anthropic) como segunda camada de entendimento, só quando o interpretador não entende. Resposta sempre por *tool use*, validada por `lerRespostaIA` antes de tocar no banco ([decisão 0003](docs/decisoes/0003-claude-como-segunda-camada.md)).
- Tipo `responder` em `processar_comando` para perguntas e conversa (migração `0005`).
- Visão de produto e dores da família brasileira em `docs/produto.md`.

## [0.5.0] — 2026-12-19

### Adicionado
- Telegram como canal: vínculo pelo contato do próprio usuário, mesmas regras do WhatsApp, lembretes entregues no Telegram de quem tiver (migração `0004`, [decisão 0002](docs/decisoes/0002-telegram-enquanto-o-whatsapp-nao-chega.md)).
- README de portfólio com vitrine das telas e arquitetura.

## [0.4.0] — 2026-12-18

### Adicionado
- Alexa: lembretes da casa toda falados no Echo, com silêncio das 22h às 7h (migração `0003`).
- Página pública `/privacidade` (exigida pela Meta).

## [0.3.0] — 2026-12-18

### Adicionado
- WhatsApp Cloud API: interpretador pt-BR com testes, `processar_comando` no Supabase, disparo de lembretes a cada minuto com recorrência (migração `0002`).

## [0.2.0] — 2026-12-18

### Adicionado
- Visual novo: tema índigo, modo escuro, navegação flutuante e demonstração pública em `/demo`.

## [0.1.0] — 2026-12-18

### Adicionado
- Painel Next.js com login por link mágico, listas e lembretes; esquema Supabase com RLS (migração `0001`).
