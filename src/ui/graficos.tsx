import { brl, diasAte, hojeISO, type Conta } from "@/ui/telas-casa";

const MESES = [
  "jan",
  "fev",
  "mar",
  "abr",
  "mai",
  "jun",
  "jul",
  "ago",
  "set",
  "out",
  "nov",
  "dez",
];
const compacto = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 0 });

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
  logo: "var(--atencao)",
  aberta: "var(--tinta)",
  prevista: "var(--suave)",
};
const ROTULO: Record<Estado, string> = {
  paga: "paga",
  atrasada: "atrasada",
  logo: "vence em até 3 dias",
  aberta: "em aberto",
  prevista: "previsão",
};

/**
 * O mês da casa: régua do dia 1 ao último dia, cada conta do mês plotada no dia do vencimento
 * (altura proporcional ao valor, cor pelo estado) e a linha de hoje.
 */
export function MesDaCasa({ contas }: { contas: Conta[] }) {
  const hoje = hojeISO();
  const [a, m, d] = hoje.split("-").map(Number);
  const mes = hoje.slice(0, 7);
  const ultimo = new Date(Date.UTC(a, m, 0)).getUTCDate();
  const doMes = contas.filter(
    (c) => c.status !== "cancelada" && c.vencimento.slice(0, 7) === mes,
  );
  const maior = Math.max(1, ...doMes.map((c) => c.valor ?? 0));
  const W = 1000;
  const H = 150;
  const base = 112;
  const x = (dia: number) => 16 + ((dia - 1) / (ultimo - 1)) * (W - 32);
  const totais = (
    ["paga", "atrasada", "logo", "aberta", "prevista"] as Estado[]
  )
    .map((e) => ({
      e,
      v: doMes
        .filter((c) => estado(c) === e)
        .reduce((t, c) => t + (c.valor ?? 0), 0),
    }))
    .filter((t) => t.v > 0);
  const soma = totais.reduce((t, x) => t + x.v, 0);

  return (
    <div>
      <div className="sem-barra overflow-x-auto">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="h-auto w-full min-w-[560px]"
          role="img"
          aria-label={`Contas de ${MESES[m - 1]} por dia de vencimento`}
        >
          {/* semanas ao fundo */}
          {Array.from({ length: ultimo }, (_, i) => i + 1).map((dia) => {
            const dow = new Date(Date.UTC(a, m - 1, dia)).getUTCDay();
            return dow === 0 || dow === 6 ? (
              <rect
                key={dia}
                x={x(dia) - (W - 32) / (ultimo - 1) / 2}
                y={8}
                width={(W - 32) / (ultimo - 1)}
                height={base - 8}
                fill="var(--cartao-2)"
              />
            ) : null;
          })}
          <line
            x1={16}
            x2={W - 16}
            y1={base}
            y2={base}
            stroke="var(--borda)"
            strokeWidth={2}
          />
          {[1, 5, 10, 15, 20, 25, ultimo].map((dia) => (
            <g key={dia}>
              <line
                x1={x(dia)}
                x2={x(dia)}
                y1={base}
                y2={base + 6}
                stroke="var(--suave)"
                strokeWidth={1.5}
              />
              <text
                x={x(dia)}
                y={base + 22}
                textAnchor="middle"
                fontSize={15}
                fill="var(--suave)"
              >
                {dia}
              </text>
            </g>
          ))}
          {/* hoje */}
          <line
            x1={x(d)}
            x2={x(d)}
            y1={4}
            y2={base}
            stroke="var(--acento)"
            strokeWidth={2}
            strokeDasharray="4 4"
          />
          <text
            x={x(d)}
            y={H - 4}
            textAnchor="middle"
            fontSize={14}
            fontWeight={700}
            fill="var(--acento)"
          >
            hoje
          </text>
          {/* contas */}
          {doMes.map((c) => {
            const dia = Number(c.vencimento.slice(8, 10));
            const h = 14 + ((c.valor ?? 0) / maior) * (base - 34);
            const e = estado(c);
            return (
              <g key={c.id}>
                <title>{`${c.descricao}: ${brl(c.valor)}, dia ${dia} (${ROTULO[e]})`}</title>
                <rect
                  x={x(dia) - 9}
                  y={base - h}
                  width={18}
                  height={h}
                  rx={3}
                  fill={e === "prevista" ? "none" : COR[e]}
                  stroke={COR[e]}
                  strokeWidth={e === "prevista" ? 2 : 0}
                  strokeDasharray={e === "prevista" ? "4 3" : undefined}
                />
                <text
                  x={x(dia)}
                  y={base - h - 6}
                  textAnchor="middle"
                  fontSize={13}
                  fontWeight={600}
                  fill="var(--tinta)"
                >
                  {compacto.format(c.valor ?? 0)}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
      {soma > 0 ? (
        <div className="mt-3">
          <div className="flex h-2 overflow-hidden rounded-full bg-cartao-2">
            {totais.map((t) => (
              <span
                key={t.e}
                style={{
                  width: `${(t.v / soma) * 100}%`,
                  background: COR[t.e],
                  opacity: t.e === "prevista" ? 0.45 : 1,
                }}
              />
            ))}
          </div>
          <ul className="mt-2.5 flex flex-wrap gap-x-5 gap-y-1 text-[12px] text-suave">
            {totais.map((t) => (
              <li key={t.e} className="flex items-center gap-1.5">
                <span
                  className="size-2 rounded-full"
                  style={{
                    background: COR[t.e],
                    opacity: t.e === "prevista" ? 0.5 : 1,
                  }}
                />
                {ROTULO[t.e]}{" "}
                <strong className="font-semibold text-tinta">{brl(t.v)}</strong>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <p className="mt-2 text-[13px] text-suave">
          Nenhuma conta com vencimento neste mês.
        </p>
      )}
    </div>
  );
}

/** Últimos 6 meses: quanto venceu em cada mês, separando o que foi pago do que ficou em aberto. */
export function BarrasMensais({ contas }: { contas: Conta[] }) {
  const hoje = hojeISO();
  const [a, m] = hoje.split("-").map(Number);
  const meses = Array.from({ length: 6 }, (_, i) => {
    const dt = new Date(Date.UTC(a, m - 1 - (4 - i), 1));
    const chave = dt.toISOString().slice(0, 7);
    const doMes = contas.filter(
      (c) => c.status !== "cancelada" && c.vencimento.slice(0, 7) === chave,
    );
    return {
      chave,
      rotulo: MESES[dt.getUTCMonth()],
      pago: doMes
        .filter((c) => c.status === "paga")
        .reduce((t, c) => t + (c.valor ?? 0), 0),
      aberto: doMes
        .filter((c) => c.status === "aberta")
        .reduce((t, c) => t + (c.valor ?? 0), 0),
      atual: chave === hoje.slice(0, 7),
    };
  });
  const maior = Math.max(1, ...meses.map((x) => x.pago + x.aberto));
  const vazio = meses.every((x) => x.pago + x.aberto === 0);

  if (vazio)
    return (
      <p className="py-8 text-[13px] text-suave">
        O histórico aparece aqui conforme as contas forem pagas.
      </p>
    );
  return (
    <div className="flex h-44 items-end gap-3">
      {meses.map((x) => (
        <div key={x.chave} className="flex h-full flex-1 flex-col justify-end">
          <span className="mb-1 text-center text-[11px] font-semibold">
            {x.pago + x.aberto ? compacto.format(x.pago + x.aberto) : ""}
          </span>
          <div
            className="flex flex-col justify-end overflow-hidden rounded-sm"
            style={{
              height: `${((x.pago + x.aberto) / maior) * 100}%`,
              minHeight: x.pago + x.aberto ? 4 : 0,
            }}
          >
            {x.aberto > 0 && (
              <span
                className="block border border-dashed border-suave bg-cartao-2"
                style={{ flexGrow: x.aberto }}
                title={`Em aberto: ${brl(x.aberto)}`}
              />
            )}
            {x.pago > 0 && (
              <span
                className="block bg-ok"
                style={{ flexGrow: x.pago }}
                title={`Pago: ${brl(x.pago)}`}
              />
            )}
          </div>
          <span
            className={`mt-1.5 text-center text-[12px] ${x.atual ? "font-bold text-tinta" : "text-suave"}`}
          >
            {x.rotulo}
          </span>
        </div>
      ))}
    </div>
  );
}

export const NOMES: Record<string, string> = {
  luz: "Energia",
  agua: "Água",
  escola: "Escola",
  internet: "Internet e telefone",
  cartao: "Cartão",
  moradia: "Moradia",
  saude: "Saúde",
  outros: "Outros",
};

/** Peso de cada categoria nas contas do mês (pagas e em aberto). */
export function PorCategoria({ contas }: { contas: Conta[] }) {
  const mes = hojeISO().slice(0, 7);
  const doMes = contas.filter(
    (c) => c.status !== "cancelada" && c.vencimento.slice(0, 7) === mes,
  );
  const mapa = new Map<string, number>();
  for (const c of doMes)
    mapa.set(c.categoria, (mapa.get(c.categoria) ?? 0) + (c.valor ?? 0));
  const linhas = [...mapa.entries()].sort((a, b) => b[1] - a[1]);
  const total = linhas.reduce((t, [, v]) => t + v, 0);
  if (!linhas.length)
    return <p className="py-8 text-[13px] text-suave">Sem contas neste mês.</p>;
  return (
    <ul className="space-y-3">
      {linhas.map(([cat, v]) => (
        <li key={cat}>
          <div className="flex items-baseline justify-between text-[13px]">
            <span className="font-medium">{NOMES[cat] ?? cat}</span>
            <span className="text-suave">
              <strong className="font-semibold text-tinta">{brl(v)}</strong>{" "}
              {Math.round((v / total) * 100)}%
            </span>
          </div>
          <div className="mt-1 h-1.5 rounded-full bg-cartao-2">
            <div
              className="h-full rounded-full bg-tinta"
              style={{ width: `${(v / total) * 100}%` }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}
