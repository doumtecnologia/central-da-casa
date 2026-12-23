// Gera os fluxos do n8n (JSON para importar) a partir de n8n/interpretar.js.
// Uso: node n8n/montar.js            → versão do repositório, com marcadores __ASSIM__
//      SEGREDO=... node n8n/montar.js → preenche com os valores do ambiente (não commitar)
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const v = (nome) => process.env[nome] || `__${nome}__`;
const SUPABASE_URL = v("SUPABASE_URL");
const PHONE_ID = v("PHONE_ID");
const CAMINHO = v("CAMINHO_WEBHOOK"); // parte secreta da URL do webhook
const VERIFY = v("VERIFY_TOKEN");
const HA_URL = v("HA_URL"); // ex.: http://192.168.100.6
const ALEXA = v("ALEXA_NOTIFY"); // ex.: notify.sala_de_estar_echo_dot_anunciar
const ALEXA_APARELHO = v("ALEXA_DEVICE_ID"); // device_id do Echo no Home Assistant (para comandos de casa conectada)
const SAIDA = process.env.SAIDA || __dirname;

const interpretador = fs.readFileSync(path.join(__dirname, "interpretar.js"), "utf8");
const camadaIA = fs.readFileSync(path.join(__dirname, "ia.js"), "utf8");
const camadaFinanceira = fs.readFileSync(path.join(__dirname, "financeiro.js"), "utf8");
const camadaVigia = fs.readFileSync(path.join(__dirname, "vigia.js"), "utf8");
const id = () => crypto.randomUUID();

const credSupabase = { httpHeaderAuth: { id: "", name: "Supabase casa" } };
const credWhatsApp = { httpHeaderAuth: { id: "", name: "WhatsApp token" } };
const credHA = { httpHeaderAuth: { id: "", name: "HA token" } };
const credTelegram = { telegramApi: { id: "", name: "Telegram casa" } };
const credAnthropic = { httpHeaderAuth: { id: "", name: "Anthropic casa" } };
const credGroq = { httpHeaderAuth: { id: "", name: "Groq casa" } }; // Authorization: Bearer <chave do Groq>

/** Casa conectada: se o banco devolveu `alexa`, o Echo executa o comando como se tivesse ouvido. */
function ramoAlexa(x, y) {
  return {
    nodes: [
      naoVazio("alexa", "Comando para a Alexa?", [x, y]),
      {
        id: id(), name: "Executar na Alexa", type: "n8n-nodes-base.httpRequest", typeVersion: 4.2, position: [x + 220, y - 20],
        credentials: credHA, onError: "continueRegularOutput",
        parameters: {
          method: "POST",
          url: `${HA_URL}/api/services/alexa_devices/send_text_command`,
          authentication: "genericCredentialType",
          genericAuthType: "httpHeaderAuth",
          sendBody: true,
          specifyBody: "json",
          jsonBody: `={{ JSON.stringify({ device_id: "${ALEXA_APARELHO}", text_command: $json.alexa }) }}`,
          options: {},
        },
      },
    ],
    connections: { "Comando para a Alexa?": { main: [[{ node: "Executar na Alexa", type: "main", index: 0 }], []] } },
  };
}

/** Modo casa vazia: o banco responde com ha_servico (turn_on/turn_off) e o n8n liga ou desliga a chave no Home Assistant. */
function ramoModo(x, y) {
  return {
    nodes: [
      naoVazio("ha_servico", "Mudar modo da casa?", [x, y]),
      {
        id: id(), name: "Chave casa vazia", type: "n8n-nodes-base.httpRequest", typeVersion: 4.2, position: [x + 220, y - 20],
        credentials: credHA, onError: "continueRegularOutput",
        parameters: {
          method: "POST",
          url: `=${HA_URL}/api/services/input_boolean/{{ $json.ha_servico }}`,
          authentication: "genericCredentialType",
          genericAuthType: "httpHeaderAuth",
          sendBody: true,
          specifyBody: "json",
          jsonBody: '={{ JSON.stringify({ entity_id: $json.ha_entidade || "input_boolean.casa_vazia" }) }}',
          options: {},
        },
      },
    ],
    connections: { "Mudar modo da casa?": { main: [[{ node: "Chave casa vazia", type: "main", index: 0 }], []] } },
  };
}

/** Ramo do Claude: só para o que o interpretador não entendeu. Volta para `destino`. */
function ramoIA(x, y, destino) {
  const nodes = [
    {
      id: id(), name: "Precisa de IA?", type: "n8n-nodes-base.if", typeVersion: 2.2, position: [x, y],
      parameters: {
        conditions: {
          options: { caseSensitive: true, leftValue: "", typeValidation: "loose", version: 2 },
          conditions: [{ id: id(), leftValue: "={{ $json.acao.tipo }}", rightValue: "desconhecido", operator: { type: "string", operation: "equals" } }],
          combinator: "and",
        },
        options: {},
      },
    },
    {
      id: id(), name: "Montar pedido IA", type: "n8n-nodes-base.code", typeVersion: 2, position: [x + 220, y + 160],
      parameters: { mode: "runOnceForEachItem", jsCode: `${camadaIA}\nreturn { json: { ...$json, pedido_ia: montarPedidoIA($json.texto, new Date()) } };` },
    },
    {
      id: id(), name: "Claude", type: "n8n-nodes-base.httpRequest", typeVersion: 4.2, position: [x + 440, y + 160],
      credentials: credAnthropic, onError: "continueRegularOutput",
      parameters: {
        method: "POST",
        url: "https://api.anthropic.com/v1/messages",
        authentication: "genericCredentialType",
        genericAuthType: "httpHeaderAuth",
        sendHeaders: true,
        headerParameters: { parameters: [{ name: "anthropic-version", value: "2023-06-01" }] },
        sendBody: true,
        specifyBody: "json",
        jsonBody: "={{ JSON.stringify($json.pedido_ia) }}",
        options: { timeout: 20000 },
      },
    },
    {
      id: id(), name: "Ler resposta do Claude", type: "n8n-nodes-base.code", typeVersion: 2, position: [x + 660, y + 160],
      parameters: {
        mode: "runOnceForEachItem",
        jsCode: `${camadaIA}\nconst antes = $('Montar pedido IA').item.json;\nconst { pedido_ia, ...resto } = antes;\nreturn { json: { ...resto, acao: lerRespostaIA($json, new Date()), via_ia: true } };`,
      },
    },
  ];
  const connections = {
    "Precisa de IA?": { main: [[{ node: "Montar pedido IA", type: "main", index: 0 }], [{ node: destino, type: "main", index: 0 }]] },
    "Montar pedido IA": { main: [[{ node: "Claude", type: "main", index: 0 }]] },
    Claude: { main: [[{ node: "Ler resposta do Claude", type: "main", index: 0 }]] },
    "Ler resposta do Claude": { main: [[{ node: destino, type: "main", index: 0 }]] },
  };
  return { nodes, connections };
}

/** Converte o *negrito* do WhatsApp para HTML do Telegram, escapando o resto. */
const PARA_HTML = `const html = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\\*([^*\\n]+)\\*/g, "<b>$1</b>");`;

const enviarTelegram = (name, pos, chat, texto, extra = {}, teclado = false) => ({
  id: id(),
  name,
  type: "n8n-nodes-base.telegram",
  typeVersion: 1.2,
  position: pos,
  credentials: credTelegram,
  parameters: {
    chatId: chat,
    text: texto,
    ...(teclado
      ? {
          replyMarkup: "replyKeyboard",
          replyKeyboard: { rows: [{ row: { buttons: [{ text: "📱 Compartilhar meu número", additionalFields: { request_contact: true } }] } }] },
          replyKeyboardOptions: { resize_keyboard: true, one_time_keyboard: true },
        }
      : {}),
    additionalFields: { appendAttribution: false, parse_mode: "HTML" },
  },
  ...extra,
});

