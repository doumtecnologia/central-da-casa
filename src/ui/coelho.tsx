import { brl, diasAte, hojeISO, type Conta } from "@/ui/telas-casa";
export { MarcaCoelho } from "@/ui/marca";

type Estado = "paga" | "atrasada" | "logo" | "aberta" | "prevista";
function estado(c: Conta): Estado {
  if (c.status === "paga") return "paga";
  if (c.prevista) return "prevista";
  const n = diasAte(c.vencimento);
  if (n < 0) return "atrasada";
  if (n <= 3) return "logo";
  return "aberta";
}
const COR: Record<Estado, string> = {
  paga: "var(--ok)",
  atrasada: "var(--alerta)",
  logo: "var(--ouro)",
  aberta: "var(--tinta)",
  prevista: "var(--suave)",
};

const NOMES_MES = [
  "janeiro",
  "fevereiro",
  "março",
  "abril",
  "maio",
  "junho",
  "julho",
  "agosto",
  "setembro",
  "outubro",
  "novembro",
  "dezembro",
];
const ROMANOS: Record<number, string> = {
  1: "I",
  5: "V",
  10: "X",
  15: "XV",
  20: "XX",
  25: "XXV",
};

/**
 * Relógio do mês: o mostrador é o mês (um traço por dia), o ponteiro aponta para hoje
 * e cada conta é uma pedra na borda, no dia em que vence, do tamanho do valor.
 */
export function RelogioDoMes({ contas }: { contas: Conta[] }) {
  const hoje = hojeISO();
  const [a, m, d] = hoje.split("-").map(Number);
  const mes = hoje.slice(0, 7);
  const dias = new Date(Date.UTC(a, m, 0)).getUTCDate();
  const doMes = contas.filter(
    (c) => c.status !== "cancelada" && c.vencimento.slice(0, 7) === mes,
  );
  const aPagar = doMes
    .filter((c) => c.status === "aberta")
    .reduce((t, c) => t + (c.valor ?? 0), 0);
  const pago = doMes
    .filter((c) => c.status === "paga")
    .reduce((t, c) => t + (c.valor ?? 0), 0);
  const proxima = contas
    .filter(
      (c) => c.status === "aberta" && !c.prevista && diasAte(c.vencimento) >= 0,
    )
    .sort((x, y) => x.vencimento.localeCompare(y.vencimento))[0];
  const maior = Math.max(1, ...doMes.map((c) => c.valor ?? 0));

  const C = 170;
  const R = 118;
  const ang = (dia: number) => ((dia - 1) / dias) * 2 * Math.PI - Math.PI / 2;
  const pt = (dia: number, r: number) =>
    [C + r * Math.cos(ang(dia)), C + 10 + r * Math.sin(ang(dia))] as const;
  const [hx, hy] = pt(d, R - 34);
  const progresso = pago + aPagar ? pago / (pago + aPagar) : 0;
  const arco = 2 * Math.PI * (R + 22);

  return (
    <figure className="flex flex-col items-center">
      <svg
        viewBox="0 0 340 350"
        className="w-full max-w-[340px]"
        role="img"
        aria-label={`Relógio do mês: ${brl(aPagar)} a pagar, ${brl(pago)} pagos`}
      >
        {/* argola e coroa */}
        <circle
          cx={C}
          cy={18}
          r={9}
          fill="none"
          stroke="var(--ouro)"
          strokeWidth={4}
        />
        <rect
          x={C - 10}
          y={24}
          width={20}
          height={12}
          rx={3}
          fill="var(--ouro)"
        />
        {/* caixa do relógio */}
        <circle cx={C} cy={C + 10} r={R + 30} fill="var(--ouro)" />
        <circle cx={C} cy={C + 10} r={R + 24} fill="var(--cartao)" />
        {/* quanto do mês já foi pago: anel verde por dentro da caixa */}
        <circle
          cx={C}
          cy={C + 10}
          r={R + 22}
          fill="none"
          stroke="var(--cartao-2)"
          strokeWidth={4}
        />
        <circle
          cx={C}
          cy={C + 10}
          r={R + 22}
          fill="none"
          stroke="var(--ok)"
          strokeWidth={4}
          strokeDasharray={`${arco * progresso} ${arco}`}
          transform={`rotate(-90 ${C} ${C + 10})`}
          strokeLinecap="round"
        />
        {/* traço de cada dia */}
        {Array.from({ length: dias }, (_, i) => i + 1).map((dia) => {
          const forte = dia in ROMANOS;
          const [x1, y1] = pt(dia, R);
          const [x2, y2] = pt(dia, R - (forte ? 12 : 6));
          return (
            <line
              key={dia}
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke={dia < d ? "var(--suave)" : "var(--tinta)"}
              strokeOpacity={dia < d ? 0.45 : 1}
              strokeWidth={forte ? 2 : 1}
            />
          );
        })}
        {Object.entries(ROMANOS).map(([dia, r]) => {
          const [x, y] = pt(Number(dia), R - 26);
          return (
            <text
              key={dia}
              x={x}
              y={y + 5}
              textAnchor="middle"
              fontFamily="var(--font-conto)"
              fontSize={15}
              fill="var(--suave)"
            >
              {r}
            </text>
          );
        })}
        {/* contas na borda */}
        {doMes.map((c) => {
          const dia = Number(c.vencimento.slice(8, 10));
          const [x, y] = pt(dia, R + 10);
          const e = estado(c);
          const raio = 4 + ((c.valor ?? 0) / maior) * 7;
          return (
            <g key={c.id}>
              <title>{`${c.descricao}: ${brl(c.valor)}, dia ${dia}`}</title>
              <circle
                cx={x}
                cy={y}
                r={raio}
                fill={e === "prevista" ? "var(--cartao)" : COR[e]}
                stroke={COR[e]}
                strokeWidth={e === "prevista" ? 1.5 : 0}
                strokeDasharray={e === "prevista" ? "2 2" : undefined}
              />
            </g>
          );
        })}
        {/* ponteiro de hoje */}
        <line
          x1={C}
          y1={C + 10}
          x2={hx}
          y2={hy}
          stroke="var(--alerta)"
          strokeWidth={3}
          strokeLinecap="round"
        />
        <circle cx={C} cy={C + 10} r={6} fill="var(--alerta)" />
        <circle cx={C} cy={C + 10} r={2.5} fill="var(--cartao)" />
        {/* centro: o mês, em letra de conto */}
        <text
          x={C}
          y={C - 22}
          textAnchor="middle"
          fontFamily="var(--font-conto)"
          fontStyle="italic"
          fontSize={20}
          fill="var(--suave)"
        >
          {NOMES_MES[m - 1]}
        </text>
      </svg>
      <figcaption className="mt-2 w-full text-center">
        <span className="block text-[12px] text-suave">a pagar no mês</span>
        <span className="block font-[family-name:var(--font-conto)] text-[34px] leading-tight">
          {brl(aPagar)}
        </span>
        <span className="block text-[13px] text-ok">{brl(pago)} já pagos</span>
        <span className="mt-2 block border-t border-borda pt-2 text-[13px] text-suave">
          {proxima ? (
            <>
              Próxima:{" "}
              <strong className="font-semibold text-tinta">
                {proxima.descricao}
              </strong>
              ,{" "}
              {diasAte(proxima.vencimento) === 0
                ? "vence hoje"
                : diasAte(proxima.vencimento) === 1
                  ? "amanhã"
                  : `em ${diasAte(proxima.vencimento)} dias`}
            </>
          ) : (
            "Nenhuma conta à frente."
          )}
        </span>
      </figcaption>
    </figure>
  );
}

