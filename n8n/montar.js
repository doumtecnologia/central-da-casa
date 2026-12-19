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
const SAIDA = process.env.SAIDA || __dirname;

const interpretador = fs.readFileSync(path.join(__dirname, "interpretar.js"), "utf8");
const id = () => crypto.randomUUID();

const credSupabase = { httpHeaderAuth: { id: "", name: "Supabase casa" } };
const credWhatsApp = { httpHeaderAuth: { id: "", name: "WhatsApp token" } };
const credHA = { httpHeaderAuth: { id: "", name: "HA token" } };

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
      [440, 220],
      { name: "Gravar no Supabase" },
    ),
    naoVazio("resposta", "Tem resposta?", [660, 220]),
    enviarWhatsApp("$json.para", "$json.resposta", [880, 200], "Responder no WhatsApp"),
  ],
  connections: {
    "Verificação da Meta (GET)": { main: [[{ node: "Conferir token", type: "main", index: 0 }]] },
    "Conferir token": { main: [[{ node: "Devolver desafio", type: "main", index: 0 }]] },
    "Mensagem recebida (POST)": { main: [[{ node: "Interpretar", type: "main", index: 0 }]] },
    Interpretar: { main: [[{ node: "Gravar no Supabase", type: "main", index: 0 }]] },
    "Gravar no Supabase": { main: [[{ node: "Tem resposta?", type: "main", index: 0 }]] },
    "Tem resposta?": { main: [[{ node: "Responder no WhatsApp", type: "main", index: 0 }], []] },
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
    enviarWhatsApp("$json.whatsapp", '"⏰ *Lembrete*\\n" + $json.texto', [660, -20], "Enviar lembrete", { onError: "continueRegularOutput" }),
    rpc(
      "finalizar_lembrete",
      "={{ JSON.stringify({ p_id: $('Tem lembrete?').item.json.lembrete_id, p_ok: !$json.error }) }}",
      [880, -20],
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
          { node: "Enviar lembrete", type: "main", index: 0 },
          { node: "Avisar na Alexa?", type: "main", index: 0 },
        ],
        [],
      ],
    },
    "Enviar lembrete": { main: [[{ node: "Marcar como enviado", type: "main", index: 0 }]] },
    "Avisar na Alexa?": { main: [[{ node: "Falar na Alexa", type: "main", index: 0 }]] },
  },
  settings: { executionOrder: "v1", timezone: "America/Sao_Paulo" },
};

fs.writeFileSync(path.join(SAIDA, "whatsapp-entrada.json"), JSON.stringify(entrada, null, 2));
fs.writeFileSync(path.join(SAIDA, "lembretes-disparo.json"), JSON.stringify(disparo, null, 2));
console.log("fluxos gerados em", SAIDA);