const rpc = (nome, corpo, pos, extra = {}) => ({
  id: id(),
  name: extra.name,
  type: "n8n-nodes-base.httpRequest",
  typeVersion: 4.2,
  position: pos,
  credentials: credSupabase,
  parameters: {
    method: "POST",
    url: `${SUPABASE_URL}/rest/v1/rpc/${nome}`,
    authentication: "genericCredentialType",
    genericAuthType: "httpHeaderAuth",
    sendBody: true,
    specifyBody: "json",
    jsonBody: corpo,
    options: {},
  },
});

const enviarWhatsApp = (para, texto, pos, name, extra = {}) => ({
  id: id(),
  name,
  type: "n8n-nodes-base.httpRequest",
  typeVersion: 4.2,
  position: pos,
  credentials: credWhatsApp,
  parameters: {
    method: "POST",
    url: `https://graph.facebook.com/v25.0/${PHONE_ID}/messages`,
    authentication: "genericCredentialType",
    genericAuthType: "httpHeaderAuth",
    sendBody: true,
    specifyBody: "json",
    jsonBody: `={{ JSON.stringify({ messaging_product: "whatsapp", to: ${para}, type: "text", text: { body: ${texto} } }) }}`,
    options: {},
  },
  ...extra,
});

const naoVazio = (campo, name, pos) => ({
  id: id(),
  name,
  type: "n8n-nodes-base.if",
  typeVersion: 2.2,
  position: pos,
  parameters: {
    conditions: {
      options: { caseSensitive: true, leftValue: "", typeValidation: "loose", version: 2 },
      conditions: [{ id: id(), leftValue: `={{ $json.${campo} }}`, rightValue: "", operator: { type: "string", operation: "notEmpty", singleValue: true } }],
      combinator: "and",
    },
    options: {},
  },
});

/* ── Fluxo 1: entrada ── */
const codigoEntrada = `${interpretador}
// ── n8n: extrai as mensagens do webhook da Meta e interpreta cada uma ──
const saida = [];
for (const item of $input.all()) {
  const corpo = item.json.body || item.json;
  for (const entrada of corpo.entry || []) {
    for (const mudanca of entrada.changes || []) {
      for (const msg of (mudanca.value || {}).messages || []) {
        const texto = msg.type === "text" ? msg.text.body : "";
        const acao = msg.type === "text" ? interpretar(texto, new Date()) : { tipo: "nao_texto" };
        saida.push({ json: { de: msg.from, wa_id: msg.id, texto, acao } });
      }
    }
  }
}
return saida; // status de entrega (lido, entregue) não geram itens e o fluxo para aqui
`;

const iaWhats = ramoIA(330, 220, "Gravar no Supabase");
const alexaWhats = ramoAlexa(1500, 440);
const entrada = {
  name: "Casa - WhatsApp entrada",
  nodes: [
    {
      id: id(), name: "Verificação da Meta (GET)", type: "n8n-nodes-base.webhook", typeVersion: 2, position: [0, 0], webhookId: id(),
      parameters: { httpMethod: "GET", path: CAMINHO, responseMode: "responseNode", options: {} },
    },
    {
      id: id(), name: "Conferir token", type: "n8n-nodes-base.code", typeVersion: 2, position: [220, 0],
      parameters: {
        jsCode: `const q = $input.first().json.query || {};
const ok = q["hub.mode"] === "subscribe" && q["hub.verify_token"] === "${VERIFY}";
return [{ json: { resposta: ok ? String(q["hub.challenge"]) : "token inválido" } }];`,
      },
    },
    {
      id: id(), name: "Devolver desafio", type: "n8n-nodes-base.respondToWebhook", typeVersion: 1.1, position: [440, 0],
      parameters: { respondWith: "text", responseBody: "={{ $json.resposta }}", options: {} },
    },
    {
      id: id(), name: "Mensagem recebida (POST)", type: "n8n-nodes-base.webhook", typeVersion: 2, position: [0, 220], webhookId: id(),
      parameters: { httpMethod: "POST", path: CAMINHO, options: {} },
    },
    { id: id(), name: "Interpretar", type: "n8n-nodes-base.code", typeVersion: 2, position: [220, 220], parameters: { jsCode: codigoEntrada } },
    rpc(
      "processar_comando",
      "={{ JSON.stringify({ p_whatsapp: $json.de, p_wa_id: $json.wa_id, p_texto: $json.texto, p_acao: $json.acao }) }}",
      [1280, 220],
      { name: "Gravar no Supabase" },
    ),
    naoVazio("resposta", "Tem resposta?", [1500, 220]),
    enviarWhatsApp("$json.para", "$json.resposta", [1720, 200], "Responder no WhatsApp"),
    ...iaWhats.nodes,
    ...alexaWhats.nodes,
  ],
  connections: {
    "Verificação da Meta (GET)": { main: [[{ node: "Conferir token", type: "main", index: 0 }]] },
    "Conferir token": { main: [[{ node: "Devolver desafio", type: "main", index: 0 }]] },
    "Mensagem recebida (POST)": { main: [[{ node: "Interpretar", type: "main", index: 0 }]] },
    Interpretar: { main: [[{ node: "Precisa de IA?", type: "main", index: 0 }]] },
    "Gravar no Supabase": { main: [[{ node: "Tem resposta?", type: "main", index: 0 }, { node: "Comando para a Alexa?", type: "main", index: 0 }]] },
    "Tem resposta?": { main: [[{ node: "Responder no WhatsApp", type: "main", index: 0 }], []] },
    ...iaWhats.connections,
    ...alexaWhats.connections,
  },
  settings: { executionOrder: "v1", timezone: "America/Sao_Paulo" },
};

