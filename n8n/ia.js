// Central da Casa — segunda camada de entendimento: Claude (API da Anthropic).
// Entra quando o interpretador determinístico não entende a frase. Devolve a MESMA ação
// estruturada que interpretar.js, para passar pela mesma porta (processar_comando).
// Funções puras: montarPedidoIA() gera o corpo da chamada; lerRespostaIA() valida o que voltou.

const MODELO_IA = "claude-haiku-5-5";

const FERRAMENTA = {
  name: "registrar_acao",
  description: "Registra o que o morador pediu como uma ação da Central da Casa. Use exatamente uma vez.",
  input_schema: {
    type: "object",
    properties: {
      tipo: {
        type: "string",
        enum: ["adicionar", "concluir", "ver_lista", "lembrete", "ver_lembretes", "cancelar_lembrete", "casa", "conta", "pagar_conta", "comprovante", "ver_contas", "entrada", "receber", "ver_financas", "analise", "modo_casa", "alarme", "visita", "responder"],
        description:
          "adicionar/concluir/ver_lista: listas de compras e tarefas. lembrete: agendar aviso. ver_lembretes: agenda. cancelar_lembrete. casa: ligar, desligar ou ajustar aparelhos da casa (ar, TV, luzes) pela Alexa. conta: anotar uma conta a pagar (boleto, fatura, mensalidade). pagar_conta: a pessoa avisa por texto que pagou. comprovante: arquivo de comprovante de pagamento (PIX, boleto pago, recibo). ver_contas: o que falta pagar. entrada: anotar dinheiro que entra na casa (aluguel recebido de inquilino, salário, freela), com descricao, valor, data e mensal. receber: a pessoa avisa que um dinheiro esperado entrou (recebi o aluguel), com busca. ver_financas: resumo de quanto entra, sai e sobra no mês. analise: pergunta sobre o dinheiro da casa que pede pensar com os números (onde economizar, o que pagar primeiro, quanto dá para guardar, se dá para gastar com algo, previsão dos próximos meses), com pergunta. modo_casa: a casa ficou vazia (saíram, viajaram, ativar vigia das câmeras) com ligar true, ou voltaram para casa com ligar false. alarme: ligar ou desligar o alarme da noite (vigia das câmeras de fora com a família em casa), com ligar. visita: alguém de fora vai vir em casa num horário (diarista, jardineiro, sogra, técnico), com nome, inicio, fim e semanal se repete toda semana. responder: qualquer outra coisa (pergunta, conversa, pedido que a Central não faz).",
      },
      lista: { type: "string", description: "Nome da lista, minúsculo e sem acento: mercado, farmacia, casa, ou outro que a pessoa disser." },
      itens: {
        type: "array",
        items: {
          type: "object",
          properties: { texto: { type: "string" }, quantidade: { type: "string", description: "Ex.: 2, 1 kg, 1 dz. Omitir se não houver." } },
          required: ["texto"],
        },
      },
      texto: { type: "string", description: "Em lembrete: o que lembrar, começando com verbo no infinitivo. Em responder: a resposta para o morador, curta e em português do Brasil." },
      quando: { type: "string", description: "Data e hora do lembrete (ou do comando da casa, quando a pessoa pede para depois) em ISO 8601 com fuso -03:00, sempre no futuro." },
      recorrencia: { type: "string", enum: ["diaria", "semanal", "mensal"] },
      para: { type: "string", description: "eu (quem mandou), todos (a casa) ou o primeiro nome de um morador." },
      busca: { type: "string", description: "Em receber: o nome da entrada (aluguel da casa da vila). Em cancelar_lembrete ou pagar_conta: palavra que identifica o lembrete ou a conta (luz, água, escola)." },
      descricao: { type: "string", description: "Em conta: nome curto da conta. Ex.: Conta de luz, Boleto da escola." },
      valor: { type: "number", description: "Em conta ou entrada: valor em reais, se a pessoa disse." },
      vencimento: { type: "string", description: "Em conta: data de vencimento AAAA-MM-DD, no futuro ou hoje." },
      recorrente: { type: "boolean", description: "Em conta: true se vence todo mês." },
      data: { type: "string", description: "Em comprovante: data do pagamento AAAA-MM-DD. Em entrada: a próxima data em que o dinheiro entra, AAAA-MM-DD (hoje ou no futuro)." },
      codigo: { type: "string", description: "Em conta: linha digitável do boleto (só os números) ou o Pix copia e cola, exatamente como aparecem no documento." },
      pergunta: { type: "string", description: "Em analise: a pergunta da pessoa, reescrita de forma clara e completa." },
      categoria: { type: "string", enum: ["aluguel", "salario", "extra", "outros"], description: "Em entrada." },
      mensal: { type: "boolean", description: "Em entrada: true se entra todo mês." },
      nome: { type: "string", description: "Em visita: quem vem, curto e minúsculo (a diarista, o jardineiro, a sogra)." },
      inicio: { type: "string", description: "Em visita: começo em ISO 8601 com fuso -03:00. Sem hora dita, 08:00." },
      fim: { type: "string", description: "Em visita: fim em ISO 8601 com fuso -03:00. Sem hora dita, 4 horas depois do início." },
      semanal: { type: "boolean", description: "Em visita: true se vem toda semana no mesmo dia." },
      ligar: { type: "boolean", description: "Em modo_casa: true ao sair de casa, false ao voltar. Em alarme: true liga, false desliga." },
      comando: { type: "string", description: "Em casa: o pedido curto para a Alexa, no imperativo e sem a hora. Ex.: liga o ar da sala, desliga a tv. Se a pessoa pedir para depois, preencha quando (e recorrencia, se repetir)." },
    },
    required: ["tipo"],
  },
};

