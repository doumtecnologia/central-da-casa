# Changelog

Todas as mudanças relevantes da Central da Casa. Formato baseado em [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/), versões em [SemVer](https://semver.org/lang/pt-BR/). Enquanto a versão começar com 0, o projeto é uma prova de conceito usada por uma casa só.

## [0.24.0] - 2026-12-23

### Adicionado
- **Câmera tampada**: o Claude agora reconhece câmera coberta, virada ou com a imagem preta de repente (`tampada`). Com o alarme ligado, toca a sirene.
- **Câmera sem imagem**: com o vigia ligado, se o detector de uma câmera ficar 2 minutos sem imagem, chega um aviso ("pode ser o Wi-Fi ou alguém mexendo nela") e outro quando voltar. Sem sirene, para não acordar a casa por uma queda de Wi-Fi.

## [0.23.3] - 2026-12-23

### Mudado
- Quem liga ou desliga o alarme ou a casa vazia pelo Telegram recebe só a resposta do Coelho; o aviso do vigia vai para os outros moradores (migração 0020, `contexto_vigia` com `mudou_modo`). Mudanças fora do Telegram (6h automática, Home Assistant) continuam avisando todo mundo.
- "desliga o alarme" entre 6h e 17h responde "Alarme da noite desligado" em vez de "Boa noite!".

## [0.23.2] - 2026-12-23

### Corrigido
- **Mensagens repetidas** ("Alarme da noite ligado" duas vezes, vários alarmes no mesmo minuto): o vigia checava a cada 2 s, mas cada rodada levava ~6 s com fotos e Claude, então rodadas se sobrepunham e repetiam o mesmo evento. Agora são dois fluxos: `Casa - vigia (casa vazia)` só checa (menos de 1 s) e chama `Casa - vigia avisos` sem esperar.
- Alarme repetido (outra câmera logo depois) não promete mais a sirene: diz "a sirene já tocou".
- Se o Claude não conseguir analisar, o aviso diz isso e usa a última foto, não a primeira (que às vezes chega borrada).

- **"Não consegui analisar a foto"**: o modelo da visão raciocina antes de responder e gastava os 200 tokens só pensando. Limite subiu para 2000.

- **Passou na frente e ninguém viu**: com sol e vento o sensor fica em "movimento" sem parar, e o vigia só olhava quando ele passava de parado para movimento. Agora, enquanto o movimento durar, olha de novo a cada 30 s.

### Mudado
- Movimento em que o Claude vê só sombra, luz ou folhas (`nada`) fica só no painel, sem mensagem no Telegram. Animal continua avisando, sem sirene.

### Nota de operação
- Na publicação, a API do n8n ignorou o filtro por nome e o fluxo `Casa - teste Home Assistant` foi sobrescrito por engano. Foi restaurado pelo histórico de versões (mesmo ID, webhook `casa-teste`). Para publicar, procurar fluxos pelo ID, nunca pelo filtro de nome.

## [0.23.1] - 2026-12-23

### Corrigido
- **Sirene continuava depois de desligar o alarme**:
  - duas câmeras ao mesmo tempo viravam dois alarmes; agora é um alarme só a cada 2 minutos (`repetido`);
  - a insistência só continua com o alarme ou a casa vazia ligados (migração 0019);
  - o script da sirene não enfileira mais (`single`) e para na hora em que o alarme desliga (automação `coelho_alarme_parar`, que também devolve o volume do Echo).

## [0.23.0] - 2026-12-23

### Mudado
- **Fotos no momento certo**: antes a foto saía 6–8 s depois do movimento (a câmera abria o vídeo do zero) e a pessoa já tinha saído. Agora:
  - canal de fotos no go2rtc (`entrada_foto`, `fundo_foto`: vídeo leve convertido em MJPEG, em que cada quadro já é uma foto) → `camera.*_alerta` responde em ~2 s;
  - três fotos seguidas por aviso e o Claude escolhe a melhor (`melhor` na resposta);
  - vigia confere a cada 2 s.
- Campainha: filtro pelo pacote real do app da Allo (`com.interbra.smarteye`) e pela notificação "Tem uma visita".

### Segurança
- Abrir a API do go2rtc (porta 1984) para a rede interna foi descartado: ela controla o go2rtc inteiro. As fotos usam a porta de vídeo que já existia (8554).

## [0.22.0] - 2026-12-23

### Adicionado
- **Campainha (Intelbras Allo)**: quando o app da Allo notifica no celular, a Alexa avisa "Tem alguém no portão" e o Telegram recebe a foto da entrada com a descrição do Claude, sempre (com ou sem modo ligado).
- Lembrete (30/12) para decidir sobre cópia dos backups do Home Assistant fora do notebook.

## [0.21.1] - 2026-12-23

### Adicionado
- Painel (Casa → Segurança): "Casa no ar · último sinal às 12:05" (ou fora do ar, ou Home Assistant sem responder) e a lista de visitas combinadas.

### Manutenção
- Home Assistant: backup completo antes de atualizar; Core 2026.12.2 → 2026.12.3 e Tailscale 0.32.1 → 0.32.2. Conferido depois: câmeras, detectores, ajudantes, script e automações de pé.
- Backup automático do Home Assistant: todo domingo às 3h30, guardando os 4 últimos (só no próprio notebook por enquanto).

## [0.21.0] - 2026-12-23

### Adicionado
- **O Coelho olha a foto**: cada aviso com câmera passa pelo Claude (visão), que diz se é pessoa, animal, veículo ou nada, numa frase. No alarme da noite a sirene só toca com pessoa, veículo ou na dúvida; gato e sombra viram só uma mensagem.
- **Visitas combinadas**: "a diarista vem quinta das 8 às 12" (pelo Claude), "visitas", "cancela a visita da diarista". Movimento nesse horário vem com "Provavelmente: a diarista".
- **Casa fora do ar**: o n8n manda um batimento por minuto ao Supabase (com o estado do Home Assistant). Um job do próprio Supabase (pg_cron + pg_net) avisa no Telegram se ficar 5 minutos sem sinal; quando volta, o n8n avisa que voltou.
- **Simular presença**: com a casa vazia, a TV liga à noite em horário variável e desliga mais tarde.
- Banco: migrações 0017 (batimento, visitas, `contexto_vigia`) e 0018 (`verificar_batimento` e o job `casa-fora-do-ar`; token do bot no Vault).
- n8n: vigia reorganizado e fluxo "Casa - batimento".

## [0.20.0] - 2026-12-23

### Adicionado
- **Segurança no painel** (aba Casa): estado do modo casa vazia e do alarme da noite, último disparo e os últimos avisos das câmeras. Sem vídeo no painel, de propósito.
- O vigia espelha no banco o estado dos modos sempre que mudam no Home Assistant (`sincronizar_modos`).
- Resumo da manhã ganha o bloco **Noite** com os avisos das câmeras desde as 20h.
- Alarme: o Echo vai a 100% durante o disparo e volta ao volume de antes.

### Mudado
- O bot se apresenta como **Coelho** no vínculo do Telegram e na ajuda.
- Religação do detector que cai: 10 s (antes 30 s).
- Editor de arquivos do Home Assistant desligado quando não está em uso.

## [0.19.0] - 2026-12-23

### Adicionado
- **Câmeras**: entrada e fundo (iCSee, protocolo DVRIP pelo go2rtc), sala (webcam). Detecção de movimento com `ffmpeg_motion`, que só roda quando alguém está vigiando.
- **Alarme da noite**:
  - Às 20h o Coelho pergunta no Telegram se liga o alarme e repete a cada 15 min até alguém responder (até 23h45). "sim"/"não" respondem; "liga o alarme"/"desliga o alarme" a qualquer hora.
  - Com o alarme ligado, só entrada e fundo vigiam. Movimento → foto no Telegram, sirene e aviso falado na Alexa, notificação crítica no celular (app do Home Assistant).
  - Sem "ok", o Coelho insiste a cada 2 minutos (sirene, Alexa e alerta crítico), até 3 vezes. A ligação pelo Twilio foi descartada: o alerta crítico do app do Home Assistant é grátis e toca no silencioso.
  - Desliga sozinho às 6h.
- Banco (migração 0015): estado da pergunta e do disparo em `casas`; `alarme_perguntar`, `alarme_disparou`, `alarme_quem_ligar`; `processar_comando` ganha `alarme`, `sim_nao` e `visto`.
- n8n: fluxo "Casa - alarme da noite (pergunta)"; o vigia ganha o ramo do alarme (Home Assistant `script.coelho_alarme`, insistência a cada 2 min).

### Mudado
- Vigia a cada 3 s e foto pelo vídeo leve das câmeras externas (`camera.*_alerta`).
- Sensibilidade dos detectores: 2% nas externas, 3% na sala.

## [0.18.0] - 2026-12-23

### Adicionado
- **Câmera da sala**: webcam do notebook no Home Assistant pelo go2rtc (`casa/webcam`, `docs/cameras.md`).
- **Modo casa vazia** pelo bot: "saímos", "estamos fora", "modo viagem" ligam; "voltamos", "chegamos" desligam. Liga a chave `input_boolean.casa_vazia` no Home Assistant.
- **Coelho vigia** (n8n, a cada 5 s): com o modo ligado, avisa no Telegram, para todos os moradores, qualquer sensor de movimento, porta ou janela que disparar (com foto da câmera correspondente), câmera que sair do ar ou voltar, e quando o modo liga ou desliga. No máximo um aviso por sensor por minuto. Tudo fica registrado em `alertas`.
- Banco (migração 0014): `casas.casa_vazia`, `alertas`, `moradores_telegram`, `registrar_alerta`; `processar_comando` ganha `modo_casa`.
- `n8n/vigia.js` com testes.

## [0.17.0] - 2026-12-20

### Adicionado
- **Finanças pelo bot**:
  - "recebi o aluguel da casa da Vila" marca a entrada como recebida e deixa a do mês seguinte prevista. Se houver mais de um aluguel e a frase não disser qual, o bot lista e pergunta.
  - "aluguel da sala 1850 todo dia 10" anota uma entrada nova (pelo Claude).
  - "finanças" ou "como estão as finanças?" mostra quanto entra, sai e sobra no mês, e o que falta entrar.
  - Perguntas como "dá para guardar quanto por mês?" vão para o Coelho, que responde no próprio Telegram com os números da casa.
- Banco (migração 0013): `processar_comando` passa a tratar `entrada`, `receber`, `ver_financas` e `analise` e entrega o resto ao corpo anterior (`processar_comando_base`); `analises.telegram_id`; `receber_entrada_id`.
- n8n: a análise financeira responde no Telegram quando a pergunta veio de lá.

## [0.16.0] - 2026-12-19

### Adicionado
- **Finanças**: a aba Contas virou um painel financeiro da casa.
  - Mostradores do mês: o que entra, o que sai, a sobra e a sobra prevista dos próximos meses.
  - Fluxo de caixa com 6 meses de histórico e 3 de previsão (listrado), com a linha da sobra de cada mês.
  - **Entradas**: aluguéis, salários e extras, com "Recebi"; as mensais deixam a do mês seguinte prevista.
  - **Orçamento do mês** por categoria, com barra de gasto contra o limite.
  - **Pensar junto com o Coelho**: perguntas prontas ("Como fecha este mês?", "Onde dá para economizar?", "O que pagar primeiro?"…) ou livres, respondidas pelo Claude com os números da casa.
- Banco (migração 0012): `entradas`, `orcamentos`, `analises`, `receber_entrada`, `fluxo_mensal`, `meu_fluxo_mensal`, `contexto_financeiro`, `pegar_analises`, `responder_analise`.
- n8n: fluxo "Casa - análise financeira" (`n8n/financeiro.js`, com testes).
- Decisão 0011: financeiro com IA pelo n8n.

### Mudado
- Menu: "Contas" passa a se chamar "Finanças" (rota `/contas`). As contas a pagar continuam lá, na parte "Saídas".

## [0.15.0] - 2026-12-19

### Adicionado
- **Agenda**: a aba Lembretes virou um calendário do mês inteiro, só da casa (sem sincronizar com Google/Apple por enquanto).
  - Mostra lembretes, repetições (diária, semanal, mensal) abertas em cada dia, comandos da casa pela Alexa e vencimentos das contas, com a cor da situação (a vencer, atrasada, paga, previsão).
  - Navegação entre meses (`?m=AAAA-MM`), botão "Hoje" e o detalhe do dia escolhido (`?d=AAAA-MM-DD`).
  - Formulário "Marcar neste dia" já vem com a data escolhida.
  - No celular, cada dia mostra pontinhos coloridos e o detalhe aparece embaixo.

### Mudado
- Menu: "Lembretes" passa a se chamar "Agenda" (a rota continua `/lembretes`).
- A tela antiga de lembretes saiu do código.

## [0.14.0] — 2026-12-19

### Alterado
- **Tema lúdico do País das Maravilhas** ([decisão 0010](docs/decisoes/0010-tema-ludico.md)): céu da tarde ao fundo, cartas brancas, rosa de copas, ouro do relógio, verde do jardim; no escuro, o céu da noite.
- **O Coelho ilustrado**: personagem próprio, desenhado do zero, com colete, gravata e relógio de bolso, em três poses que acompanham a casa: correndo quando há conta atrasada, olhando o relógio quando algo vence logo, tomando chá quando está tudo em dia. Aparece no topo de Hoje, no login e quando não há nada urgente.
- Títulos em Emilys Candy e texto em Nunito; cantos arredondados, botões em pílula, naipes de baralho como enfeite.

## [0.13.0] — 2026-12-19

### Adicionado
- **Coelho, a central da casa.** Tema inspirado no Coelho Branco de *Alice no País das Maravilhas* (Lewis Carroll, 1865, e as ilustrações de John Tenniel, ambos em domínio público): o Coelho vive com pressa para a família não precisar viver ([decisão 0009](docs/decisoes/0009-tema-do-coelho-branco.md)).
  - Marca própria: relógio de bolso com orelhas no lugar da coroa, ponteiros a cinco para o meio-dia.
  - **Relógio do mês**: o mostrador é o mês, o ponteiro aponta para hoje, cada conta é uma pedra na borda no dia em que vence, e o anel verde mostra quanto do mês já foi pago.
  - Frase do Coelho no topo conforme a pressa ("Ai, ai! Uma conta já passou da hora.", "Tudo em dia. Dá tempo de um chá.").
  - Paleta de baralho e relógio: tinta ameixa, ouro do relógio, vermelho de copas para atraso, verde do jardim para o que foi pago; no escuro, a toca do coelho. Títulos em IM Fell English.
- **Cockpit responsivo**: barra lateral no computador, grade de instrumentos (relógio, mostradores, próximos 7 dias, agenda, últimos 6 meses, para onde vai o dinheiro, casa, listas e a conversa com o Coelho), uma coluna no celular.
- **Áudio no Telegram**: mensagens de voz são transcritas pelo Groq (Whisper) e tratadas como texto; a resposta mostra o que foi entendido.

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