/* ── Fluxo 2: disparo de lembretes ── */
const disparo = {
  name: "Casa - lembretes (disparo)",
  nodes: [
    {
      id: id(), name: "A cada minuto", type: "n8n-nodes-base.scheduleTrigger", typeVersion: 1.2, position: [0, 0],
      parameters: { rule: { interval: [{ field: "minutes", minutesInterval: 1 }] } },
    },
    rpc("lembretes_para_enviar", "{}", [220, 0], { name: "Lembretes vencidos" }),
    naoVazio("lembrete_id", "Tem lembrete?", [440, 0]),
    naoVazio("telegram_id", "Tem Telegram?", [660, -20]),
    enviarTelegram("Lembrete no Telegram", [880, -100], "={{ $json.telegram_id }}", "={{ $json.comando_alexa ? '🏠 Pedi para a Alexa: <b>' + $json.comando_alexa.replace(/&/g,'&amp;').replace(/</g,'&lt;') + '</b>' : '⏰ <b>Lembrete</b>\\n' + $json.texto.replace(/&/g,'&amp;').replace(/</g,'&lt;') }}", { onError: "continueRegularOutput" }),
    enviarWhatsApp("$json.whatsapp", '$json.comando_alexa ? "🏠 Pedi para a Alexa: *" + $json.comando_alexa + "*" : "⏰ *Lembrete*\\n" + $json.texto', [880, 60], "Enviar lembrete", { onError: "continueRegularOutput" }),
    {
      id: id(), name: "Comandos da casa", type: "n8n-nodes-base.code", typeVersion: 2, position: [660, 360],
      parameters: {
        jsCode: `// Lembretes com comando_alexa: executa uma vez por lembrete (mesmo que tenha vários destinatários).
const vistos = new Set();
return $input.all()
  .filter((i) => i.json.comando_alexa && !vistos.has(i.json.lembrete_id) && vistos.add(i.json.lembrete_id))
  .map((i) => ({ json: { alexa: i.json.comando_alexa } }));`,
      },
    },
    {
      id: id(), name: "Executar comando agendado", type: "n8n-nodes-base.httpRequest", typeVersion: 4.2, position: [880, 360],
      credentials: credHA, onError: "continueRegularOutput",
      parameters: {
        method: "POST",
        url: `${HA_URL}/api/services/alexa_devices/send_text_command`,
        authentication: "genericCredentialType",
        genericAuthType: "httpHeaderAuth",
        sendBody: true,
        specifyBody: "json",
        jsonBody: `={{ JSON.stringify({ device_id: "${ALEXA_APARELHO}", text_command: $json.alexa }) }}`,
        options: {},
      },
    },
    rpc(
      "finalizar_lembrete",
      "={{ JSON.stringify({ p_id: $('Tem lembrete?').item.json.lembrete_id, p_ok: !$json.error }) }}",
      [1100, -20],
      { name: "Marcar como enviado" },
    ),
    {
      id: id(), name: "Avisar na Alexa?", type: "n8n-nodes-base.code", typeVersion: 2, position: [660, 180],
      parameters: {
        jsCode: `// Só lembretes da casa toda ("lembra a gente"), um aviso por lembrete, e nunca entre 22h e 7h.
const hora = Number(new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", hour12: false }).format(new Date()));
if (hora < 7 || hora >= 22) return [];
const vistos = new Set();
return $input.all()
  .filter((i) => i.json.para_todos && !vistos.has(i.json.lembrete_id) && vistos.add(i.json.lembrete_id))
  .map((i) => ({ json: { mensagem: "Lembrete da casa: " + i.json.texto } }));`,
      },
    },
    {
      id: id(), name: "Falar na Alexa", type: "n8n-nodes-base.httpRequest", typeVersion: 4.2, position: [880, 180],
      credentials: credHA, onError: "continueRegularOutput",
      parameters: {
        method: "POST",
        url: `${HA_URL}/api/services/notify/send_message`,
        authentication: "genericCredentialType",
        genericAuthType: "httpHeaderAuth",
        sendBody: true,
        specifyBody: "json",
        jsonBody: `={{ JSON.stringify({ entity_id: "${ALEXA}", message: $json.mensagem }) }}`,
        options: {},
      },
    },
  ],
  connections: {
    "A cada minuto": { main: [[{ node: "Lembretes vencidos", type: "main", index: 0 }]] },
    "Lembretes vencidos": { main: [[{ node: "Tem lembrete?", type: "main", index: 0 }]] },
    "Tem lembrete?": {
      main: [
        [
          { node: "Tem Telegram?", type: "main", index: 0 },
          { node: "Avisar na Alexa?", type: "main", index: 0 },
          { node: "Comandos da casa", type: "main", index: 0 },
        ],
        [],
      ],
    },
    "Tem Telegram?": {
      main: [[{ node: "Lembrete no Telegram", type: "main", index: 0 }], [{ node: "Enviar lembrete", type: "main", index: 0 }]],
    },
    "Lembrete no Telegram": { main: [[{ node: "Marcar como enviado", type: "main", index: 0 }]] },
    "Enviar lembrete": { main: [[{ node: "Marcar como enviado", type: "main", index: 0 }]] },
    "Avisar na Alexa?": { main: [[{ node: "Falar na Alexa", type: "main", index: 0 }]] },
    "Comandos da casa": { main: [[{ node: "Executar comando agendado", type: "main", index: 0 }]] },
  },
  settings: { executionOrder: "v1", timezone: "America/Sao_Paulo" },
};

/* ── Fluxo 4: resumo da manhã (7h, um por morador) ── */
const resumo = {
  name: "Casa - resumo da manhã",
  nodes: [
    {
      id: id(), name: "Todo dia às 7h", type: "n8n-nodes-base.scheduleTrigger", typeVersion: 1.2, position: [0, 0],
      parameters: { rule: { interval: [{ field: "cronExpression", expression: "0 7 * * *" }] } },
    },
    rpc("resumo_manha", "{}", [220, 0], { name: "Montar resumos" }),
    naoVazio("telegram_id", "Tem Telegram?", [440, 0]),
    enviarTelegram("Resumo no Telegram", [660, -80], "={{ $json.telegram_id }}", "={{ $json.texto.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/\\*([^*\\n]+)\\*/g,'<b>$1</b>') }}", { onError: "continueRegularOutput" }),
    enviarWhatsApp("$json.whatsapp", "$json.texto", [660, 80], "Resumo no WhatsApp", { onError: "continueRegularOutput" }),
  ],
  connections: {
    "Todo dia às 7h": { main: [[{ node: "Montar resumos", type: "main", index: 0 }]] },
    "Montar resumos": { main: [[{ node: "Tem Telegram?", type: "main", index: 0 }]] },
    "Tem Telegram?": { main: [[{ node: "Resumo no Telegram", type: "main", index: 0 }], [{ node: "Resumo no WhatsApp", type: "main", index: 0 }]] },
  },
  settings: { executionOrder: "v1", timezone: "America/Sao_Paulo" },
};

/* ── Fluxo 5: comandos do painel (botões da tela Casa) ── */
const comandosPainel = {
  name: "Casa - comandos do painel",
  nodes: [
    {
      id: id(), name: "A cada 2 segundos", type: "n8n-nodes-base.scheduleTrigger", typeVersion: 1.2, position: [0, 0],
      parameters: { rule: { interval: [{ field: "seconds", secondsInterval: 2 }] } },
    },
    rpc("pegar_comandos_casa", "{}", [220, 0], { name: "Comandos pendentes" }),
    naoVazio("comando", "Tem comando?", [440, 0]),
    {
      id: id(), name: "Executar na Alexa", type: "n8n-nodes-base.httpRequest", typeVersion: 4.2, position: [660, -20],
      credentials: credHA, onError: "continueRegularOutput",
      parameters: {
        method: "POST",
        url: `${HA_URL}/api/services/alexa_devices/send_text_command`,
        authentication: "genericCredentialType",
        genericAuthType: "httpHeaderAuth",
        sendBody: true,
        specifyBody: "json",
        jsonBody: `={{ JSON.stringify({ device_id: "${ALEXA_APARELHO}", text_command: $json.comando }) }}`,
        options: {},
      },
    },
  ],
  connections: {
    "A cada 3 segundos": { main: [[{ node: "Comandos pendentes", type: "main", index: 0 }]] },
    "Comandos pendentes": { main: [[{ node: "Tem comando?", type: "main", index: 0 }]] },
    "Tem comando?": { main: [[{ node: "Executar na Alexa", type: "main", index: 0 }], []] },
  },
  settings: { executionOrder: "v1", timezone: "America/Sao_Paulo", saveDataSuccessExecution: "none" },
};