function agoraEmBrasilia(agora) {
  const f = new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Sao_Paulo",
    weekday: "long",
    day: "2-digit",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
  return f.format(agora);
}

/** Corpo da chamada POST https://api.anthropic.com/v1/messages */
function montarPedidoIA(texto, agora = new Date(), contexto = {}) {
  const moradores = (contexto.moradores || []).join(", ") || "os moradores";
  const listas = (contexto.listas || ["Mercado", "Farmácia", "Casa"]).join(", ");
  return {
    model: MODELO_IA,
    max_tokens: 600,
    system: [
      "Você é a Central da Casa, assistente de uma família brasileira por mensagem.",
      `Agora é ${agoraEmBrasilia(agora)} (horário de Brasília, UTC-03:00).`,
      `Moradores: ${moradores}. Listas existentes: ${listas}.`,
      "Transforme a mensagem numa ação chamando a ferramenta registrar_acao exatamente uma vez.",
      "Datas relativas (amanhã, sexta, dia 10) são sempre a partir de agora. \"Semana que vem\" sem dia da semana é a próxima segunda-feira. Sem hora informada, use 09:00.",
      "Se a pessoa só conversar, perguntar algo ou pedir algo fora de listas e lembretes, use tipo responder com uma resposta curta, gentil e útil.",
      "Nunca invente pagamentos, transferências ou dados bancários: a Central só anota e lembra; quem paga é a pessoa. \"Paguei a luz\" é pagar_conta (a pessoa já pagou).",
    ].join("\n"),
    tools: [FERRAMENTA],
    tool_choice: { type: "tool", name: FERRAMENTA.name },
    messages: [{ role: "user", content: String(texto || "").slice(0, 2000) }],
  };
}

/** Linha digitável (47 ou 48 dígitos) ou Pix copia e cola (começa com 000201). O resto é descartado. */
function lerCodigo(bruto) {
  const t = String(bruto || "").trim();
  if (/^000201/.test(t) && t.length <= 512) return t;
  const digitos = t.replace(/\D/g, "");
  return digitos.length === 47 || digitos.length === 48 ? digitos : null;
}

