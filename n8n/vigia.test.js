const test = require("node:test");
const assert = require("node:assert/strict");
const { detectar, compor, lerVisao } = require("./vigia.js");

const est = (modo, mov, cam = "idle") => [
  { entity_id: "input_boolean.casa_vazia", state: modo, attributes: {} },
  { entity_id: "binary_sensor.movimento_sala", state: mov, attributes: { device_class: "motion", friendly_name: "Movimento sala" } },
  { entity_id: "camera.sala", state: cam, attributes: { friendly_name: "Câmera da sala" } },
];

test("só avisa com o modo ligado e só na mudança", () => {
  const m = {};
  assert.equal(detectar(est("off", "off"), m, 0).length, 0);
  assert.equal(detectar(est("off", "on"), m, 1000).length, 0); // casa ocupada: nada
  const ligou = detectar(est("on", "off"), m, 2000);
  assert.equal(ligou.length, 1);
  assert.match(ligou[0].texto, /Modo casa vazia ligado/);
  const mov = detectar(est("on", "on"), m, 3000);
  assert.equal(mov.length, 1);
  assert.equal(mov[0].camera, "camera.sala");
  assert.equal(detectar(est("on", "on"), m, 4000).length, 0); // continua ligado: não repete
  detectar(est("on", "off"), m, 5000);
  assert.equal(detectar(est("on", "on"), m, 30000).length, 0); // menos de 1 minuto
  assert.equal(detectar(est("on", "off"), m, 70000).length, 0);
  assert.equal(detectar(est("on", "on"), m, 80000).length, 1);
});

test("câmera fora do ar", () => {
  const m = {};
  detectar(est("on", "off"), m, 0);
  assert.match(detectar(est("on", "off", "unavailable"), m, 1000)[0].texto, /saiu do ar/);
  assert.match(detectar(est("on", "off", "idle"), m, 2000)[0].texto, /voltou/);
});

test("prefere a câmera de alerta (vídeo leve)", () => {
  const m = {};
  const e = (mov) => [
    { entity_id: "input_boolean.casa_vazia", state: "on", attributes: {} },
    { entity_id: "binary_sensor.movimento_entrada", state: mov, attributes: { device_class: "motion" } },
    { entity_id: "camera.entrada", state: "idle", attributes: {} },
    { entity_id: "camera.entrada_alerta", state: "idle", attributes: {} },
  ];
  detectar(e("off"), m, 0);
  assert.equal(detectar(e("on"), m, 1000)[0].camera, "camera.entrada_alerta");
});

test("alarme da noite: só câmeras de fora e vira alarme", () => {
  const m = {};
  const e = (alarme, ent, sala) => [
    { entity_id: "input_boolean.casa_vazia", state: "off", attributes: {} },
    { entity_id: "input_boolean.alarme_noite", state: alarme, attributes: {} },
    { entity_id: "binary_sensor.movimento_entrada", state: ent, attributes: { device_class: "motion" } },
    { entity_id: "binary_sensor.movimento_sala", state: sala, attributes: { device_class: "motion" } },
    { entity_id: "camera.entrada", state: "idle", attributes: {} },
    { entity_id: "camera.sala", state: "idle", attributes: {} },
  ];
  detectar(e("off", "off", "off"), m, 0);
  assert.match(detectar(e("on", "off", "off"), m, 1000)[0].texto, /Alarme da noite ligado/);
  assert.equal(detectar(e("on", "off", "on"), m, 2000).length, 0); // sala não vigia com a família em casa
  const r = detectar(e("on", "on", "on"), m, 3000);
  assert.equal(r.length, 1);
  assert.equal(r[0].alarme, true);
  assert.equal(r[0].local, "entrada");
  assert.match(r[0].texto, /ALARME: movimento na entrada/);
});

test("mudança de modo leva o estado para o banco", () => {
  const m = {};
  const e = (v) => [{ entity_id: "input_boolean.casa_vazia", state: v, attributes: {} }];
  detectar(e("off"), m, 0);
  assert.deepEqual(detectar(e("on"), m, 1000)[0].modos, { casa_vazia: true, alarme: false });
});