/* ── Fluxo 6: análise financeira (o painel pergunta, o Claude responde) ── */
const analiseFinanceira = {
  name: "Casa - análise financeira",
  nodes: [
    {
      id: id(), name: "A cada 4 segundos", type: "n8n-nodes-base.scheduleTrigger", typeVersion: 1.2, position: [0, 0],
      parameters: { rule: { interval: [{ field: "seconds", secondsInterval: 4 }] } },
    },
    rpc("pegar_analises", "{}", [220, 0], { name: "Perguntas pendentes" }),
    naoVazio("id", "Tem pergunta?", [440, 0]),
    {
      id: id(), name: "Montar pedido", type: "n8n-nodes-base.code", typeVersion: 2, position: [660, -20],
      parameters: { mode: "runOnceForEachItem", jsCode: `${camadaFinanceira}\nreturn { json: { id: $json.id, telegram_id: $json.telegram_id || '', pedido: montarPedidoFinanceiro($json.pergunta, $json.contexto) } };` },
    },
    {
      id: id(), name: "Claude analisa", type: "n8n-nodes-base.httpRequest", typeVersion: 4.2, position: [880, -20],
      credentials: credAnthropic, onError: "continueRegularOutput",
      parameters: {
        method: "POST",
        url: "https://api.anthropic.com/v1/messages",
        authentication: "genericCredentialType",
        genericAuthType: "httpHeaderAuth",
        sendHeaders: true,
        headerParameters: { parameters: [{ name: "anthropic-version", value: "2023-06-01" }] },
        sendBody: true,
        specifyBody: "json",
        jsonBody: "={{ JSON.stringify($json.pedido) }}",
        options: { timeout: 60000 },
      },
    },
    {
      id: id(), name: "Ler análise", type: "n8n-nodes-base.code", typeVersion: 2, position: [1100, -20],
      parameters: {
        mode: "runOnceForEachItem",
        jsCode: `${camadaFinanceira}\nconst r = lerRespostaFinanceiro($json);\nconst antes = $('Montar pedido').item.json;\nreturn { json: { id: antes.id, telegram_id: antes.telegram_id, texto_tg: paraTelegram(r.resposta), ...r } };`,
      },
    },
    rpc("responder_analise", "={{ JSON.stringify({ p_id: $json.id, p_resposta: $json.resposta, p_ok: $json.ok }) }}", [1320, -100], { name: "Gravar resposta" }),
    naoVazio("telegram_id", "Perguntou no Telegram?", [1320, 80]),
    enviarTelegram("Responder no Telegram", [1540, 60], "={{ $json.telegram_id }}", "={{ $json.texto_tg }}", { onError: "continueRegularOutput" }),
  ],
  connections: {
    "A cada 4 segundos": { main: [[{ node: "Perguntas pendentes", type: "main", index: 0 }]] },
    "Perguntas pendentes": { main: [[{ node: "Tem pergunta?", type: "main", index: 0 }]] },
    "Tem pergunta?": { main: [[{ node: "Montar pedido", type: "main", index: 0 }], []] },
    "Montar pedido": { main: [[{ node: "Claude analisa", type: "main", index: 0 }]] },
    "Claude analisa": { main: [[{ node: "Ler análise", type: "main", index: 0 }]] },
    "Ler análise": { main: [[{ node: "Gravar resposta", type: "main", index: 0 }, { node: "Perguntou no Telegram?", type: "main", index: 0 }]] },
    "Perguntou no Telegram?": { main: [[{ node: "Responder no Telegram", type: "main", index: 0 }], []] },
  },
  settings: { executionOrder: "v1", timezone: "America/Sao_Paulo", saveDataSuccessExecution: "none" },
};


/* ── Fluxo 7: Coelho vigia (casa vazia e alarme da noite) ──
   Estados do HA → Detectar → (alerta no banco | modo espelhado | contexto: moradores e visita)
   → com câmera: foto → Claude olha → Compor | sem câmera: Compor
   → Telegram para cada morador (com foto) e, se for alarme com pessoa/veículo/incerto, sirene e insistência. */
