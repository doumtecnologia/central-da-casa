// Central da Casa — interpretador de mensagens do WhatsApp (pt-BR).
// Função pura: recebe o texto e o "agora", devolve uma ação estruturada.
// O mesmo código roda no nó Code do n8n (fluxo whatsapp-entrada) e nos testes (node n8n/interpretar.test.js).

const OFFSET_H = -3; // Brasília, sem horário de verão

/** Minúsculas e sem acento, preservando o tamanho da string (os índices batem com o original). */
function normal(s) {
  return s
    .split("")
    .map((c) => c.toLowerCase().normalize("NFD")[0])
    .join("");
}

const DIAS_SEMANA = ["domingo", "segunda", "terca", "quarta", "quinta", "sexta", "sabado"];
const NUMEROS = { um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, meia: 0.5 };

function limpar(s) {
  return s
    .replace(/\s+/g, " ")
    .replace(/^[\s,:;.\-–—]+|[\s,:;.!?\-–—]+$/g, "")
    .trim();
}

function capitalizar(s) {
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
}

/* ───────────── Contas ───────────── */

/** "conta de luz 230 vence dia 25", "boleto da escola R$ 1.850,00 dia 10/01 todo mês". Sem vencimento: null (o Claude tenta). */
function lerConta(original, n, agora) {
  if (!/^(?:a |o )?(?:conta|boleto|fatura|mensalidade|parcela)\b/.test(n)) return null;
  const local = new Date(agora.getTime() + OFFSET_H * 3600_000);
  let txt = original;
  let nn = n;
  const tirar = (m) => {
    txt = txt.slice(0, m.index) + " ".repeat(m[0].length) + txt.slice(m.index + m[0].length);
    nn = nn.slice(0, m.index) + " ".repeat(m[0].length) + nn.slice(m.index + m[0].length);
  };
  let m;
  const recorrente = Boolean((m = /\b(?:todo mes|todos os meses|mensal(?:mente)?)\b/.exec(nn)) && (tirar(m), true));

  let dia = null;
  let mes = null;
  if ((m = /\b(?:(?:que\s+)?vence(?:\s+(?:no|em))?|vencimento(?:\s+(?:no|em))?|venc\.?|para|pra|no|em)?\s*(?:o\s+)?dia\s+(\d{1,2})(?:\/(\d{1,2}))?\b/.exec(nn)) ||
      (m = /\b(?:(?:que\s+)?vence(?:\s+(?:no|em))?|vencimento|para|pra|em)?\s*(\d{1,2})\/(\d{1,2})(?:\/\d{2,4})?\b/.exec(nn))) {
    dia = Number(m[1]);
    mes = m[2] ? Number(m[2]) - 1 : null;
    tirar(m);
  } else if ((m = /\b(?:(?:que\s+)?vence\s+)?(hoje|amanha)\b/.exec(nn))) {
    const d = new Date(local.getTime() + (m[1] === "amanha" ? 86_400_000 : 0));
    dia = d.getUTCDate();
    mes = d.getUTCMonth();
    tirar(m);
  }
  if (!dia || dia > 31 || (mes !== null && mes > 11)) return null;

  let ano = local.getUTCFullYear();
  if (mes === null) {
    mes = local.getUTCMonth();
    if (dia < local.getUTCDate()) mes += 1;
  } else if (mes < local.getUTCMonth() - 1) ano += 1; // "10/01" em dezembro é janeiro do ano que vem
  const venc = new Date(Date.UTC(ano, mes, dia));
  const vencimento = venc.toISOString().slice(0, 10);

  let valor = null;
  if ((m = /(?:r\$\s*)?\b(\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?|\d+(?:[.,]\d{1,2})?)\b(?:\s*(?:reais|real|conto))?/.exec(nn))) {
    let v = m[1];
    v = /,\d{1,2}$/.test(v) ? v.replace(/\./g, "").replace(",", ".") : /\.\d{3}$/.test(v) ? v.replace(/\./g, "") : v.replace(",", ".");
    valor = Number(v);
    tirar(m);
  }
  const descricao = capitalizar(
    limpar(txt.replace(/\b(?:de|no valor de|valor|r\$|vence|vencimento|que|para|pra)\s*$/i, "").replace(/\s+(?:de|no valor de|valor|que|r\$)(?=\s*$)/i, "")),
  );
  if (!descricao) return null;
  return { tipo: "conta", descricao, valor, vencimento, recorrente };
}