/** Corpo da chamada para ler uma conta em PDF ou foto (base64). */
function montarPedidoArquivoIA(base64, mime, agora = new Date(), legenda = "") {
  const pedido = montarPedidoIA(legenda || "(arquivo enviado sem texto)", agora);
  const ehPdf = mime === "application/pdf";
  const tipoImagem = ["image/jpeg", "image/png", "image/webp", "image/gif"].includes(mime) ? mime : "image/jpeg";
  pedido.max_tokens = 800;
  pedido.system += "\nA pessoa mandou um arquivo. Se for uma conta, boleto ou fatura ainda a pagar, use tipo conta: descrição curta (Conta de luz, Conta de água, Mensalidade da escola…), valor total a pagar, vencimento e o código para pagar (linha digitável ou Pix). Se a conta for de consumo da casa (luz, água, internet, escola), marque recorrente. Se for um COMPROVANTE de pagamento já feito (Pix enviado, boleto pago, recibo, autenticação bancária), use tipo comprovante com o valor pago, a data do pagamento e em busca o tipo da conta (luz, água, escola…) se der para saber pelo favorecido. Nunca use conta para um comprovante. Se não for nenhum dos dois, use tipo responder e diga em uma frase o que é o arquivo.";
  pedido.messages = [
    {
      role: "user",
      content: [
        ehPdf
          ? { type: "document", source: { type: "base64", media_type: "application/pdf", data: base64 } }
          : { type: "image", source: { type: "base64", media_type: tipoImagem, data: base64 } },
        { type: "text", text: legenda ? "Mensagem junto do arquivo: " + String(legenda).slice(0, 500) : "Leia este arquivo." },
      ],
    },
  ];
  return pedido;
}