const sirene = (name, pos, jsonBody, extra = {}) => ({
  id: id(), name, type: "n8n-nodes-base.httpRequest", typeVersion: 4.2, position: pos,
  credentials: credHA, onError: "continueRegularOutput",
  parameters: {
    method: "POST", url: `${HA_URL}/api/services/script/coelho_alarme`, authentication: "genericCredentialType", genericAuthType: "httpHeaderAuth",
    sendBody: true, specifyBody: "json", jsonBody, options: { timeout: 10000 },
  },
  ...extra,
});
const vigia = {
  name: "Casa - vigia (casa vazia)",
  nodes: [
    {
      id: id(), name: "A cada 2 segundos", type: "n8n-nodes-base.scheduleTrigger", typeVersion: 1.2, position: [0, 0],
      parameters: { rule: { interval: [{ field: "seconds", secondsInterval: 2 }] } },
    },
    {
      id: id(), name: "Estados do Home Assistant", type: "n8n-nodes-base.httpRequest", typeVersion: 4.2, position: [220, 0],
      credentials: credHA,
      parameters: { method: "GET", url: `${HA_URL}/api/states`, authentication: "genericCredentialType", genericAuthType: "httpHeaderAuth", options: { timeout: 10000 } },
    },
    {
      id: id(), name: "Detectar", type: "n8n-nodes-base.code", typeVersion: 2, position: [440, 0],
      parameters: {
        mode: "runOnceForAllItems",
        jsCode: `${camadaVigia}\nconst memoria = $getWorkflowStaticData('global');\nreturn detectar($input.all().map((i) => i.json), memoria, Date.now()).map((e) => ({ json: e }));`,
      },
    },
    rpc("registrar_alerta", "={{ JSON.stringify({ p_origem: $json.entity, p_texto: $json.texto }) }}", [660, 220], { name: "Guardar alerta" }),
    naoVazio("modos ? 'sim' : ''", "Mudou o modo?", [660, 380]),
    rpc("sincronizar_modos", "={{ JSON.stringify({ p_casa_vazia: $json.modos.casa_vazia, p_alarme: $json.modos.alarme }) }}", [880, 380], { name: "Espelhar no banco" }),
    { ...rpc("contexto_vigia", "{}", [660, 0], { name: "Contexto" }), executeOnce: true },
    {
      id: id(), name: "Eventos", type: "n8n-nodes-base.code", typeVersion: 2, position: [880, 0],
      parameters: { mode: "runOnceForAllItems", jsCode: "return $('Detectar').all().map((i) => ({ json: i.json }));" },
    },
    naoVazio("camera", "Tem câmera?", [1100, 0]),
    {
      id: id(), name: "Três fotos", type: "n8n-nodes-base.code", typeVersion: 2, position: [1320, -100],
      parameters: {
        mode: "runOnceForAllItems",
        jsCode: "return $input.all().flatMap((it, i) => [0, 1, 2].map((k) => ({ json: { ...it.json, _ev: i, _seq: k }, pairedItem: i })));",
      },
    },
    {
      id: id(), name: "Foto da câmera", type: "n8n-nodes-base.httpRequest", typeVersion: 4.2, position: [1540, -100],
      credentials: credHA, onError: "continueRegularOutput",
      parameters: {
        method: "GET", url: `=${HA_URL}/api/camera_proxy/{{ $json.camera }}`, authentication: "genericCredentialType", genericAuthType: "httpHeaderAuth",
        options: { timeout: 15000, batching: { batch: { batchSize: 1, batchInterval: 500 } }, response: { response: { responseFormat: "file" } } },
      },
    },
    {
      id: id(), name: "Pedir olhar", type: "n8n-nodes-base.code", typeVersion: 2, position: [1760, -100],
      parameters: {
        mode: "runOnceForAllItems",
        jsCode: `${camadaVigia}\nconst itens = $input.all();\nconst grupos = new Map();\nfor (let i = 0; i < itens.length; i++) {\n  const ev = $('Três fotos').itemMatching(i).json;\n  if (!grupos.has(ev._ev)) grupos.set(ev._ev, { ev, idx: i, imagens: [], binarios: {} });\n  const g = grupos.get(ev._ev);\n  try {\n    const buf = await this.helpers.getBinaryDataBuffer(i, 'data');\n    g.binarios['f' + g.imagens.length] = itens[i].binary.data;\n    g.imagens.push({ base64: buf.toString('base64'), mime: itens[i].binary.data.mimeType || 'image/jpeg' });\n  } catch (e) {}\n}\nreturn [...grupos.values()].map((g) => {\n  const { _ev, _seq, ...evento } = g.ev;\n  return { json: { evento, fotos: g.imagens.length, pedido: g.imagens.length ? montarPedidoVisao(evento.local, g.imagens) : null }, binary: g.binarios, pairedItem: g.idx };\n});`,
      },
    },
    {
      id: id(), name: "Claude olha a foto", type: "n8n-nodes-base.httpRequest", typeVersion: 4.2, position: [1980, -100],
      credentials: credAnthropic, onError: "continueRegularOutput",
      parameters: {
        method: "POST", url: "https://api.anthropic.com/v1/messages", authentication: "genericCredentialType", genericAuthType: "httpHeaderAuth",
        sendHeaders: true, headerParameters: { parameters: [{ name: "anthropic-version", value: "2023-06-01" }] },
        sendBody: true, specifyBody: "json", jsonBody: "={{ JSON.stringify($json.pedido || { model: 'x', max_tokens: 1, messages: [] }) }}",
        options: { timeout: 20000 },
      },
    },
    {
      id: id(), name: "Compor com foto", type: "n8n-nodes-base.code", typeVersion: 2, position: [1980, -100],
      parameters: {
        mode: "runOnceForAllItems",
        jsCode: `${camadaVigia}\nconst visita = ($('Contexto').first().json || {}).visita || null;\nreturn $input.all().map((it, i) => {\n  const antes = $('Pedir olhar').itemMatching(i);\n  const ev = antes.json.evento;\n  const visao = antes.json.pedido ? lerVisao(it.json) : null;\n  const c = compor(ev, visao, visita);\n  const b = antes.binary || {};\n  const ultima = 'f' + (Math.max(antes.json.fotos, 1) - 1);\n  const escolhida = (visao && visao.melhor ? b['f' + (visao.melhor - 1)] : b[ultima]) || b[ultima] || b.f0;\n  return { json: { ...ev, ...c, visao }, binary: escolhida ? { data: escolhida } : {}, pairedItem: i };\n});`,
      },
    },
    {
      id: id(), name: "Compor sem foto", type: "n8n-nodes-base.code", typeVersion: 2, position: [1320, 120],
      parameters: {
        mode: "runOnceForAllItems",
        jsCode: `${camadaVigia}\nconst visita = ($('Contexto').first().json || {}).visita || null;\nreturn $input.all().map((it) => ({ json: { ...it.json, ...compor(it.json, null, visita) } }));`,
      },
    },
    {
      id: id(), name: "Para cada morador", type: "n8n-nodes-base.code", typeVersion: 2, position: [2200, 0],
      parameters: {
        mode: "runOnceForAllItems",
        jsCode: "const gente = $('Contexto').all().map((i) => i.json).filter((m) => m.telegram_id);\n// Quem mudou o modo pelo Telegram já recebeu a resposta do Coelho.\nreturn $input.all().filter((it) => !it.json.silencioso).flatMap((it) => gente.filter((m) => !(it.json.modos && m.mudou_modo)).map((m) => ({ json: { ...it.json, chat_id: String(m.telegram_id), texto: '🐇 ' + it.json.texto }, binary: it.binary })));",
      },
    },
    {
      id: id(), name: "Tem foto?", type: "n8n-nodes-base.if", typeVersion: 2.2, position: [2420, 0],
      parameters: {
        conditions: {
          options: { caseSensitive: true, leftValue: "", typeValidation: "loose", version: 2 },
          conditions: [{ id: id(), leftValue: "={{ !!($binary && $binary.data) }}", rightValue: true, operator: { type: "boolean", operation: "true", singleValue: true } }],
          combinator: "and",
        },
        options: {},
      },
    },
    {
      id: id(), name: "Avisar com foto", type: "n8n-nodes-base.telegram", typeVersion: 1.2, position: [2640, -80],
      credentials: credTelegram, onError: "continueRegularOutput",
      parameters: {
        operation: "sendPhoto", chatId: "={{ $json.chat_id }}", binaryData: true, binaryPropertyName: "data",
        additionalFields: { caption: "={{ $json.texto }}", parse_mode: "HTML" },
      },
    },
    enviarTelegram("Avisar", [2640, 80], "={{ $json.chat_id }}", "={{ $json.texto }}", { onError: "continueRegularOutput" }),
    // Alarme: só toca se o Claude viu pessoa, veículo ou não teve certeza.
    {
      id: id(), name: "Tocar alarme?", type: "n8n-nodes-base.if", typeVersion: 2.2, position: [2200, 340],
      parameters: {
        conditions: {
          options: { caseSensitive: true, leftValue: "", typeValidation: "loose", version: 2 },
          conditions: [{ id: id(), leftValue: "={{ $json.alarme === true && $json.soar === true && $json.repetido !== true }}", rightValue: true, operator: { type: "boolean", operation: "true", singleValue: true } }],
          combinator: "and",
        },
        options: {},
      },
    },
    sirene("Sirene e Alexa", [2420, 300], "={{ JSON.stringify({ local: $json.local }) }}"),
    rpc("alarme_disparou", "={{ JSON.stringify({ p_local: $json.local }) }}", [2420, 460], { name: "Marcar disparo" }),
    { id: id(), name: "Esperar 2 minutos", type: "n8n-nodes-base.wait", typeVersion: 1.1, position: [2640, 460], webhookId: id(), parameters: { amount: 2, unit: "minutes" } },
    rpc("alarme_quem_ligar", "={{ JSON.stringify({ p_disparo: $json.disparo }) }}", [2860, 460], { name: "Ninguém respondeu?" }),
    naoVazio("telefone", "Tem para quem ligar?", [3080, 460]),
    sirene("Insistir (2ª vez)", [3300, 440], "={{ JSON.stringify({ local: $json.local, insistencia: true }) }}", { executeOnce: true }),
    { id: id(), name: "Esperar mais 2 minutos", type: "n8n-nodes-base.wait", typeVersion: 1.1, position: [3520, 440], webhookId: id(), parameters: { amount: 2, unit: "minutes" } },
    rpc("alarme_quem_ligar", "={{ JSON.stringify({ p_disparo: $('Marcar disparo').item.json.disparo }) }}", [3740, 440], { name: "Ainda sem resposta?" }),
    naoVazio("telefone", "Insistir de novo?", [3960, 440]),
    sirene("Insistir (3ª vez)", [4180, 420], "={{ JSON.stringify({ local: $json.local, insistencia: true }) }}", { executeOnce: true }),
  ],
  connections: {
    "A cada 2 segundos": { main: [[{ node: "Estados do Home Assistant", type: "main", index: 0 }]] },
    "Estados do Home Assistant": { main: [[{ node: "Detectar", type: "main", index: 0 }]] },
    Detectar: { main: [[{ node: "Contexto", type: "main", index: 0 }, { node: "Guardar alerta", type: "main", index: 0 }, { node: "Mudou o modo?", type: "main", index: 0 }]] },
    "Mudou o modo?": { main: [[{ node: "Espelhar no banco", type: "main", index: 0 }], []] },
    Contexto: { main: [[{ node: "Eventos", type: "main", index: 0 }]] },
    Eventos: { main: [[{ node: "Tem câmera?", type: "main", index: 0 }]] },
    "Tem câmera?": { main: [[{ node: "Três fotos", type: "main", index: 0 }], [{ node: "Compor sem foto", type: "main", index: 0 }]] },
    "Três fotos": { main: [[{ node: "Foto da câmera", type: "main", index: 0 }]] },
    "Foto da câmera": { main: [[{ node: "Pedir olhar", type: "main", index: 0 }]] },
    "Pedir olhar": { main: [[{ node: "Claude olha a foto", type: "main", index: 0 }]] },
    "Claude olha a foto": { main: [[{ node: "Compor com foto", type: "main", index: 0 }]] },
    "Compor com foto": { main: [[{ node: "Para cada morador", type: "main", index: 0 }, { node: "Tocar alarme?", type: "main", index: 0 }]] },
    "Compor sem foto": { main: [[{ node: "Para cada morador", type: "main", index: 0 }, { node: "Tocar alarme?", type: "main", index: 0 }]] },
    "Para cada morador": { main: [[{ node: "Tem foto?", type: "main", index: 0 }]] },
    "Tem foto?": { main: [[{ node: "Avisar com foto", type: "main", index: 0 }], [{ node: "Avisar", type: "main", index: 0 }]] },
    "Tocar alarme?": { main: [[{ node: "Sirene e Alexa", type: "main", index: 0 }, { node: "Marcar disparo", type: "main", index: 0 }], []] },
    "Marcar disparo": { main: [[{ node: "Esperar 2 minutos", type: "main", index: 0 }]] },
    "Esperar 2 minutos": { main: [[{ node: "Ninguém respondeu?", type: "main", index: 0 }]] },
    "Ninguém respondeu?": { main: [[{ node: "Tem para quem ligar?", type: "main", index: 0 }]] },
    "Tem para quem ligar?": { main: [[{ node: "Insistir (2ª vez)", type: "main", index: 0 }], []] },
    "Insistir (2ª vez)": { main: [[{ node: "Esperar mais 2 minutos", type: "main", index: 0 }]] },
    "Esperar mais 2 minutos": { main: [[{ node: "Ainda sem resposta?", type: "main", index: 0 }]] },
    "Ainda sem resposta?": { main: [[{ node: "Insistir de novo?", type: "main", index: 0 }]] },
    "Insistir de novo?": { main: [[{ node: "Insistir (3ª vez)", type: "main", index: 0 }], []] },
  },
  settings: { executionOrder: "v1", timezone: "America/Sao_Paulo", saveDataSuccessExecution: "none" },
};