/* ───────────── Datas ───────────── */

/** Lê data/hora/recorrência de um texto. Devolve { quando, recorrencia, resto } ou { erro }. */
function lerQuando(original, agora) {
  let txt = original;
  let n = normal(txt);
  const tirar = (m) => {
    // apaga o trecho casado no original e no normalizado, mantendo os índices alinhados
    const ini = m.index;
    const fim = m.index + m[0].length;
    txt = txt.slice(0, ini) + " ".repeat(fim - ini) + txt.slice(fim);
    n = n.slice(0, ini) + " ".repeat(fim - ini) + n.slice(fim);
  };

  // "agora" local como campos UTC (facilita a conta)
  const local = new Date(agora.getTime() + OFFSET_H * 3600_000);
  let ano = local.getUTCFullYear();
  let mes = local.getUTCMonth();
  let dia = local.getUTCDate();
  let hora = null;
  let minuto = 0;
  let temData = false;
  let recorrencia = null;
  let m;

  // Daqui a X minutos/horas/dias
  if ((m = /\b(?:em|daqui(?: a)?|dentro de)\s+(\d+|uma?|duas|dois|tres|quatro|cinco|meia)\s*(minutos?|min|horas?|h|dias?)\b/.exec(n))) {
    const qtd = /\d/.test(m[1]) ? Number(m[1]) : NUMEROS[m[1]];
    const ms = m[2].startsWith("min") ? 60_000 : m[2].startsWith("h") ? 3_600_000 : 86_400_000;
    tirar(m);
    const alvo = new Date(agora.getTime() + qtd * ms);
    return { quando: alvo.toISOString(), recorrencia: null, resto: txt };
  }

  // Recorrência
  if ((m = /\btodo (?:o )?dia (\d{1,2})\b/.exec(n))) {
    recorrencia = "mensal";
    dia = Number(m[1]);
    temData = true;
    if (dia < local.getUTCDate()) mes += 1;
    tirar(m);
  } else if ((m = /\btod[ao]s? (?:[ao]s? )?(segunda|terca|quarta|quinta|sexta|sabado|domingo)s?(?:[ -]feiras?)?\b/.exec(n))) {
    recorrencia = "semanal";
    const alvo = DIAS_SEMANA.indexOf(m[1]);
    dia += (alvo - local.getUTCDay() + 7) % 7;
    temData = true;
    tirar(m);
  } else if ((m = /\btodos? (?:os )?dias?\b/.exec(n))) {
    recorrencia = "diaria";
    tirar(m);
  } else if ((m = /\btoda (?:a )?semana\b/.exec(n))) {
    recorrencia = "semanal";
    tirar(m);
  } else if ((m = /\btodo (?:o )?mes\b/.exec(n))) {
    recorrencia = "mensal";
    tirar(m);
  }

  // Dia
  if (!temData) {
    if ((m = /\bdepois de amanha\b/.exec(n))) {
      dia += 2;
      temData = true;
      tirar(m);
    } else if ((m = /\bamanha\b/.exec(n))) {
      dia += 1;
      temData = true;
      tirar(m);
    } else if ((m = /\bhoje\b/.exec(n))) {
      temData = true;
      tirar(m);
    } else if ((m = /\b(?:(?:n[ao]|na proxima|no proximo|nessa|nesse|nesta|neste)\s+)?(segunda|terca|quarta|quinta|sexta|sabado|domingo)(?:[ -]feira)?\b/.exec(n))) {
      const alvo = DIAS_SEMANA.indexOf(m[1]);
      dia += (alvo - local.getUTCDay() + 7) % 7 || 7;
      temData = true;
      tirar(m);
    } else if ((m = /\b(?:(?:n?o )?dia\s+)?(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/.exec(n))) {
      dia = Number(m[1]);
      mes = Number(m[2]) - 1;
      if (m[3]) ano = Number(m[3].length === 2 ? "20" + m[3] : m[3]);
      else if (mes < local.getUTCMonth() || (mes === local.getUTCMonth() && dia < local.getUTCDate())) ano += 1;
      temData = true;
      tirar(m);
    } else if ((m = /\b(?:n?o )?dia\s+(\d{1,2})\b/.exec(n))) {
      dia = Number(m[1]);
      if (dia < local.getUTCDate()) mes += 1;
      temData = true;
      tirar(m);
    }
  }

  // Hora
  if ((m = /\b(?:(?:a|as|ao|para as|pras)\s+)?meio[ -]dia\b/.exec(n))) {
    hora = 12;
    tirar(m);
  } else if ((m = /\b(?:(?:a|as|ao|para as|pras|pra|por volta das)\s+)?(\d{1,2})\s*(?:h|:|hs|horas?)\s*(\d{2})?\b(?:\s*(?:min)?)?(?:\s+(?:da|de)\s+(manha|tarde|noite|madrugada))?/.exec(n))) {
    hora = Number(m[1]);
    minuto = m[2] ? Number(m[2]) : 0;
    if ((m[3] === "tarde" || m[3] === "noite") && hora < 12) hora += 12;
    tirar(m);
  } else if ((m = /\b(?:a|as|pras)\s+(\d{1,2})\b(?:\s+(?:da|de)\s+(manha|tarde|noite))?/.exec(n))) {
    hora = Number(m[1]);
    if ((m[2] === "tarde" || m[2] === "noite") && hora < 12) hora += 12;
    tirar(m);
  }
  // Período sem hora exata
  if ((m = /\b(?:de|pela|a|na)\s+(manha|tarde|noite)\b/.exec(n))) {
    if (hora === null) hora = { manha: 9, tarde: 15, noite: 20 }[m[1]];
    tirar(m);
  }

  if (hora === null && !temData && !recorrencia) return { erro: "sem_data", resto: txt };
  if (hora === null) hora = 9; // só o dia: avisa de manhã
  if (hora > 23 || minuto > 59) return { erro: "hora_invalida", resto: txt };

  let alvo = Date.UTC(ano, mes, dia, hora, minuto) - OFFSET_H * 3600_000;
  if (alvo <= agora.getTime()) {
    if (!temData) alvo += 86_400_000; // "às 8h" que já passou hoje = amanhã
    else if (recorrencia === "semanal") alvo += 7 * 86_400_000;
    else if (recorrencia === "mensal") {
      const d = new Date(alvo);
      alvo = Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate(), d.getUTCHours(), d.getUTCMinutes());
    } else return { erro: "passado", resto: txt };
  }
  return { quando: new Date(alvo).toISOString(), recorrencia, resto: txt };
}