/** Valida a resposta da API e devolve uma ação no formato de interpretar.js. */
function lerRespostaIA(resposta, agora = new Date()) {
  const bloco = (resposta && resposta.content ? resposta.content : []).find((b) => b.type === "tool_use" && b.name === FERRAMENTA.name);
  if (!bloco || !bloco.input || !bloco.input.tipo) return { tipo: "desconhecido" };
  const e = bloco.input;
  const limpo = (s, max = 200) => String(s || "").replace(/\s+/g, " ").trim().slice(0, max);

  switch (e.tipo) {
    case "adicionar": {
      const itens = (Array.isArray(e.itens) ? e.itens : [])
        .map((i) => ({ texto: limpo(i && i.texto, 80), quantidade: i && i.quantidade ? limpo(i.quantidade, 20) : null }))
        .filter((i) => i.texto)
        .slice(0, 30);
      return itens.length ? { tipo: "adicionar", lista: e.lista ? limpo(e.lista, 40).toLowerCase() : null, itens } : { tipo: "desconhecido" };
    }
    case "concluir": {
      const itens = (Array.isArray(e.itens) ? e.itens : []).map((i) => limpo(i && i.texto, 80)).filter(Boolean).slice(0, 30);
      return itens.length ? { tipo: "concluir", itens } : { tipo: "desconhecido" };
    }
    case "ver_lista":
      return { tipo: "ver_lista", lista: e.lista ? limpo(e.lista, 40).toLowerCase() : null };
    case "ver_lembretes":
      return { tipo: "ver_lembretes" };
    case "cancelar_lembrete":
      return { tipo: "cancelar_lembrete", busca: e.busca ? limpo(e.busca, 60) : null };
    case "lembrete": {
      const texto = limpo(e.texto, 200).replace(/[.!]+$/, "");
      const quando = new Date(e.quando || "");
      if (!texto) return { tipo: "lembrete_incompleto", motivo: "sem_texto" };
      if (isNaN(quando.getTime())) return { tipo: "lembrete_incompleto", motivo: "sem_data", texto };
      if (quando.getTime() <= agora.getTime()) return { tipo: "lembrete_incompleto", motivo: "passado", texto };
      const recorrencia = ["diaria", "semanal", "mensal"].includes(e.recorrencia) ? e.recorrencia : null;
      const para = limpo(e.para || "eu", 30).toLowerCase() || "eu";
      return { tipo: "lembrete", texto: texto.charAt(0).toUpperCase() + texto.slice(1), quando: quando.toISOString(), recorrencia, para };
    }
    case "casa": {
      const comando = limpo(e.comando, 120).toLowerCase();
      if (!comando) return { tipo: "desconhecido" };
      if (!e.quando) return { tipo: "casa", comando };
      const quando = new Date(e.quando);
      if (isNaN(quando.getTime())) return { tipo: "casa", comando };
      if (quando.getTime() <= agora.getTime()) return { tipo: "lembrete_incompleto", motivo: "passado", texto: comando };
      const recorrencia = ["diaria", "semanal", "mensal"].includes(e.recorrencia) ? e.recorrencia : null;
      return { tipo: "casa", comando, quando: quando.toISOString(), recorrencia };
    }
    case "conta": {
      const descricao = limpo(e.descricao, 80);
      const venc = /^\d{4}-\d{2}-\d{2}$/.test(String(e.vencimento || "")) ? String(e.vencimento) : null;
      if (!descricao || !venc || isNaN(new Date(venc + "T12:00:00Z").getTime())) return { tipo: "desconhecido" };
      const valor = typeof e.valor === "number" && e.valor > 0 && e.valor < 1_000_000 ? Math.round(e.valor * 100) / 100 : null;
      const conta = { tipo: "conta", descricao: descricao.charAt(0).toUpperCase() + descricao.slice(1), valor, vencimento: venc, recorrente: e.recorrente === true };
      const codigo = lerCodigo(e.codigo);
      return codigo ? { ...conta, codigo } : conta;
    }
    case "pagar_conta":
      return { tipo: "pagar_conta", busca: e.busca ? limpo(e.busca, 60) : null };
    case "comprovante": {
      const valor = typeof e.valor === "number" && e.valor > 0 && e.valor < 1_000_000 ? Math.round(e.valor * 100) / 100 : null;
      const data = /^\d{4}-\d{2}-\d{2}$/.test(String(e.data || "")) ? String(e.data) : null;
      if (!valor) return { tipo: "responder", texto: "Recebi o comprovante, mas não consegui ler o valor 😕 Me diga qual conta foi paga: *paguei a luz*." };
      return { tipo: "comprovante", valor, data, busca: e.busca ? limpo(e.busca, 60) : null };
    }
    case "ver_contas":
      return { tipo: "ver_contas" };
    case "ver_financas":
      return { tipo: "ver_financas" };
    case "modo_casa":
      return { tipo: "modo_casa", ligar: e.ligar !== false };
    case "alarme":
      return { tipo: "alarme", ligar: e.ligar !== false };
    case "visita": {
      const nome = limpo(e.nome, 60);
      const ini = new Date(e.inicio || ""), fim = new Date(e.fim || "");
      if (!nome || isNaN(ini.getTime()) || isNaN(fim.getTime()) || fim <= ini)
        return { tipo: "responder", texto: "Me diga quem vem, o dia e o horário. Ex.: *a diarista vem quinta das 8 às 12*." };
      return { tipo: "visita", nome, inicio: ini.toISOString(), fim: fim.toISOString(), semanal: e.semanal === true };
    }
    case "receber":
      return { tipo: "receber", busca: e.busca ? limpo(e.busca, 80) : "" };
    case "analise": {
      const pergunta = limpo(e.pergunta, 500);
      return pergunta.length >= 3 ? { tipo: "analise", pergunta } : { tipo: "desconhecido" };
    }
    case "entrada": {
      const descricao = limpo(e.descricao, 120);
      const data = /^\d{4}-\d{2}-\d{2}$/.test(String(e.data || "")) ? String(e.data) : null;
      const valor = typeof e.valor === "number" && e.valor > 0 && e.valor < 1_000_000 ? Math.round(e.valor * 100) / 100 : null;
      if (!descricao || !data || !valor) return { tipo: "responder", texto: "Para anotar uma entrada preciso do nome, do valor e do dia. Ex.: *aluguel da sala 1850 todo dia 10*." };
      const categoria = ["aluguel", "salario", "extra", "outros"].includes(e.categoria) ? e.categoria : "outros";
      return { tipo: "entrada", descricao: descricao.charAt(0).toUpperCase() + descricao.slice(1), valor, data, categoria, mensal: e.mensal === true };
    }
    case "responder": {
      const texto = limpo(e.texto, 1000);
      return texto ? { tipo: "responder", texto } : { tipo: "desconhecido" };
    }
    default:
      return { tipo: "desconhecido" };
  }
}

if (typeof module !== "undefined") module.exports = { montarPedidoIA, montarPedidoArquivoIA, lerRespostaIA, lerCodigo, FERRAMENTA, MODELO_IA };