/* Vigia em duas partes. A checagem a cada 2 s fica rápida (menos de 1 s) e guarda a memória antes da próxima rodada;
   fotos, Claude, Telegram e sirene vão para "Casa - vigia avisos", chamado sem esperar.
   Antes, cada rodada levava ~6 s, várias corriam juntas e o mesmo evento saía repetido. */
const FICAM_NA_CHECAGEM = new Set(["A cada 2 segundos", "Estados do Home Assistant", "Detectar", "Guardar alerta", "Mudou o modo?", "Espelhar no banco"]);
const vigiaAvisos = {
  name: "Casa - vigia avisos",
  nodes: [
    { id: id(), name: "Eventos do vigia", type: "n8n-nodes-base.executeWorkflowTrigger", typeVersion: 1.1, position: [440, 0], parameters: { inputSource: "passthrough" } },
    ...vigia.nodes.filter((n) => !FICAM_NA_CHECAGEM.has(n.name)),
  ],
  connections: Object.fromEntries(Object.entries(vigia.connections).filter(([k]) => !FICAM_NA_CHECAGEM.has(k))),
  settings: vigia.settings,
};
vigiaAvisos.connections["Eventos do vigia"] = { main: [[{ node: "Contexto", type: "main", index: 0 }]] };
vigiaAvisos.nodes.find((n) => n.name === "Eventos").parameters.jsCode = "return $('Eventos do vigia').all().map((i) => ({ json: i.json }));";
vigia.nodes = [
  ...vigia.nodes.filter((n) => FICAM_NA_CHECAGEM.has(n.name)),
  {
    id: id(), name: "Avisar (sem esperar)", type: "n8n-nodes-base.executeWorkflow", typeVersion: 1.2, position: [660, 0],
    parameters: { source: "database", workflowId: { __rl: true, value: "__VIGIA_AVISOS_ID__", mode: "id" }, mode: "once", options: { waitForSubWorkflow: false } },
  },
];
vigia.connections = Object.fromEntries(Object.entries(vigia.connections).filter(([k]) => FICAM_NA_CHECAGEM.has(k)));
vigia.connections.Detectar = {
  main: [[{ node: "Avisar (sem esperar)", type: "main", index: 0 }, { node: "Guardar alerta", type: "main", index: 0 }, { node: "Mudou o modo?", type: "main", index: 0 }]],
};

/* ── Fluxo 9: batimento — a cada minuto diz ao Supabase que o notebook está vivo e se o HA responde ── */
const batimento = {
  name: "Casa - batimento",
  nodes: [
    {
      id: id(), name: "A cada minuto", type: "n8n-nodes-base.scheduleTrigger", typeVersion: 1.2, position: [0, 0],
      parameters: { rule: { interval: [{ field: "minutes", minutesInterval: 1 }] } },
    },
    {
      id: id(), name: "Home Assistant responde?", type: "n8n-nodes-base.httpRequest", typeVersion: 4.2, position: [220, 0],
      credentials: credHA, onError: "continueRegularOutput",
      parameters: { method: "GET", url: `${HA_URL}/api/`, authentication: "genericCredentialType", genericAuthType: "httpHeaderAuth", options: { timeout: 8000 } },
    },
    rpc("batimento", "={{ JSON.stringify({ p_ha_ok: !!$json.message && !$json.error }) }}", [440, 0], { name: "Bater" }),
    {
      id: id(), name: "Voltou?", type: "n8n-nodes-base.if", typeVersion: 2.2, position: [660, 0],
      parameters: {
        conditions: {
          options: { caseSensitive: true, leftValue: "", typeValidation: "loose", version: 2 },
          conditions: [{ id: id(), leftValue: "={{ $json.voltou }}", rightValue: true, operator: { type: "boolean", operation: "true", singleValue: true } }],
          combinator: "and",
        },
        options: {},
      },
    },
    { ...rpc("contexto_vigia", "{}", [880, -20], { name: "Moradores" }), executeOnce: true },
    enviarTelegram("Avisar que voltou", [1100, -20], "={{ String($json.telegram_id) }}", "=🐇 ✅ A casa voltou ao ar depois de {{ $('Bater').first().json.minutos_fora }} min. Câmeras, alarme e lembretes funcionando de novo.", { onError: "continueRegularOutput" }),
  ],
  connections: {
    "A cada minuto": { main: [[{ node: "Home Assistant responde?", type: "main", index: 0 }]] },
    "Home Assistant responde?": { main: [[{ node: "Bater", type: "main", index: 0 }]] },
    Bater: { main: [[{ node: "Voltou?", type: "main", index: 0 }]] },
    "Voltou?": { main: [[{ node: "Moradores", type: "main", index: 0 }], []] },
    Moradores: { main: [[{ node: "Avisar que voltou", type: "main", index: 0 }]] },
  },
  settings: { executionOrder: "v1", timezone: "America/Sao_Paulo", saveDataSuccessExecution: "none" },
};

/* ── Fluxo 8: alarme da noite — pergunta às 20h e repete a cada 15 min até alguém responder ── */
const alarmePergunta = {
  name: "Casa - alarme da noite (pergunta)",
  nodes: [
    {
      id: id(), name: "20h às 23h45, a cada 15 min", type: "n8n-nodes-base.scheduleTrigger", typeVersion: 1.2, position: [0, 0],
      parameters: { rule: { interval: [{ field: "cronExpression", expression: "0 0,15,30,45 20-23 * * *" }] } },
    },
    rpc("alarme_perguntar", "{}", [220, 0], { name: "Quem perguntar" }),
    naoVazio("telegram_id", "Ainda sem resposta?", [440, 0]),
    enviarTelegram("Perguntar", [660, -20], "={{ String($json.telegram_id) }}", "=🌙 Boa noite, {{ $json.nome.split(' ')[0] }}! Ligo o <b>alarme da noite</b>?\nResponda <b>sim</b> ou <b>não</b>.", { onError: "continueRegularOutput" }),
  ],
  connections: {
    "20h às 23h45, a cada 15 min": { main: [[{ node: "Quem perguntar", type: "main", index: 0 }]] },
    "Quem perguntar": { main: [[{ node: "Ainda sem resposta?", type: "main", index: 0 }]] },
    "Ainda sem resposta?": { main: [[{ node: "Perguntar", type: "main", index: 0 }], []] },
  },
  settings: { executionOrder: "v1", timezone: "America/Sao_Paulo" },
};

