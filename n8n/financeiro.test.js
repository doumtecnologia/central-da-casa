const test = require("node:test");
const assert = require("node:assert");
const { montarPedidoFinanceiro, lerRespostaFinanceiro } = require("./financeiro.js");

test("monta o pedido com os dados separados da pergunta", () => {
  const p = montarPedidoFinanceiro("Onde economizar?", { hoje: "2026-12-19", entradas: [] });
  assert.equal(p.messages.length, 1);
  assert.match(p.messages[0].content, /<dados>\n\{"hoje":"2026-12-19"/);
  assert.match(p.messages[0].content, /Pergunta: Onde economizar\?$/);
  assert.match(p.system, /Coelho/);
});

test("corta pergunta longa", () => {
  const p = montarPedidoFinanceiro("x".repeat(900), {});
  assert.ok(p.messages[0].content.endsWith("x".repeat(500)));
  assert.ok(!p.messages[0].content.includes("x".repeat(501)));
});

test("lê o texto da resposta", () => {
  assert.deepEqual(lerRespostaFinanceiro({ content: [{ type: "text", text: " **Sobra R$ 900** " }] }), { ok: true, resposta: "**Sobra R$ 900**" });
});

test("erro da API vira mensagem amigável", () => {
  const r = lerRespostaFinanceiro({ error: { message: "overloaded" } });
  assert.equal(r.ok, false);
  assert.match(r.resposta, /Tente de novo/);
});

test("formata para o Telegram", () => {
  const { paraTelegram } = require("./financeiro.js");
  assert.equal(paraTelegram("**Sobra R$ 900** <ok>\n- luz & água"), "🐇 <b>Sobra R$ 900</b> &lt;ok&gt;\n• luz &amp; água");
});