/** Frase do Coelho no topo do dia, conforme a pressa. */
export function fraseDoCoelho(contas: Conta[]) {
  const abertas = contas.filter((c) => c.status === "aberta" && !c.prevista);
  const atrasadas = abertas.filter((c) => diasAte(c.vencimento) < 0).length;
  const hoje = abertas.filter((c) => diasAte(c.vencimento) === 0).length;
  const logo = abertas.filter(
    (c) => diasAte(c.vencimento) > 0 && diasAte(c.vencimento) <= 3,
  ).length;
  if (atrasadas)
    return {
      texto:
        atrasadas === 1
          ? "Ai, ai! Uma conta já passou da hora!"
          : `Ai, ai! ${atrasadas} contas já passaram da hora!`,
      detalhe: "Paga e me manda o comprovante no Telegram, que eu dou baixa.",
      tom: "text-alerta",
      pose: "correndo" as const,
    };
  if (hoje)
    return {
      texto:
        hoje === 1
          ? "Depressa! Uma conta vence hoje."
          : `Depressa! ${hoje} contas vencem hoje.`,
      detalhe: "Ainda dá tempo, o relógio está do nosso lado.",
      tom: "text-atencao",
      pose: "relogio" as const,
    };
  if (logo)
    return {
      texto:
        logo === 1
          ? "Uma conta vence nos próximos dias."
          : `${logo} contas vencem nos próximos dias.`,
      detalhe: "Estou de olho no relógio por vocês.",
      tom: "text-atencao",
      pose: "relogio" as const,
    };
  return {
    texto: "Tudo em dia. Dá tempo de um chá!",
    detalhe: "Nenhuma conta apertando. Aproveitem.",
    tom: "text-ok",
    pose: "cha" as const,
  };
}

/** Data AAAA-MM-DD de hoje, para quem só importa este módulo. */
export { hojeISO };