/* ── Fluxo 3: Telegram (mesmo cérebro, outro canal) ── */
const codigoTelegram = `${interpretador}
// ── n8n: mensagem do Telegram → ação ──
const msg = $input.first().json.message;
if (!msg || msg.chat?.type !== "private") return [];
const base = { chat_id: msg.chat.id, msg_id: String(msg.message_id) };
if (msg.contact) {
  // só aceita o contato da própria pessoa
  if (msg.contact.user_id !== msg.from.id) return [{ json: { ...base, rota: "resposta", resposta: "Compartilhe o *seu* número pelo botão, não o de outra pessoa." } }];
  return [{ json: { ...base, rota: "vincular", telefone: msg.contact.phone_number } }];
}
// Áudio: transcrito pelo Groq (Whisper) e depois tratado como texto
const audio = msg.voice || msg.audio;
if (audio) {
  if ((audio.duration || 0) > 180) return [{ json: { ...base, rota: "resposta", resposta: "Áudio longo demais (até 3 minutos) 🎙️" } }];
  return [{ json: { ...base, rota: "audio", file_id: audio.file_id, texto: "🎙️ áudio", acao: { tipo: "nao_texto" } } }];
}
// PDF ou foto: vai para o Claude ler (conta, boleto, fatura)
const doc = msg.document;
const foto = Array.isArray(msg.photo) && msg.photo.length ? msg.photo[msg.photo.length - 1] : null;
if (doc || foto) {
  const mime = doc ? doc.mime_type || "" : "image/jpeg";
  const tamanho = (doc || foto).file_size || 0;
  if (!(mime === "application/pdf" || mime.startsWith("image/")))
    return [{ json: { ...base, rota: "resposta", resposta: "Por enquanto eu leio *PDF* e *foto* de conta 📎" } }];
  if (tamanho > 10 * 1024 * 1024) return [{ json: { ...base, rota: "resposta", resposta: "Esse arquivo é grande demais (até 10 MB) 📎" } }];
  return [{ json: { ...base, rota: "arquivo", file_id: (doc || foto).file_id, mime, legenda: msg.caption || "", texto: "📎 " + (doc ? doc.file_name || "arquivo" : "foto"), acao: { tipo: "nao_texto" } } }];
}
const texto = msg.text || "";
const acao = texto ? (/^\\/start\\b/.test(texto) ? { tipo: "ajuda" } : interpretar(texto, new Date())) : { tipo: "nao_texto" };
return [{ json: { ...base, rota: "comando", texto, acao } }];
`;

