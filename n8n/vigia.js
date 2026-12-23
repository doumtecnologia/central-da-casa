// Coelho vigia: transforma mudanças do Home Assistant em avisos.
// Casa vazia (input_boolean.casa_vazia): todas as câmeras. Alarme da noite (input_boolean.alarme_noite): só as de fora,
// e o aviso vira alarme (sirene, Alexa, ligação se ninguém responder).
// detectar(estados, memoria, agora) → lista de { entity, texto, camera, alarme, local }. `memoria` é guardada entre execuções.

const TIPOS_SENSOR = ["motion", "occupancy", "moving", "presence", "door", "opening", "window", "garage_door", "vibration", "sound", "tamper"];
const INTERNAS = ["sala"]; // câmeras de dentro de casa: não vigiam com a família em casa
const INTERVALO_MIN_MS = 60_000; // no máximo um aviso por sensor por minuto
// Sol, sombra e vento podem deixar o sensor em "movimento" sem parar. Enquanto durar, olha de novo a cada 30 s
// (o Claude descarta sombra em silêncio); senão quem passasse nesse meio tempo não seria visto.
const REOLHAR_MS = 30_000;
// Detector de uma câmera sem imagem por 2 min com o vigia ligado: avisa (Wi-Fi caiu ou alguém mexeu nela).
const SEM_IMAGEM_MS = 120_000;

