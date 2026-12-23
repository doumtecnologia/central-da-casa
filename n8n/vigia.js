// Coelho vigia: com o modo casa vazia ligado, transforma mudanças do Home Assistant em avisos.
// detectar(estados, memoria, agora) → lista de { entity, texto, camera }. `memoria` é guardada entre execuções.

const TIPOS_SENSOR = ["motion", "occupancy", "moving", "presence", "door", "opening", "window", "garage_door", "vibration", "sound", "tamper"];
const INTERVALO_MIN_MS = 60_000; // no máximo um aviso por sensor por minuto

function detectar(estados, memoria, agora = Date.now()) {
  const por = Object.fromEntries(estados.map((s) => [s.entity_id, s]));
  const cameras = Object.keys(por).filter((e) => e.startsWith("camera."));
  const modo = por["input_boolean.casa_vazia"] ? por["input_boolean.casa_vazia"].state === "on" : false;
  const eventos = [];
  memoria.visto = memoria.visto || {};
  memoria.ultimoAviso = memoria.ultimoAviso || {};

  if (memoria.modo !== undefined && memoria.modo !== modo)
    eventos.push({
      entity: "input_boolean.casa_vazia",
      texto: modo ? "🔒 Modo casa vazia ligado. Estou de olho nas câmeras." : "🏠 Modo casa vazia desligado. As câmeras param de avisar.",
      camera: null,
    });
  memoria.modo = modo;

  for (const s of estados) {
    const id = s.entity_id;
    const sensor = id.startsWith("binary_sensor.") && TIPOS_SENSOR.includes((s.attributes || {}).device_class);
    const cam = id.startsWith("camera.");
    if (!sensor && !cam) continue;
    const antes = memoria.visto[id];
    memoria.visto[id] = s.state;
    if (!modo || antes === undefined || antes === s.state) continue;
    const nome = (s.attributes || {}).friendly_name || id;

    if (sensor && s.state === "on") {
      if (memoria.ultimoAviso[id] !== undefined && agora - memoria.ultimoAviso[id] < INTERVALO_MIN_MS) continue;
      memoria.ultimoAviso[id] = agora;
      const base = id.replace("binary_sensor.", "");
      // Foto: de preferência a câmera "_alerta" (vídeo leve, já aberto pelo detector), que sai bem mais rápido.
      const principal = cameras.filter((c) => !c.endsWith("_alerta")).find((c) => base.includes(c.replace("camera.", ""))) || null;
      const camera = principal && cameras.includes(`${principal}_alerta`) ? `${principal}_alerta` : principal;
      eventos.push({ entity: id, texto: `👀 Movimento: ${nome}`, camera });
    } else if (cam && s.state === "unavailable") {
      eventos.push({ entity: id, texto: `⚠️ A câmera ${nome} saiu do ar`, camera: null });
    } else if (cam && antes === "unavailable") {
      eventos.push({ entity: id, texto: `✅ A câmera ${nome} voltou`, camera: null });
    }
  }
  const hora = new Date(agora).toLocaleTimeString("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" });
  return eventos.map((e) => ({ ...e, texto: `${e.texto} · ${hora}` }));
}

if (typeof module !== "undefined") module.exports = { detectar };
