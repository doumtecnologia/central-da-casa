// Testes da camada de IA (sem chamar a API): node --test n8n/ia.test.js
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { montarPedidoIA, montarPedidoArquivoIA, lerRespostaIA } = require("./ia.js");

const AGORA = new Date("2026-12-19T16:00:00Z"); // sábado, 13:00 em Brasília
const resp = (input) => ({ content: [{ type: "tool_use", name: "registrar_acao", input }] });

test("pedido força a ferramenta e leva a data de Brasília", () => {
  const p = montarPedidoIA("bota aí pra comprar fralda", AGORA, { moradores: ["André", "Mariana"] });
  assert.equal(p.tool_choice.name, "registrar_acao");
  assert.match(p.system, /sábado/);
  assert.match(p.system, /André, Mariana/);
  assert.equal(p.messages[0].content, "bota aí pra comprar fralda");
});

test("adicionar e concluir", () => {
  assert.deepEqual(lerRespostaIA(resp({ tipo: "adicionar", lista: "Mercado", itens: [{ texto: "fralda", quantidade: "2 pacotes" }, { texto: " " }] }), AGORA), {
    tipo: "adicionar",
    lista: "mercado",
    itens: [{ texto: "fralda", quantidade: "2 pacotes" }],
  });
  assert.deepEqual(lerRespostaIA(resp({ tipo: "concluir", itens: [{ texto: "leite" }] }), AGORA), { tipo: "concluir", itens: ["leite"] });
  assert.deepEqual(lerRespostaIA(resp({ tipo: "adicionar", itens: [] }), AGORA), { tipo: "desconhecido" });
});

test("lembrete válido, sem data e no passado", () => {
  assert.deepEqual(lerRespostaIA(resp({ tipo: "lembrete", texto: "levar a Lola no dentista.", quando: "2026-12-22T14:30:00-03:00", para: "Todos" }), AGORA), {
    tipo: "lembrete",
    texto: "Levar a Lola no dentista",
    quando: "2026-12-22T17:30:00.000Z",
    recorrencia: null,
    para: "todos",
  });
  assert.equal(lerRespostaIA(resp({ tipo: "lembrete", texto: "x", quando: "ontem" }), AGORA).motivo, "sem_data");
  assert.equal(lerRespostaIA(resp({ tipo: "lembrete", texto: "x", quando: "2026-12-01T10:00:00-03:00" }), AGORA).motivo, "passado");
});

test("responder e respostas estranhas", () => {
  assert.deepEqual(lerRespostaIA(resp({ tipo: "responder", texto: "DDA é o Débito Direto Autorizado." }), AGORA), {
    tipo: "responder",
    texto: "DDA é o Débito Direto Autorizado.",
  });
  assert.deepEqual(lerRespostaIA({ content: [{ type: "text", text: "oi" }] }, AGORA), { tipo: "desconhecido" });
  assert.deepEqual(lerRespostaIA(resp({ tipo: "transferir_dinheiro" }), AGORA), { tipo: "desconhecido" });
  assert.deepEqual(lerRespostaIA(null, AGORA), { tipo: "desconhecido" });
});

test("casa pela IA", () => {
  assert.deepEqual(lerRespostaIA(resp({ tipo: "casa", comando: "Liga o ar da sala" }), AGORA), { tipo: "casa", comando: "liga o ar da sala" });
  assert.deepEqual(lerRespostaIA(resp({ tipo: "casa" }), AGORA), { tipo: "desconhecido" });
});

test("casa agendada pela IA", () => {
  const a = lerRespostaIA(resp({ tipo: "casa", comando: "liga o ar", quando: "2026-12-19T22:00:00-03:00", recorrencia: "diaria" }), AGORA);
  assert.deepEqual(a, { tipo: "casa", comando: "liga o ar", quando: "2026-12-20T01:00:00.000Z", recorrencia: "diaria" });
  assert.equal(lerRespostaIA(resp({ tipo: "casa", comando: "liga o ar", quando: "2026-12-01T10:00:00-03:00" }), AGORA).motivo, "passado");
});

test("contas pela IA", () => {
  assert.deepEqual(lerRespostaIA(resp({ tipo: "conta", descricao: "conta de gás", valor: 120.456, vencimento: "2026-12-30", recorrente: true }), AGORA), {
    tipo: "conta", descricao: "Conta de gás", valor: 120.46, vencimento: "2026-12-30", recorrente: true,
  });
  assert.deepEqual(lerRespostaIA(resp({ tipo: "conta", descricao: "x", vencimento: "30/12" }), AGORA), { tipo: "desconhecido" });
  assert.deepEqual(lerRespostaIA(resp({ tipo: "pagar_conta", busca: "gás" }), AGORA), { tipo: "pagar_conta", busca: "gás" });
});

test("conta lida de arquivo", () => {
  const p = montarPedidoArquivoIA("JVBERi0=", "application/pdf", AGORA);
  assert.equal(p.messages[0].content[0].type, "document");
  assert.equal(montarPedidoArquivoIA("abc", "image/png", AGORA).messages[0].content[0].source.media_type, "image/png");
  const linha = "83660000002 3 30500082010 0 01202612190 1 00000000000 0";
  const a = lerRespostaIA(resp({ tipo: "conta", descricao: "Conta de luz", valor: 230.5, vencimento: "2026-12-28", recorrente: true, codigo: linha }), AGORA);
  assert.equal(a.codigo, "836600000023305000820100012026121901000000000000");
  assert.equal(lerRespostaIA(resp({ tipo: "conta", descricao: "x", vencimento: "2026-12-28", codigo: "123" }), AGORA).codigo, undefined);
});

test("comprovante pela IA", () => {
  assert.deepEqual(lerRespostaIA(resp({ tipo: "comprovante", valor: 722.66, data: "2026-11-24", busca: "luz" }), AGORA), { tipo: "comprovante", valor: 722.66, data: "2026-11-24", busca: "luz" });
  assert.equal(lerRespostaIA(resp({ tipo: "comprovante" }), AGORA).tipo, "responder");
});

test("IA: entrada, receber e análise", () => {
  const r = (input) => lerRespostaIA({ content: [{ type: "tool_use", name: "registrar_acao", input }] });
  assert.deepEqual(r({ tipo: "entrada", descricao: "aluguel da sala", valor: 1850, data: "2027-01-10", categoria: "aluguel", mensal: true }), {
    tipo: "entrada", descricao: "Aluguel da sala", valor: 1850, data: "2027-01-10", categoria: "aluguel", mensal: true,
  });
  assert.equal(r({ tipo: "entrada", descricao: "aluguel" }).tipo, "responder");
  assert.deepEqual(r({ tipo: "analise", pergunta: "Quanto dá para guardar por mês?" }), { tipo: "analise", pergunta: "Quanto dá para guardar por mês?" });
  assert.deepEqual(r({ tipo: "receber", busca: "aluguel da casa" }), { tipo: "receber", busca: "aluguel da casa" });
});

test("IA: visita", () => {
  const r = (input) => lerRespostaIA({ content: [{ type: "tool_use", name: "registrar_acao", input }] });
  assert.deepEqual(r({ tipo: "visita", nome: "a diarista", inicio: "2026-12-24T08:00:00-03:00", fim: "2026-12-24T12:00:00-03:00", semanal: true }),
    { tipo: "visita", nome: "a diarista", inicio: "2026-12-24T11:00:00.000Z", fim: "2026-12-24T15:00:00.000Z", semanal: true });
  assert.equal(r({ tipo: "visita", nome: "x", inicio: "a", fim: "b" }).tipo, "responder");
});
