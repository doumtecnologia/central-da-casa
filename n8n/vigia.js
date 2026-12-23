// Coelho vigia: transforma mudanças do Home Assistant em avisos.
// Casa vazia (input_boolean.casa_vazia): todas as câmeras. Alarme da noite (input_boolean.alarme_noite): só as de fora,
// e o aviso vira alarme (sirene, Alexa, ligação se ninguém responder).
// detectar(estados, memoria, agora) → lista de { entity, texto, camera, alarme, local }. `memoria` é guardada entre execuções.

const TIPOS_SENSOR = ["motion", "occupancy", "moving", "presence", "door", "opening", "window", "garage_door", "vibration", "sound", "tamper"];
const INTERNAS = ["sala"]; // câmeras de dentro de casa: não vigiam com a família em casa
const INTERVALO_MIN_MS = 60_000; // no máximo um aviso por sensor por minuto

function detectar(estados, memoria, agora = Date.now()) {
  const por = Object.fromEntries(estados.map((s) => [s.entity_id, s]));
  const cameras = Object.keys(por).filter((e) => e.startsWith("camera."));
  const ligado = (id) => (por[id] ? por[id].state === "on" : false);
  const vazia = ligado("input_boolean.casa_vazia");
  const alarme = ligado("input_boolean.alarme_noite");
  const eventos = [];
  memoria.visto = memoria.visto || {};
  memoria.ultimoAviso = memoria.ultimoAviso || {};

  if (memoria.modo !== undefined && memoria.modo !== vazia)
    eventos.push({
      entity: "input_boolean.casa_vazia",
      texto: vazia ? "🔒 Modo casa vazia ligado. Estou de olho nas câmeras." : "🏠 Modo casa vazia desligado. As câmeras param de avisar.",
      camera: null,
      modos: { casa_vazia: vazia, alarme },
    });
  memoria.modo = vazia;
  if (memoria.alarme !== undefined && memoria.alarme !== alarme)
    eventos.push({
      entity: "input_boolean.alarme_noite",
      texto: alarme ? "🚨 Alarme da noite ligado: entrada e fundo vigiando." : "🌅 Alarme da noite desligado.",
      camera: null,
      modos: { casa_vazia: vazia, alarme },
    });
  memoria.alarme = alarme;

  for (const s of estados) {
    const id = s.entity_id;
    const sensor = id.startsWith("binary_sensor.") && TIPOS_SENSOR.includes((s.attributes || {}).device_class);
    const cam = id.startsWith("camera.");
    if (!sensor && !cam) continue;
    const antes = memoria.visto[id];
    memoria.visto[id] = s.state;
    const interna = INTERNAS.some((n) => id.includes(n));
    const vigiando = vazia || (alarme && !interna);
    if (!vigiando || antes === undefined || antes === s.state) continue;
    const nome = (s.attributes || {}).friendly_name || id;

    if (sensor && s.state === "on") {
      if (memoria.ultimoAviso[id] !== undefined && agora - memoria.ultimoAviso[id] < INTERVALO_MIN_MS) continue;
      memoria.ultimoAviso[id] = agora;
      const base = id.replace("binary_sensor.", "");
      // Foto: de preferência a câmera "_alerta" (vídeo leve, já aberto pelo detector), que sai bem mais rápido.
      const principal = cameras.filter((c) => !c.endsWith("_alerta")).find((c) => base.includes(c.replace("camera.", ""))) || null;
      const camera = principal && cameras.includes(`${principal}_alerta`) ? `${principal}_alerta` : principal;
      const local = principal ? principal.replace("camera.", "") : nome.replace(/^movimento\s+/i, "");
      if (!vazia && alarme)
        eventos.push({
          entity: id,
          texto: `🚨 <b>ALARME: movimento ${local === "entrada" ? "na entrada" : local === "fundo" ? "no fundo" : "em " + local}</b>\nResponda <b>ok</b> se estiver tudo bem. Sem resposta, a sirene toca de novo a cada 2 minutos.`,
          camera,
          alarme: true,
          local,
        });
      else eventos.push({ entity: id, texto: `👀 Movimento: ${nome}`, camera });
    } else if (cam && s.state === "unavailable") {
      eventos.push({ entity: id, texto: `⚠️ A câmera ${nome} saiu do ar`, camera: null });
    } else if (cam && antes === "unavailable") {
      eventos.push({ entity: id, texto: `✅ A câmera ${nome} voltou`, camera: null });
    }
  }
  const hora = new Date(agora).toLocaleTimeString("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" });
  return eventos.map((e) => ({ alarme: false, local: null, modos: null, ...e, texto: e.texto.replace(/(\n|$)/, ` · ${hora}$1`) }));
}

if (typeof module !== "undefined") module.exports = { detectar };
