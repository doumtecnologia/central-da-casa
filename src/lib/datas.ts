export const FUSO = "America/Sao_Paulo";

const fmt = (opcoes: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("pt-BR", { timeZone: FUSO, ...opcoes });

const diaChave = (d: Date) =>
  fmt({ year: "numeric", month: "2-digit", day: "2-digit" }).format(d);

export function formatarQuando(iso: string) {
  return fmt({
    weekday: "short",
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

/** Pedaços de uma data para os selos de calendário: "18", "dez", "14:30", "hoje". */
export function partesData(iso: string, agora = new Date()) {
  const d = new Date(iso);
  const amanha = new Date(agora.getTime() + 86_400_000);
  // Até 6 dias: "Seg"; mais longe que isso o dia da semana fica ambíguo, então vai com a data: "Seg, 28/12".
  const longe = d.getTime() - agora.getTime() > 6 * 86_400_000;
  const relativo =
    diaChave(d) === diaChave(agora)
      ? "Hoje"
      : diaChave(d) === diaChave(amanha)
        ? "Amanhã"
        : fmt({ weekday: "short" }).format(d).replace(".", "") +
          (longe
            ? ", " + fmt({ day: "2-digit", month: "2-digit" }).format(d)
            : "");
  return {
    dia: fmt({ day: "2-digit" }).format(d),
    mes: fmt({ month: "short" }).format(d).replace(".", ""),
    hora: fmt({ hour: "2-digit", minute: "2-digit" }).format(d),
    relativo: relativo.charAt(0).toUpperCase() + relativo.slice(1),
  };
}

export function saudacao(agora = new Date()) {
  const h = Number(fmt({ hour: "2-digit", hour12: false }).format(agora));
  return h < 5
    ? "Boa noite"
    : h < 12
      ? "Bom dia"
      : h < 18
        ? "Boa tarde"
        : "Boa noite";
}

export function hojePorExtenso(agora = new Date()) {
  const t = fmt({ weekday: "long", day: "numeric", month: "long" }).format(
    agora,
  );
  return t.charAt(0).toUpperCase() + t.slice(1);
}

export const ROTULO_RECORRENCIA: Record<string, string> = {
  diaria: "todo dia",
  semanal: "toda semana",
  mensal: "todo mês",
};

/** Data (AAAA-MM-DD) de `n` dias atrás, para filtrar histórico. */
export function diasAtras(n: number) {
  return new Date(Date.now() - n * 86_400_000).toISOString().slice(0, 10);
}

/** Agora em ISO (fora do render, para o lint de pureza). */
export function agoraISO() {
  return new Date(Date.now()).toISOString();
}
