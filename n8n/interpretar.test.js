// Testes do interpretador: node --test n8n/
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { interpretar } = require("./interpretar.js");

// Sexta-feira, 18/12/2026, 14:00 em Brasília (17:00 UTC)
const AGORA = new Date("2026-12-18T17:00:00Z");
const br = (iso) => new Date(new Date(iso).getTime() - 3 * 3600_000).toISOString().slice(0, 16).replace("T", " ");
const i = (t) => interpretar(t, AGORA);

test("ajuda", () => {
  assert.equal(i("Oi").tipo, "ajuda");
  assert.equal(i("ajuda").tipo, "ajuda");
});

test("adicionar na lista", () => {
  assert.deepEqual(i("põe leite e pão na lista do mercado"), {
    tipo: "adicionar",
    lista: "mercado",
    itens: [
      { texto: "leite", quantidade: null },
      { texto: "pão", quantidade: null },
    ],
  });
  assert.deepEqual(i("Coloca 6 ovos, café na farmácia"), {
    tipo: "adicionar",
    lista: "farmacia",
    itens: [
      { texto: "ovos", quantidade: "6" },
      { texto: "café", quantidade: null },
    ],
  });
  assert.deepEqual(i("acabou o detergente"), { tipo: "adicionar", lista: null, itens: [{ texto: "detergente", quantidade: null }] });
  assert.equal(i("falta pomada na lista da Farmácia").lista, "farmacia");
  assert.deepEqual(i("adiciona 2 kg de arroz").itens, [{ texto: "arroz", quantidade: "2 kg" }]);
});

test("ver e riscar lista", () => {
  assert.deepEqual(i("lista do mercado"), { tipo: "ver_lista", lista: "mercado" });
  assert.deepEqual(i("listas"), { tipo: "ver_lista", lista: null });
  assert.deepEqual(i("o que falta na farmácia?"), { tipo: "ver_lista", lista: "farmacia" });
  assert.deepEqual(i("Mercado?"), { tipo: "ver_lista", lista: "mercado" });
  assert.deepEqual(i("comprei leite e pão"), { tipo: "concluir", itens: ["leite", "pão"] });
  assert.deepEqual(i("tira o café da lista"), { tipo: "concluir", itens: ["café"] });
});

test("lembretes com data", () => {
  let r = i("me lembra amanhã às 8h de pagar a conta de luz");
  assert.equal(r.tipo, "lembrete");
  assert.equal(r.texto, "Pagar a conta de luz");
  assert.equal(br(r.quando), "2026-12-19 08:00");
  assert.equal(r.para, "eu");

  r = i("lembra a gente sexta às 19h30 de levar o lixo");
  assert.equal(r.para, "todos");
  assert.equal(br(r.quando), "2026-12-25 19:30");
  assert.equal(r.texto, "Levar o lixo");

  r = i("me lembra dia 20 às 9 da vacina do Dante");
  assert.equal(br(r.quando), "2026-12-20 09:00");
  assert.equal(r.texto, "Vacina do Dante");

  r = i("me lembra em 30 minutos de tirar a roupa da máquina");
  assert.equal(br(r.quando), "2026-12-18 14:30");
  assert.equal(r.texto, "Tirar a roupa da máquina");

  r = i("lembra a Mariana às 18h de buscar a Lola");
  assert.equal(r.para, "mariana");
  assert.equal(br(r.quando), "2026-12-18 18:00");
  assert.equal(r.texto, "Buscar a Lola");

  r = i("me lembra às 8h de tomar o remédio"); // 8h já passou hoje → amanhã
  assert.equal(br(r.quando), "2026-12-19 08:00");

  r = i("me lembra 05/01 à tarde de renovar o seguro");
  assert.equal(br(r.quando), "2027-01-05 15:00");
});

test("lembretes recorrentes", () => {
  let r = i("me lembra todo dia 10 de pagar a escola");
  assert.equal(r.recorrencia, "mensal");
  assert.equal(br(r.quando), "2027-01-10 09:00");
  assert.equal(r.texto, "Pagar a escola");

  r = i("lembra a gente toda segunda às 7h de colocar o lixo");
  assert.equal(r.recorrencia, "semanal");
  assert.equal(br(r.quando), "2026-12-21 07:00");

  r = i("me lembra todo dia às 22h de dar o remédio");
  assert.equal(r.recorrencia, "diaria");
  assert.equal(br(r.quando), "2026-12-18 22:00");
});

test("lembrete sem data pede a hora", () => {
  assert.deepEqual(i("me lembra de ligar pro encanador"), { tipo: "lembrete_incompleto", motivo: "sem_data", texto: "Ligar pro encanador" });
});

test("agenda e cancelar", () => {
  assert.equal(i("lembretes").tipo, "ver_lembretes");
  assert.equal(i("Agenda?").tipo, "ver_lembretes");
  assert.deepEqual(i("cancela o último lembrete"), { tipo: "cancelar_lembrete", busca: null });
  assert.deepEqual(i("cancela lembrete do lixo"), { tipo: "cancelar_lembrete", busca: "lixo" });
});