/* ───────────── Listas ───────────── */

function separarItens(s) {
  return s
    .split(/\s*,\s*|\s+e\s+/i)
    .map((x) => limpar(x.replace(/^(?:o|a|os|as|um|uma|uns|umas|mais)\s+/i, "")))
    .filter(Boolean)
    .map((x) => {
      const q = /^(\d+(?:[.,]\d+)?\s*(?:kg|g|l|ml|un|dz|cx|pct|pacotes?|latas?|caixas?)?)\s+(?:de\s+)?(.+)$/i.exec(x);
      return q ? { texto: q[2], quantidade: q[1] } : { texto: x, quantidade: null };
    });
}

function nomeLista(s) {
  const x = limpar(
    normal(s)
      .replace(/^(?:a\s+)?listas?\s*/, "")
      .replace(/^(?:d[oa]s?|de)\s+/, "")
      .replace(/\?$/, ""),
  );
  if (!x) return null;
  if (/^(super)?mercado|compras?$/.test(x)) return "mercado";
  return x;
}

/* ───────────── Interpretação ───────────── */

function interpretar(texto, agora = new Date()) {
  const original = limpar(String(texto || ""));
  const n = normal(original);
  let m;

  if (!original) return { tipo: "vazio" };

  if (/^(oi|ola|ajuda|menu|help|comandos|\?|bom dia|boa tarde|boa noite|e ai)\b[\s!?.]*$/.test(n)) return { tipo: "ajuda" };

  // Visitas: "visitas" lista; "cancela a visita da diarista". Marcar ("a diarista vem quinta das 8 às 12") fica com o Claude.
  if (/^(?:as |ver |quais )?visitas(?: marcadas| combinadas)?\??$/.test(n)) return { tipo: "ver_visitas" };
  if ((m = /^(?:cancela|cancelar|apaga|apagar|tira|tirar)\s+(?:a\s+)?visita(?:\s+d[aoe]s?\s+(.+))?$/.exec(n)))
    return { tipo: "cancelar_visita", busca: m[1] ? limpar(original.slice(n.indexOf(m[1]))) : null };

  // Alarme da noite: "liga o alarme", "desliga o alarme"; "sim"/"não" respondem a pergunta das 20h; "ok" depois de um disparo.
  if (/^(?:liga|ligar|ativa|ativar|arma|armar)\s+(?:o\s+)?alarme\b/.test(n)) return { tipo: "alarme", ligar: true };
  if (/^(?:desliga|desligar|desativa|desativar|desarma|desarmar)\s+(?:o\s+)?alarme\b/.test(n)) return { tipo: "alarme", ligar: false };
  if (/^(?:sim|s|pode|pode sim|claro|isso|bora|quero|liga sim)[\s!.]*$/.test(n)) return { tipo: "sim_nao", sim: true };
  if (/^(?:nao|n|hoje nao|nao precisa|nem precisa|dispenso)[\s!.]*$/.test(n)) return { tipo: "sim_nao", sim: false };
  if (/^(?:ok|okay|tudo bem|ta tudo bem|tudo certo|vi|visto|to vendo|estou vendo|falso alarme|sou eu|era eu|e eu|fui eu)[\s!.]*$/.test(n)) return { tipo: "visto" };

  // Modo casa vazia: "saímos", "estamos fora", "modo viagem" liga; "voltamos", "chegamos" desliga.
  if (/^(?:ja\s+)?(?:(?:liga|ligar|ativa|ativar|inicia|iniciar|entra|entrar)\s+(?:no\s+|o\s+)?)?modo\s+(?:viagem|casa vazia|ferias|fora|vigia)\b/.test(n) ||
      /^(?:ja\s+)?(?:saimos|sai de casa|saimos de casa|estamos fora|to fora|tamos fora|vamos viajar|viajamos|fomos viajar)\b/.test(n))
    return { tipo: "modo_casa", ligar: true };
  if (/^(?:ja\s+)?(?:voltamos|chegamos|cheguei|voltei|estamos em casa|to em casa|ja estou em casa|(?:desliga|desligar|desativa|desativar|sai|sair|encerra|encerrar)\s+(?:do\s+|o\s+)?modo\s+(?:viagem|casa vazia|ferias|fora|vigia))\b/.test(n))
    return { tipo: "modo_casa", ligar: false };

  // Casa conectada: "liga o ar", "desliga a TV da sala", "abaixa o volume". Vai para a Alexa como texto.
  if (
    /^(?:alexa,?\s+)?(?:liga|ligar|desliga|desligar|acende|acender|apaga|apagar|aumenta|aumentar|abaixa|abaixar|diminui|diminuir|muda|mudar|coloca|colocar|poe|pausa|pausar|para de tocar)\s+(?:o |a |os |as )?(?:ar\b|ar[- ]condicionado|tv\b|televisao|luz|luzes|lampada|abajur|ventilador|som\b|volume|tomada|cafeteira|canal|temperatura)/.test(n)
  )
  {
    // Com hora ("liga o ar às 22h", "desliga a TV daqui 1 hora", "todo dia às 18h") vira ação agendada.
    const base = limpar(original.replace(/^alexa,?\s+/i, ""));
    const ajustar = (t) => limpar(t).toLowerCase().replace(/\bar[- ]condicionado\b/g, "ar").replace(/[\s,.!]*(?:por favor)?[\s,.!]*$/, "");
    const lido = lerQuando(base, agora);
    if (lido.erro === "passado" || lido.erro === "hora_invalida") return { tipo: "lembrete_incompleto", motivo: lido.erro, texto: ajustar(lido.resto) };
    if (lido.quando) return { tipo: "casa", comando: ajustar(lido.resto), quando: lido.quando, recorrencia: lido.recorrencia };
    return { tipo: "casa", comando: ajustar(base) };
  }

  if (/^(?:meus |nossos |os |ver )?(?:lembretes|agenda)\??$/.test(n) || /\bo que (?:tem|temos) (?:na agenda|de lembretes?)\b/.test(n))
    return { tipo: "ver_lembretes" };

  if ((m = /^(?:cancela|cancelar|apaga|apagar|remove|remover|exclui|excluir)\s+(?:o\s+)?(?:ultimo\s+)?lembrete(?:\s+(?:de|do|da|sobre)\s+(.+))?$/.exec(n)))
    return { tipo: "cancelar_lembrete", busca: m[1] ? limpar(original.slice(n.indexOf(m[1]))) : null };

  // Lembrete: "me lembra amanhã às 8h de pagar a luz", "lembra a gente sexta de levar o lixo"
  if ((m = /\b(?:me\s+)?(?:lembr(?:a|e|ar|ete)(?:-me)?|avisa|avise)\b/.exec(n))) {
    let quem = "eu";
    let resto = original;
    const depois = n.slice(m.index + m[0].length);
    const q = /^\s+(?:a gente|nos dois|nos|todo mundo|todos|a casa|geral|o pessoal)\b/.exec(depois);
    const nome = /^\s+(?:[ao]\s+)([a-z]+)\b/.exec(depois);
    let fim = m.index + m[0].length;
    if (/^me\b/.test(n.slice(m.index)) || /-me$/.test(m[0])) quem = "eu";
    else if (q) {
      quem = "todos";
      fim += q[0].length;
    } else if (nome && !["gente"].includes(nome[1])) {
      quem = nome[1];
      fim += nome[0].length;
    }
    resto = original.slice(0, m.index) + " " + original.slice(fim);
    const lido = lerQuando(resto, agora);
    const oque = capitalizar(
      limpar(
        (lido.resto || resto)
          .replace(/^\s*(?:lembrete|por favor)\b\s*:?/i, "")
          .replace(/^\s*(?:de|que|pra|para|do|da|:)\s+/i, "")
          .replace(/^\s*(?:de|que|pra|para)\s+/i, ""),
      ),
    );
    if (lido.erro) return { tipo: "lembrete_incompleto", motivo: lido.erro, texto: oque };
    if (!oque) return { tipo: "lembrete_incompleto", motivo: "sem_texto" };
    return { tipo: "lembrete", texto: oque, quando: lido.quando, recorrencia: lido.recorrencia, para: quem };
  }

  // Finanças: "finanças", "saldo do mês", "como estão as finanças?"
  if (/^(?:as |nossas |minhas |ver |o )?(?:financas|saldo|caixa|resumo financeiro)(?:\s+(?:do mes|da casa|de hoje))?\??$/.test(n) ||
      /\bcomo (?:esta|estao|ta|tao|anda|andam) (?:as |nossas |o )?(?:financas|dinheiro|caixa|saldo)\b/.test(n))
    return { tipo: "ver_financas" };
  // Recebimento: "recebi o aluguel da casa da vila", "caiu o aluguel da sala"
  if ((m = /^(?:ja\s+)?(?:recebi|recebemos|caiu|entrou)\s+(?:o |a )?((?:aluguel|salario|pagamento|freela|pix).*?)[.!]*$/.exec(n))) {
    const ini = n.indexOf(m[1]);
    return { tipo: "receber", busca: limpar(original.slice(ini, ini + m[1].length)) };
  }

  // Contas: "contas", "paguei a luz", "conta de luz 230 vence dia 25"
  if (/^(?:minhas |nossas |as |ver )?contas(?:\s+(?:a pagar|em aberto|do mes|da casa))?\??$/.test(n) || /\bo que (?:tem|temos|falta) (?:pra|para|a) pagar\b/.test(n))
    return { tipo: "ver_contas" };
  if ((m = /^(?:ja\s+)?(?:paguei|pagamos|quitei|quitamos)\s+(?:a |o |as |os )?(?:conta |boleto |fatura |mensalidade )?(?:d[aoe]s?\s+)?(.+?)$/.exec(n)) ||
      (m = /^(?:a\s+)?(?:conta|boleto|fatura|mensalidade)\s+(?:d[aoe]s?\s+)?(.+?)\s+(?:esta\s+|ta\s+|foi\s+)?(?:paga|pago|quitada|quitado)$/.exec(n))) {
    const busca = limpar(original.slice(n.indexOf(m[1]), n.indexOf(m[1]) + m[1].length));
    return { tipo: "pagar_conta", busca: /^(?:conta|boleto|ela|ele)$/i.test(busca) ? null : busca };
  }
  {
    const conta = lerConta(original, n, agora);
    if (conta) return conta;
  }

  // Riscar: "comprei leite", "tira o pão da lista"
  if ((m = /^(?:ja\s+)?(?:comprei|compramos|comprado|peguei|pegamos|tira|tirar|risca|riscar|remove|remover)\s+(.+?)(?:\s+d[ao]s?\s+lista.*)?$/.exec(n))) {
    const ini = n.indexOf(m[1]);
    return { tipo: "concluir", itens: separarItens(original.slice(ini, ini + m[1].length)).map((i) => i.texto) };
  }

  // Adicionar: "põe leite e pão na lista do mercado", "acabou o café", "falta pomada na farmácia"
  if ((m = /^(?:poe|por|coloca|colocar|coloque|adiciona|adicionar|adicione|add|inclui|incluir|anota|anotar|bota|botar|falta|faltou|faltando|acabou|acabaram|precisa de|precisamos de|comprar)\s+(.+)$/.exec(n))) {
    const ini = n.indexOf(m[1], m.index + 1);
    let corpo = original.slice(ini);
    let lista = null;
    const nc = normal(corpo);
    const sep = /\s+(?:n[ao]s?|para a|pra)\s+((?:lista\s*)?(?:d[ao]s?\s+)?[^,]+)$/.exec(nc);
    if (sep) {
      lista = nomeLista(sep[1]);
      corpo = corpo.slice(0, sep.index);
    }
    const itens = separarItens(corpo);
    if (itens.length) return { tipo: "adicionar", lista, itens };
  }

  // Ver lista: "lista do mercado", "o que falta na farmácia?", "mercado?"
  if ((m = /^(?:ver\s+)?(?:a\s+)?listas?(?:\s+(.+))?\??$/.exec(n)) || (m = /\bo que (?:tem|falta|temos)\s+n[ao]s?\s+(.+?)\??$/.exec(n)))
    return { tipo: "ver_lista", lista: m[1] ? nomeLista(m[1]) : null };
  if ((m = /^(mercado|supermercado|farmacia|casa|compras)\s*\??$/.exec(n))) return { tipo: "ver_lista", lista: nomeLista(m[1]) };

  return { tipo: "desconhecido" };
}

if (typeof module !== "undefined") module.exports = { interpretar, normal };