function detectar(estados, memoria, agora = Date.now()) {
  const por = Object.fromEntries(estados.map((s) => [s.entity_id, s]));
  const cameras = Object.keys(por).filter((e) => e.startsWith("camera."));
  const ligado = (id) => (por[id] ? por[id].state === "on" : false);
  const vazia = ligado("input_boolean.casa_vazia");
  const alarme = ligado("input_boolean.alarme_noite");
  const eventos = [];
  memoria.visto = memoria.visto || {};
  memoria.ultimoAviso = memoria.ultimoAviso || {};
  memoria.semImagem = memoria.semImagem || {};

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

  // Campainha (Allo): vale sempre, com ou sem modo ligado. Foto da entrada.
  const camp = por["input_boolean.campainha_tocou"];
  if (camp) {
    const antes = memoria.campainha;
    memoria.campainha = camp.state;
    if (antes === "off" && camp.state === "on") {
      const cam = cameras.includes("camera.entrada_alerta") ? "camera.entrada_alerta" : cameras.includes("camera.entrada") ? "camera.entrada" : null;
      eventos.push({ entity: "input_boolean.campainha_tocou", texto: "🔔 Tocaram a campainha", camera: cam, local: "entrada", campainha: true });
    }
  }

  for (const s of estados) {
    const id = s.entity_id;
    const sensor = id.startsWith("binary_sensor.") && TIPOS_SENSOR.includes((s.attributes || {}).device_class);
    const cam = id.startsWith("camera.");
    if (!sensor && !cam) continue;
    const antes = memoria.visto[id];
    memoria.visto[id] = s.state;
    const interna = INTERNAS.some((n) => id.includes(n));
    const vigiando = vazia || (alarme && !interna);
    if (sensor) {
      const ondeCam = id.replace("binary_sensor.", "").replace(/^movimento_/, "");
      const sem = memoria.semImagem[id];
      if (vigiando && s.state === "unavailable") {
        if (!sem) memoria.semImagem[id] = { desde: agora, avisou: false };
        else if (!sem.avisou && agora - sem.desde >= SEM_IMAGEM_MS) {
          sem.avisou = true;
          eventos.push({ entity: id, texto: `📵 <b>Câmera ${ondeCam === "entrada" ? "da entrada" : ondeCam === "fundo" ? "do fundo" : ondeCam} sem imagem há 2 minutos.</b>\nPode ser o Wi-Fi ou alguém mexendo nela.`, camera: null });
        }
      } else if (sem) {
        if (sem.avisou && vigiando) eventos.push({ entity: id, texto: `✅ A câmera ${ondeCam === "entrada" ? "da entrada" : ondeCam === "fundo" ? "do fundo" : ondeCam} voltou a ter imagem.`, camera: null });
        delete memoria.semImagem[id];
      }
    }
    const continua = sensor && s.state === "on" && antes === "on";
    if (!vigiando || antes === undefined || (antes === s.state && !continua)) continue;
    const nome = (s.attributes || {}).friendly_name || id;

    if (sensor && s.state === "on") {
      if (memoria.ultimoAviso[id] !== undefined && agora - memoria.ultimoAviso[id] < (continua ? REOLHAR_MS : INTERVALO_MIN_MS)) continue;
      memoria.ultimoAviso[id] = agora;
      const base = id.replace("binary_sensor.", "");
      // Foto: de preferência a câmera "_alerta" (vídeo leve, já aberto pelo detector), que sai bem mais rápido.
      const principal = cameras.filter((c) => !c.endsWith("_alerta")).find((c) => base.includes(c.replace("camera.", ""))) || null;
      const camera = principal && cameras.includes(`${principal}_alerta`) ? `${principal}_alerta` : principal;
      const local = principal ? principal.replace("camera.", "") : nome.replace(/^movimento\s+/i, "");
      // Duas câmeras ao mesmo tempo = um alarme só (sirene e insistência uma vez a cada 2 min).
      const repetido = memoria.ultimoAlarmeEm !== undefined && agora - memoria.ultimoAlarmeEm < 120_000;
      if (!vazia && alarme && !repetido) memoria.ultimoAlarmeEm = agora;
      if (!vazia && alarme)
        eventos.push({
          repetido,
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
  return eventos.map((e) => ({ alarme: false, repetido: false, local: null, modos: null, campainha: false, hora, ...e, texto: e.texto.replace(/(\n|$)/, ` · ${hora}$1`) }));
}

// ── Claude olhando a foto ────────────────────────────────────────────────────────
const MODELO_VISAO = "claude-haiku-5-5"; // ele pensa antes de responder: o limite de tokens precisa caber o raciocínio e o JSON
const ONDE = (local) => (local === "entrada" ? "na entrada" : local === "fundo" ? "no fundo" : local === "sala" ? "na sala" : local ? "em " + local : "em casa");

/** `imagens`: uma ou mais fotos em sequência ({ base64, mime }). O Claude escolhe a que mostra melhor o que aconteceu. */
function montarPedidoVisao(local, imagens, mime = "image/jpeg") {
  const lista = (Array.isArray(imagens) ? imagens : [{ base64: imagens, mime }]).filter((i) => i && i.base64).slice(0, 3);
  const conteudo = [];
  lista.forEach((img, i) => {
    if (lista.length > 1) conteudo.push({ type: "text", text: `Foto ${i + 1}:` });
    conteudo.push({ type: "image", source: { type: "base64", media_type: img.mime || "image/jpeg", data: img.base64 } });
  });
  conteudo.push({
    type: "text",
    text:
      `${lista.length > 1 ? `São ${lista.length} fotos seguidas (1,5 s entre elas)` : "Foto"} de câmera de segurança (${ONDE(local)}) de uma casa no Brasil, tiradas porque houve movimento. ` +
      'Responda só com JSON, sem mais nada: {"melhor":N,"categoria":"pessoa|animal|veiculo|tampada|nada|incerto","descricao":"uma frase curta em português do Brasil dizendo o que aparece"}. ' +
      '"melhor" é o número da foto em que se vê melhor a pessoa, o animal ou o veículo (1 se só houver uma). ' +
      'Use "tampada" se a câmera parecer coberta, virada para a parede, com algo na frente da lente ou com a imagem toda preta de repente. ' +
      'Use "nada" quando só houver sombra, luz, chuva, folhas ou árvore mexendo em todas. Use "incerto" se estiverem escuras ou borradas demais para saber. ' +
      "Não identifique pessoas pelo nome nem tente adivinhar quem são.",
  });
  return { model: MODELO_VISAO, max_tokens: 2000, messages: [{ role: "user", content: conteudo }] };
}

function lerVisao(resposta) {
  const texto = ((resposta && resposta.content) || []).filter((b) => b && b.type === "text").map((b) => b.text).join("");
  const m = /\{[\s\S]*\}/.exec(texto);
  try {
    const j = JSON.parse(m ? m[0] : "");
    const categoria = ["pessoa", "animal", "veiculo", "tampada", "nada", "incerto"].includes(j.categoria) ? j.categoria : "incerto";
    const descricao = String(j.descricao || "").replace(/\s+/g, " ").trim().slice(0, 200);
    const melhor = Number.isInteger(j.melhor) && j.melhor >= 1 && j.melhor <= 3 ? j.melhor : 1;
    return { categoria, descricao, melhor };
  } catch {
    return { categoria: "incerto", descricao: "", melhor: 0, falhou: true };
  }
}

/** Texto final do aviso e se o alarme deve tocar a sirene. `visao` pode faltar (sem foto ou erro). */
function compor(ev, visao, visita) {
  const esc = (t) => String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const v = visao || { categoria: "incerto", descricao: "" };
  const olhar = v.descricao ? `\n🧠 ${esc(v.descricao.charAt(0).toUpperCase() + v.descricao.slice(1))}` : "";
  const quem = visita ? `\n👋 Provavelmente: ${esc(visita)}, visita combinada.` : "";
  if (!ev.local) return { texto: ev.texto, soar: !!ev.alarme };
  if (ev.campainha) return { soar: false, texto: `🔔 <b>Tocaram a campainha</b> · ${ev.hora}${olhar}${quem}` };
  // Sombra, luz, folhas: fica só no painel, sem mensagem.
  if (v.categoria === "nada" && !v.falhou) return { soar: false, silencioso: true, texto: `Movimento ${ONDE(ev.local)} sem nada à vista · ${ev.hora}` };
  const falha = v.falhou && visao ? "\n⚠️ Não consegui analisar a foto." : "";
  if (ev.alarme) {
    const soar = ["pessoa", "veiculo", "tampada", "incerto"].includes(v.categoria);
    const oque = v.categoria === "veiculo" ? "veículo" : v.categoria === "pessoa" ? "pessoa" : v.categoria === "tampada" ? "câmera tampada" : "movimento";
    if (soar && ev.repetido)
      return { soar, texto: `🚨 <b>ALARME: ${oque} ${ONDE(ev.local)}</b> · ${ev.hora}${olhar}${quem}${falha}\nMesmo alarme de agora há pouco (a sirene já tocou).` };
    if (!soar)
      return {
        soar,
        texto: `🌙 Alarme: movimento ${ONDE(ev.local)} · ${ev.hora}${olhar}\nParece ${v.categoria === "animal" ? "só um animal" : "nada demais"}, então não toquei a sirene.`,
      };
    return {
      soar,
      texto: `🚨 <b>ALARME: ${oque} ${ONDE(ev.local)}</b> · ${ev.hora}${olhar}${quem}${falha}\nResponda <b>ok</b> se estiver tudo bem. Sem resposta, a sirene toca de novo a cada 2 minutos.`,
    };
  }
  const titulo = v.categoria === "tampada" ? "⚠️ Câmera tampada" : v.categoria === "pessoa" ? "Pessoa" : v.categoria === "veiculo" ? "Veículo" : v.categoria === "animal" ? "Animal" : "Movimento";
  return { soar: false, texto: `👀 ${titulo} ${ONDE(ev.local)} · ${ev.hora}${olhar}${quem}${falha}` };
}

if (typeof module !== "undefined") module.exports = { detectar, montarPedidoVisao, lerVisao, compor };