test("não entendido", () => {
  assert.equal(i("qual a capital da França").tipo, "desconhecido");
});

test("casa conectada vai para a Alexa", () => {
  assert.deepEqual(interpretar("Liga o ar da sala", AGORA), { tipo: "casa", comando: "liga o ar da sala" });
  assert.deepEqual(interpretar("alexa, desliga a TV", AGORA), { tipo: "casa", comando: "desliga a tv" });
  assert.equal(interpretar("abaixa o volume da tv", AGORA).tipo, "casa");
  assert.equal(interpretar("liga o ar-condicionado da sala", AGORA).comando, "liga o ar da sala");
  assert.equal(interpretar("poe leite na lista", AGORA).tipo, "adicionar");
  assert.equal(interpretar("apaga o último lembrete", AGORA).tipo, "cancelar_lembrete");
});

test("comando da casa com hora vira ação agendada", () => {
  const a = interpretar("liga o ar às 22h", AGORA);
  assert.equal(a.tipo, "casa");
  assert.equal(a.comando, "liga o ar");
  assert.ok(new Date(a.quando) > AGORA);
  assert.equal(interpretar("liga o ar todo dia às 18h", AGORA).recorrencia, "diaria");
  assert.equal(interpretar("desliga a TV daqui 1 hora", AGORA).comando, "desliga a tv");
  assert.deepEqual(interpretar("liga o ar por favor", AGORA), { tipo: "casa", comando: "liga o ar" });
  assert.equal(interpretar("liga o ar às 25h", AGORA).motivo, "hora_invalida");
});

test("contas a pagar", () => {
  assert.deepEqual(interpretar("conta de luz 230 vence dia 25", AGORA), { tipo: "conta", descricao: "Conta de luz", valor: 230, vencimento: "2026-12-25", recorrente: false });
  assert.deepEqual(interpretar("boleto da escola R$ 1.850,00 dia 10/01 todo mês", AGORA), { tipo: "conta", descricao: "Boleto da escola", valor: 1850, vencimento: "2027-01-10", recorrente: true });
  assert.equal(interpretar("conta de água 98,50 vence 28/12", AGORA).valor, 98.5);
  assert.equal(interpretar("conta de luz 230", AGORA).tipo, "desconhecido");
  assert.deepEqual(interpretar("contas", AGORA), { tipo: "ver_contas" });
  assert.deepEqual(interpretar("paguei a conta de água", AGORA), { tipo: "pagar_conta", busca: "água" });
  assert.deepEqual(interpretar("conta de luz paga", AGORA), { tipo: "pagar_conta", busca: "luz" });
  assert.equal(interpretar("me lembra amanhã às 8h de pagar a luz", AGORA).tipo, "lembrete");
});

test("finanças pelo bot", () => {
  assert.deepEqual(interpretar("finanças"), { tipo: "ver_financas" });
  assert.deepEqual(interpretar("Como estão as finanças?"), { tipo: "ver_financas" });
  assert.deepEqual(interpretar("recebi o aluguel da casa da Vila"), { tipo: "receber", busca: "aluguel da casa da Vila" });
  assert.deepEqual(interpretar("caiu o aluguel"), { tipo: "receber", busca: "aluguel" });
  assert.equal(interpretar("paguei a luz").tipo, "pagar_conta");
});

test("modo casa vazia", () => {
  for (const f of ["saímos", "Estamos fora", "modo viagem", "ativa o modo casa vazia", "vamos viajar amanhã"]) assert.deepEqual(interpretar(f), { tipo: "modo_casa", ligar: true }, f);
  for (const f of ["voltamos", "Chegamos!", "desliga o modo viagem", "estamos em casa"]) assert.deepEqual(interpretar(f), { tipo: "modo_casa", ligar: false }, f);
  assert.equal(interpretar("liga o ar").tipo, "casa");
});

test("alarme da noite", () => {
  assert.deepEqual(interpretar("liga o alarme"), { tipo: "alarme", ligar: true });
  assert.deepEqual(interpretar("Desliga o alarme"), { tipo: "alarme", ligar: false });
  assert.deepEqual(interpretar("Sim"), { tipo: "sim_nao", sim: true });
  assert.deepEqual(interpretar("não"), { tipo: "sim_nao", sim: false });
  assert.deepEqual(interpretar("ok"), { tipo: "visto" });
  assert.deepEqual(interpretar("fui eu!"), { tipo: "visto" });
  assert.equal(interpretar("liga o ar").tipo, "casa");
});

test("visitas", () => {
  assert.deepEqual(interpretar("visitas"), { tipo: "ver_visitas" });
  assert.deepEqual(interpretar("cancela a visita da diarista"), { tipo: "cancelar_visita", busca: "diarista" });
  assert.equal(interpretar("a diarista vem quinta das 8 às 12").tipo, "desconhecido"); // vai para o Claude
});