test("Claude olhando a foto: leitura e texto", () => {
  const { lerVisao, compor, montarPedidoVisao } = require("./vigia.js");
  const p = montarPedidoVisao("entrada", "AAAA");
  assert.equal(p.messages[0].content[0].source.data, "AAAA");
  const tres = montarPedidoVisao("entrada", [{ base64: "A" }, { base64: "B" }, { base64: "C" }]);
  assert.equal(tres.messages[0].content.filter((c) => c.type === "image").length, 3);
  assert.deepEqual(lerVisao({ content: [{ type: "text", text: 'Claro: {"melhor":2,"categoria":"pessoa","descricao":"uma pessoa no portão"}' }] }), { categoria: "pessoa", descricao: "uma pessoa no portão", melhor: 2 });
  assert.equal(lerVisao({ error: {} }).categoria, "incerto");
  const ev = { local: "entrada", hora: "02:14", alarme: true, texto: "x" };
  const com = compor(ev, { categoria: "pessoa", descricao: "uma pessoa no portão" }, null);
  assert.equal(com.soar, true);
  assert.match(com.texto, /ALARME: pessoa na entrada/);
  const gato = compor(ev, { categoria: "animal", descricao: "um gato no muro" }, null);
  assert.equal(gato.soar, false);
  assert.match(gato.texto, /não toquei a sirene/);
  assert.equal(compor(ev, null, null).soar, true); // sem foto: na dúvida, toca
  const dia = compor({ local: "fundo", hora: "10:00", alarme: false }, { categoria: "pessoa", descricao: "uma mulher varrendo" }, "A diarista (08:00–12:00)");
  assert.match(dia.texto, /Pessoa no fundo/);
  assert.match(dia.texto, /Provavelmente: A diarista/);
});

test("campainha avisa sempre, com foto da entrada", () => {
  const { compor } = require("./vigia.js");
  const m = {};
  const e = (c) => [
    { entity_id: "input_boolean.casa_vazia", state: "off", attributes: {} },
    { entity_id: "input_boolean.campainha_tocou", state: c, attributes: {} },
    { entity_id: "camera.entrada", state: "idle", attributes: {} },
    { entity_id: "camera.entrada_alerta", state: "idle", attributes: {} },
  ];
  detectar(e("off"), m, 0);
  const r = detectar(e("on"), m, 1000);
  assert.equal(r.length, 1);
  assert.equal(r[0].camera, "camera.entrada_alerta");
  assert.match(compor(r[0], { categoria: "pessoa", descricao: "um entregador com uma caixa" }, null).texto, /Tocaram a campainha.*\n🧠 Um entregador/s);
  assert.equal(detectar(e("on"), m, 2000).length, 0);
});

test("duas câmeras juntas: um alarme só", () => {
  const m = {};
  const e = (a, b) => [
    { entity_id: "input_boolean.alarme_noite", state: "on", attributes: {} },
    { entity_id: "binary_sensor.movimento_entrada", state: a, attributes: { device_class: "motion" } },
    { entity_id: "binary_sensor.movimento_fundo", state: b, attributes: { device_class: "motion" } },
  ];
  detectar(e("off", "off"), m, 0);
  const r = detectar(e("on", "on"), m, 1000);
  assert.equal(r.length, 2);
  assert.deepEqual(r.map((x) => x.repetido), [false, true]);
});

test("sombra não vira mensagem; falha do Claude é dita; alarme repetido não promete sirene", () => {
  const ev = { local: "fundo", alarme: true, hora: "13:00", texto: "x" };
  assert.equal(compor(ev, { categoria: "nada", descricao: "sombra" }, null).silencioso, true);
  const f = compor(ev, lerVisao({ type: "error" }), null);
  assert.equal(f.soar, true);
  assert.match(f.texto, /Não consegui analisar/);
  const r = compor({ ...ev, repetido: true }, { categoria: "pessoa", descricao: "homem" }, null);
  assert.match(r.texto, /sirene já tocou/);
});

test("sensor preso em movimento: olha de novo a cada 30 s", () => {
  const m = {};
  const e = (st) => [
    { entity_id: "input_boolean.alarme_noite", state: "on", attributes: {} },
    { entity_id: "binary_sensor.movimento_entrada", state: st, attributes: { device_class: "motion" } },
  ];
  detectar(e("off"), m, 0);
  assert.equal(detectar(e("on"), m, 1000).length, 1);
  assert.equal(detectar(e("on"), m, 20_000).length, 0);
  assert.equal(detectar(e("on"), m, 31_500).length, 1);
});

test("câmera sem imagem 2 min com o vigia ligado: avisa e depois diz que voltou", () => {
  const m = {};
  const e = (st) => [
    { entity_id: "input_boolean.alarme_noite", state: "on", attributes: {} },
    { entity_id: "binary_sensor.movimento_fundo", state: st, attributes: { device_class: "motion" } },
  ];
  detectar(e("off"), m, 0);
  assert.equal(detectar(e("unavailable"), m, 1000).length, 0);
  assert.equal(detectar(e("unavailable"), m, 60_000).length, 0);
  const a = detectar(e("unavailable"), m, 122_000);
  assert.equal(a.length, 1);
  assert.match(a[0].texto, /do fundo sem imagem/);
  assert.equal(detectar(e("unavailable"), m, 130_000).length, 0);
  const v = detectar(e("off"), m, 140_000);
  assert.match(v[0].texto, /voltou a ter imagem/);
});

test("câmera tampada toca a sirene", () => {
  const r = compor({ local: "entrada", alarme: true, hora: "02:00", texto: "x" }, { categoria: "tampada", descricao: "imagem preta" }, null);
  assert.equal(r.soar, true);
  assert.match(r.texto, /câmera tampada/);
});