const iaTelegram = ramoIA(660, 0, "Gravar no Supabase");
const alexaTelegram = ramoAlexa(1720, 260);
const modoTelegram = ramoModo(1720, 420);
const telegram = {
  name: "Casa - Telegram entrada",
  nodes: [
    {
      id: id(), name: "Mensagem no Telegram", type: "n8n-nodes-base.telegramTrigger", typeVersion: 1.2, position: [0, 0], webhookId: id(),
      credentials: credTelegram, parameters: { updates: ["message"], additionalFields: {} },
    },
    { id: id(), name: "Interpretar", type: "n8n-nodes-base.code", typeVersion: 2, position: [220, 0], parameters: { jsCode: codigoTelegram } },
    {
      id: id(), name: "Rota", type: "n8n-nodes-base.switch", typeVersion: 3.2, position: [440, 0],
      parameters: {
        rules: {
          values: ["vincular", "comando", "resposta", "arquivo", "audio"].map((r) => ({
            conditions: {
              options: { caseSensitive: true, leftValue: "", typeValidation: "strict", version: 2 },
              conditions: [{ id: id(), leftValue: "={{ $json.rota }}", rightValue: r, operator: { type: "string", operation: "equals" } }],
              combinator: "and",
            },
            renameOutput: true,
            outputKey: r,
          })),
        },
        options: {},
      },
    },
    rpc("vincular_telegram", "={{ JSON.stringify({ p_telegram_id: $json.chat_id, p_telefone: $json.telefone }) }}", [1500, -160], { name: "Ligar Telegram" }),
    rpc(
      "processar_telegram",
      "={{ JSON.stringify({ p_telegram_id: $json.chat_id, p_msg_id: $json.msg_id, p_texto: $json.texto, p_acao: $json.acao }) }}",
      [1500, 0],
      { name: "Gravar no Supabase" },
    ),
    {
      id: id(), name: "Formatar", type: "n8n-nodes-base.code", typeVersion: 2, position: [1720, 0],
      parameters: {
        mode: "runOnceForEachItem",
        jsCode: `${PARA_HTML}
if (!$json.resposta) return null; // mensagem repetida: não responde
let codigo = null;
try { codigo = $('Ler conta').item.json.acao.codigo || null; } catch (e) {} // só existe quando veio de um arquivo
let ouvido = null;
try { ouvido = $('Texto do áudio').item.json.texto || null; } catch (e) {} // só existe quando veio de um áudio
const extra = codigo ? "\\n\\n🔢 Código para pagar (toque para copiar):\\n<code>" + codigo + "</code>" : "";
const antes = ouvido ? "🎙️ <i>" + ouvido.replace(/&/g, "&amp;").replace(/</g, "&lt;") + "</i>\\n\\n" : "";
return { json: { chat_id: $('Interpretar').item.json.chat_id, texto: antes + html($json.resposta) + extra, pedir_contato: $json.pedir_contato ? "sim" : "" } };`,
      },
    },
    naoVazio("pedir_contato", "Pedir contato?", [1940, 0]),
    enviarTelegram("Responder com botão", [2160, -80], "={{ $json.chat_id }}", "={{ $json.texto }}", {}, true),
    enviarTelegram("Responder", [2160, 80], "={{ $json.chat_id }}", "={{ $json.texto }}"),
    ...iaTelegram.nodes,
    ...alexaTelegram.nodes,
    ...modoTelegram.nodes,
    rpc("eh_morador_telegram", "={{ JSON.stringify({ p_telegram_id: $json.chat_id }) }}", [660, -620], { name: "É da casa? (áudio)" }),
    {
      id: id(), name: "Morador do áudio?", type: "n8n-nodes-base.if", typeVersion: 2.2, position: [880, -620],
      parameters: {
        conditions: {
          options: { caseSensitive: true, leftValue: "", typeValidation: "loose", version: 2 },
          conditions: [{ id: id(), leftValue: "={{ $json.morador }}", rightValue: true, operator: { type: "boolean", operation: "true", singleValue: true } }],
          combinator: "and",
        },
        options: {},
      },
    },
    {
      id: id(), name: "Baixar áudio", type: "n8n-nodes-base.telegram", typeVersion: 1.2, position: [1100, -700],
      credentials: credTelegram,
      parameters: { resource: "file", operation: "get", fileId: "={{ $('Interpretar').item.json.file_id }}", download: true, additionalFields: {} },
    },
    {
      id: id(), name: "Preparar áudio", type: "n8n-nodes-base.code", typeVersion: 2, position: [1320, -700],
      parameters: {
        mode: "runOnceForEachItem",
        jsCode: `// O Telegram manda voz como .oga; o Whisper aceita o mesmo áudio com extensão .ogg.
const bin = { ...$input.item.binary.data, fileName: "audio.ogg", mimeType: "audio/ogg", fileExtension: "ogg" };
return { json: {}, binary: { data: bin } };`,
      },
    },
    {
      id: id(), name: "Transcrever (Groq)", type: "n8n-nodes-base.httpRequest", typeVersion: 4.2, position: [1540, -700],
      credentials: credGroq, onError: "continueRegularOutput",
      parameters: {
        method: "POST",
        url: "https://api.groq.com/openai/v1/audio/transcriptions",
        authentication: "genericCredentialType",
        genericAuthType: "httpHeaderAuth",
        sendBody: true,
        contentType: "multipart-form-data",
        bodyParameters: {
          parameters: [
            { parameterType: "formBinaryData", name: "file", inputDataFieldName: "data" },
            { name: "model", value: "whisper-large-v3-turbo" },
            { name: "language", value: "pt" },
            { name: "response_format", value: "json" },
          ],
        },
        options: { timeout: 60000 },
      },
    },
    {
      id: id(), name: "Texto do áudio", type: "n8n-nodes-base.code", typeVersion: 2, position: [1760, -700],
      parameters: {
        mode: "runOnceForEachItem",
        jsCode: `${interpretador}
const base = $('Interpretar').item.json;
const texto = String($json.text || "").trim();
if (!texto) return { json: { ...base, texto: "🎙️ áudio", acao: { tipo: "responder", texto: "Não consegui ouvir esse áudio 😕 Pode mandar de novo ou escrever?" } } };
return { json: { ...base, rota: "comando", texto, acao: interpretar(texto, new Date()) } };`,
      },
    },
    rpc("eh_morador_telegram", "={{ JSON.stringify({ p_telegram_id: $json.chat_id }) }}", [660, -360], { name: "É da casa?" }),
    {
      id: id(), name: "Morador?", type: "n8n-nodes-base.if", typeVersion: 2.2, position: [880, -360],
      parameters: {
        conditions: {
          options: { caseSensitive: true, leftValue: "", typeValidation: "loose", version: 2 },
          conditions: [{ id: id(), leftValue: "={{ $json.morador }}", rightValue: true, operator: { type: "boolean", operation: "true", singleValue: true } }],
          combinator: "and",
        },
        options: {},
      },
    },
    {
      id: id(), name: "Baixar arquivo", type: "n8n-nodes-base.telegram", typeVersion: 1.2, position: [1100, -440],
      credentials: credTelegram,
      parameters: { resource: "file", operation: "get", fileId: "={{ $('Interpretar').item.json.file_id }}", download: true, additionalFields: {} },
    },
    {
      id: id(), name: "Montar pedido do arquivo", type: "n8n-nodes-base.code", typeVersion: 2, position: [1320, -440],
      parameters: {
        jsCode: `${camadaIA}
const a = $('Interpretar').first().json;
const buf = await this.helpers.getBinaryDataBuffer(0, "data");
return [{ json: { ...a, pedido_ia: montarPedidoArquivoIA(buf.toString("base64"), a.mime, new Date(), a.legenda) }, pairedItem: { item: 0 } }];`,
      },
    },
    {
      id: id(), name: "Claude lê o arquivo", type: "n8n-nodes-base.httpRequest", typeVersion: 4.2, position: [1540, -440],
      credentials: credAnthropic, onError: "continueRegularOutput",
      parameters: {
        method: "POST",
        url: "https://api.anthropic.com/v1/messages",
        authentication: "genericCredentialType",
        genericAuthType: "httpHeaderAuth",
        sendHeaders: true,
        headerParameters: { parameters: [{ name: "anthropic-version", value: "2023-06-01" }] },
        sendBody: true,
        specifyBody: "json",
        jsonBody: "={{ JSON.stringify($json.pedido_ia) }}",
        options: { timeout: 60000 },
      },
    },
    {
      id: id(), name: "Ler conta", type: "n8n-nodes-base.code", typeVersion: 2, position: [1760, -440],
      parameters: {
        mode: "runOnceForEachItem",
        jsCode: `${camadaIA}
const { pedido_ia, ...resto } = $('Montar pedido do arquivo').item.json;
const acao = lerRespostaIA($json, new Date());
const falhou = { tipo: "responder", texto: 'Não consegui ler esse arquivo 😕 Se for uma conta, me mande assim: "conta de luz 230 vence dia 25".' };
const origem = resto.mime === "application/pdf" ? "pdf" : "foto";
return { json: { ...resto, acao: acao.tipo === "desconhecido" ? falhou : acao.tipo === "conta" ? { ...acao, origem } : acao, via_ia: true } };`,
      },
    },
  ],
  connections: {
    "Mensagem no Telegram": { main: [[{ node: "Interpretar", type: "main", index: 0 }]] },
    Interpretar: { main: [[{ node: "Rota", type: "main", index: 0 }]] },
    Rota: {
      main: [
        [{ node: "Ligar Telegram", type: "main", index: 0 }],
        [{ node: "Precisa de IA?", type: "main", index: 0 }],
        [{ node: "Formatar", type: "main", index: 0 }],
        [{ node: "É da casa?", type: "main", index: 0 }],
        [{ node: "É da casa? (áudio)", type: "main", index: 0 }],
      ],
    },
    "É da casa? (áudio)": { main: [[{ node: "Morador do áudio?", type: "main", index: 0 }]] },
    "Morador do áudio?": { main: [[{ node: "Baixar áudio", type: "main", index: 0 }], [{ node: "Gravar no Supabase", type: "main", index: 0 }]] },
    "Baixar áudio": { main: [[{ node: "Preparar áudio", type: "main", index: 0 }]] },
    "Preparar áudio": { main: [[{ node: "Transcrever (Groq)", type: "main", index: 0 }]] },
    "Transcrever (Groq)": { main: [[{ node: "Texto do áudio", type: "main", index: 0 }]] },
    "Texto do áudio": { main: [[{ node: "Precisa de IA?", type: "main", index: 0 }]] },
    "É da casa?": { main: [[{ node: "Morador?", type: "main", index: 0 }]] },
    "Morador?": { main: [[{ node: "Baixar arquivo", type: "main", index: 0 }], [{ node: "Gravar no Supabase", type: "main", index: 0 }]] },
    "Baixar arquivo": { main: [[{ node: "Montar pedido do arquivo", type: "main", index: 0 }]] },
    "Montar pedido do arquivo": { main: [[{ node: "Claude lê o arquivo", type: "main", index: 0 }]] },
    "Claude lê o arquivo": { main: [[{ node: "Ler conta", type: "main", index: 0 }]] },
    "Ler conta": { main: [[{ node: "Gravar no Supabase", type: "main", index: 0 }]] },
    "Ligar Telegram": { main: [[{ node: "Formatar", type: "main", index: 0 }]] },
    "Gravar no Supabase": { main: [[{ node: "Formatar", type: "main", index: 0 }, { node: "Comando para a Alexa?", type: "main", index: 0 }, { node: "Mudar modo da casa?", type: "main", index: 0 }]] },
    Formatar: { main: [[{ node: "Pedir contato?", type: "main", index: 0 }]] },
    "Pedir contato?": {
      main: [[{ node: "Responder com botão", type: "main", index: 0 }], [{ node: "Responder", type: "main", index: 0 }]],
    },
    ...iaTelegram.connections,
    ...alexaTelegram.connections,
    ...modoTelegram.connections,
  },
  settings: { executionOrder: "v1", timezone: "America/Sao_Paulo" },
};

fs.writeFileSync(path.join(SAIDA, "telegram-entrada.json"), JSON.stringify(telegram, null, 2));
fs.writeFileSync(path.join(SAIDA, "whatsapp-entrada.json"), JSON.stringify(entrada, null, 2));
fs.writeFileSync(path.join(SAIDA, "lembretes-disparo.json"), JSON.stringify(disparo, null, 2));
fs.writeFileSync(path.join(SAIDA, "resumo-manha.json"), JSON.stringify(resumo, null, 2));
fs.writeFileSync(path.join(SAIDA, "comandos-painel.json"), JSON.stringify(comandosPainel, null, 2));
console.log("fluxos gerados em", SAIDA);
fs.writeFileSync(path.join(SAIDA, "analise-financeira.json"), JSON.stringify(analiseFinanceira, null, 2));
fs.writeFileSync(path.join(SAIDA, "vigia.json"), JSON.stringify(vigia, null, 2));
fs.writeFileSync(path.join(SAIDA, "vigia-avisos.json"), JSON.stringify(vigiaAvisos, null, 2));
fs.writeFileSync(path.join(SAIDA, "alarme-pergunta.json"), JSON.stringify(alarmePergunta, null, 2));
fs.writeFileSync(path.join(SAIDA, "batimento.json"), JSON.stringify(batimento, null, 2));
