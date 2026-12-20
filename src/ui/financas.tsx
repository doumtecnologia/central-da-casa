import { Check, Landmark, Plus, Send, Sparkles, X } from "lucide-react";
import {
  botao,
  botaoSecundario,
  campo,
  Linhas,
  Mostrador,
  Painel,
  Vazio,
} from "@/components";
import { AtualizarEnquanto } from "@/ui/atualizar";
import { diasAtras } from "@/lib/datas";
import { NOMES } from "@/ui/graficos";
import { Coelho } from "@/ui/ilustracoes";
import { brl, hojeISO, TelaContas, type Conta } from "@/ui/telas-casa";

type Acao = (dados: FormData) => void | Promise<void>;

export type Entrada = {
  id: string;
  descricao: string;
  categoria: string;
  valor: number;
  previsto_em: string;
  status: string;
  recorrente: boolean;
  recebida_em?: string | null;
};
export type FluxoMes = {
  mes: string;
  entradas: number;
  saidas: number;
  recebido: number;
  pago: number;
  projetado: number;
};
export type Orcamento = { categoria: string; limite: number };
export type Analise = {
  id: string;
  pergunta: string;
  resposta: string | null;
  status: string;
  criado_em: string;
};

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
const NOME_ENTRADA: Record<string, string> = {
  aluguel: "Aluguel",
  salario: "Salário",
  extra: "Extra",
  outros: "Outros",
};
const CATEGORIAS_SAIDA = [
  "moradia",
  "luz",
  "agua",
  "internet",
  "escola",
  "saude",
  "cartao",
  "outros",
];
const PERGUNTAS = [
  "Como fecha este mês?",
  "Onde dá para economizar?",
  "O que pagar primeiro?",
  "Previsão dos próximos 3 meses",
  "Quanto dá para guardar por mês?",
];
const dataCurta = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
const curto = (v: number) =>
  Math.abs(v) >= 1000
    ? `${(v / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mil`
    : Math.round(v).toLocaleString("pt-BR");

/* ── Fluxo de caixa: entradas e saídas por mês, saldo por cima; meses futuros como previsão ── */
function FluxoDeCaixa({ fluxo }: { fluxo: FluxoMes[] }) {
  const atual = hojeISO().slice(0, 7);
  const W = 760;
  const H = 290;
  const topo = 104; // acima disso fica a faixa da sobra
  const base = 244;
  const maior = Math.max(1, ...fluxo.flatMap((f) => [f.entradas, f.saidas]));
  const h = (v: number) => (v / maior) * (base - topo);
  const passo = W / fluxo.length;
  const larg = Math.min(26, passo / 3.4);
  const saldos = fluxo.map((f) => f.entradas - f.saidas);
  const menorSaldo = Math.min(0, ...saldos);
  const maiorSaldo = Math.max(1, ...saldos);
  const ySaldo = (v: number) =>
    34 + ((maiorSaldo - v) / (maiorSaldo - menorSaldo || 1)) * 46;
  const pontos = fluxo
    .map((f, i) => `${passo * i + passo / 2},${ySaldo(saldos[i])}`)
    .join(" ");

  return (
    <figure>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full"
        role="img"
        aria-label="Fluxo de caixa: entradas e saídas por mês, com a previsão dos próximos meses"
      >
        <defs>
          {[
            ["previsto-entrada", "var(--ok)"],
            ["previsto-saida", "var(--acento)"],
          ].map(([idp, cor]) => (
            <pattern
              key={idp}
              id={idp}
              width="6"
              height="6"
              patternUnits="userSpaceOnUse"
              patternTransform="rotate(45)"
            >
              <rect width="6" height="6" fill={cor} opacity="0.16" />
              <line
                x1="0"
                y1="0"
                x2="0"
                y2="6"
                stroke={cor}
                strokeWidth="2.5"
                opacity="0.6"
              />
            </pattern>
          ))}
        </defs>
        {fluxo.map((f, i) => {
          const cx = passo * i + passo / 2;
          const futuro = f.mes > atual;
          const ehAtual = f.mes === atual;
          return (
            <g key={f.mes}>
              {ehAtual && (
                <rect
                  x={cx - passo / 2 + 4}
                  y={8}
                  width={passo - 8}
                  height={H - 10}
                  rx={16}
                  className="fill-acento-claro"
                />
              )}
              <g className="text-ok">
                <rect
                  x={cx - larg - 2}
                  y={base - h(f.entradas)}
                  width={larg}
                  height={h(f.entradas)}
                  rx={6}
                  fill={futuro ? "url(#previsto-entrada)" : "var(--ok)"}
                />
              </g>
              <g className="text-acento">
                <rect
                  x={cx + 2}
                  y={base - h(f.saidas)}
                  width={larg}
                  height={h(f.saidas)}
                  rx={6}
                  fill={futuro ? "url(#previsto-saida)" : "var(--acento)"}
                />
              </g>
              <text
                x={cx}
                y={base + 20}
                textAnchor="middle"
                className={`text-[13px] ${ehAtual ? "fill-acento font-extrabold" : "fill-suave font-semibold"}`}
              >
                {MESES[Number(f.mes.slice(5, 7)) - 1]}
              </text>
              <text
                x={cx}
                y={base + 37}
                textAnchor="middle"
                className="fill-suave text-[11px]"
              >
                {futuro ? "previsto" : ehAtual ? "agora" : ""}
              </text>
            </g>
          );
        })}
        <line
          x1={0}
          x2={W}
          y1={base}
          y2={base}
          stroke="var(--borda)"
          strokeWidth={1.5}
        />
        {menorSaldo < 0 && (
          <line
            x1={0}
            x2={W}
            y1={ySaldo(0)}
            y2={ySaldo(0)}
            stroke="var(--alerta)"
            strokeDasharray="4 5"
            strokeWidth={1}
            opacity={0.6}
          />
        )}
        <polyline
          points={pontos}
          fill="none"
          stroke="var(--ouro)"
          strokeWidth={3}
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        {fluxo.map((f, i) => {
          const cx = passo * i + passo / 2;
          const s = saldos[i];
          return (
            <g key={`s-${f.mes}`}>
              <circle
                cx={cx}
                cy={ySaldo(s)}
                r={5}
                fill="var(--cartao)"
                stroke="var(--ouro)"
                strokeWidth={3}
              />
              <text
                x={cx}
                y={ySaldo(s) - 11}
                textAnchor="middle"
                className={`text-[11px] font-bold ${s < 0 ? "fill-alerta" : "fill-tinta"}`}
              >
                {s < 0 ? "−" : ""}
                {curto(Math.abs(s))}
              </text>
            </g>
          );
        })}
      </svg>
      <figcaption className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-suave">
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-sm bg-ok" /> entradas
        </span>
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-sm bg-acento" /> saídas
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-0.5 w-4 rounded bg-ouro" /> sobra do mês
        </span>
        <span>listrado: previsão com o que se repete todo mês</span>
      </figcaption>
    </figure>
  );
}

/* ── Texto do Coelho: parágrafos, listas com "- " e **negrito** ── */
function TextoIA({ texto }: { texto: string }) {
  const negrito = (linha: string) =>
    linha
      .split(/(\*\*[^*]+\*\*)/g)
      .map((p, i) =>
        p.startsWith("**") && p.endsWith("**") ? (
          <strong key={i}>{p.slice(2, -2)}</strong>
        ) : (
          p
        ),
      );
  const blocos: React.ReactNode[] = [];
  let lista: string[] = [];
  const fecharLista = () => {
    if (lista.length)
      blocos.push(
        <ul key={`l${blocos.length}`} className="list-disc space-y-1 pl-5">
          {lista.map((l, i) => (
            <li key={i}>{negrito(l)}</li>
          ))}
        </ul>,
      );
    lista = [];
  };
  for (const bruta of texto.split("\n")) {
    const linha = bruta.trim();
    if (/^[-•*]\s+/.test(linha)) {
      lista.push(linha.replace(/^[-•*]\s+/, ""));
      continue;
    }
    fecharLista();
    if (!linha) continue;
    const titulo = linha.replace(/^#+\s*/, "");
    blocos.push(
      linha.startsWith("#") ? (
        <p key={`t${blocos.length}`} className="font-extrabold">
          {negrito(titulo)}
        </p>
      ) : (
        <p key={`p${blocos.length}`}>{negrito(linha)}</p>
      ),
    );
  }
  fecharLista();
  return <div className="space-y-2 text-[14px] leading-relaxed">{blocos}</div>;
}

function PainelCoelho({
  analises,
  pedir,
}: {
  analises: Analise[];
  pedir: Acao;
}) {
  const esperando = analises.some(
    (a) => a.status === "pendente" || a.status === "processando",
  );
  return (
    <Painel
      titulo="Pensar junto com o Coelho"
      meta={<Sparkles className="size-4 text-ouro" />}
      className="lg:col-span-5 xl:col-span-4 lg:row-span-2"
    >
      <AtualizarEnquanto ativo={esperando} />
      <p className="text-[14px] text-suave">
        Ele olha as entradas, as contas e o orçamento de vocês e responde com
        números.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        {PERGUNTAS.map((p) => (
          <form key={p} action={pedir}>
            <input type="hidden" name="pergunta" value={p} />
            <button
              disabled={esperando}
              className="rounded-full border border-borda bg-cartao-2 px-3 py-1.5 text-[13px] font-semibold transition hover:border-acento hover:text-acento disabled:opacity-50"
            >
              {p}
            </button>
          </form>
        ))}
      </div>
      <form action={pedir} className="mt-3 flex gap-2">
        <input
          name="pergunta"
          required
          minLength={3}
          maxLength={500}
          placeholder="Ou pergunte do seu jeito"
          aria-label="Pergunta para o Coelho"
          className={campo}
        />
        <button
          disabled={esperando}
          aria-label="Perguntar"
          className={`${botao} shrink-0 px-4 disabled:opacity-50`}
        >
          <Send className="size-4" />
        </button>
      </form>

      <div className="mt-4 space-y-4">
        {analises.length === 0 && (
          <div className="flex flex-col items-center py-4 text-center">
            <Coelho pose="relogio" className="w-24" />
            <p className="mt-2 text-[14px] text-suave">
              Escolha uma pergunta e o Coelho faz as contas.
            </p>
          </div>
        )}
        {analises.map((a) => (
          <article
            key={a.id}
            className="rounded-2xl border border-borda bg-cartao-2 p-4"
          >
            <p className="text-[13px] font-extrabold text-acento">
              {a.pergunta}
            </p>
            <div className="mt-2">
              {a.status === "pendente" || a.status === "processando" ? (
                <div className="flex items-center gap-3 text-[14px] text-suave">
                  <Coelho
                    pose="correndo"
                    className="w-14 animate-pulse motion-reduce:animate-none"
                  />
                  Fazendo as contas…
                </div>
              ) : (
                <div className={a.status === "erro" ? "text-alerta" : ""}>
                  <TextoIA texto={a.resposta ?? ""} />
                </div>
              )}
            </div>
          </article>
        ))}
      </div>
      <p className="mt-4 text-[12px] text-suave">
        Feito com o Claude, com os números da casa. É apoio para decidir, não
        recomendação de investimento.
      </p>
    </Painel>
  );
}

function PainelEntradas({
  entradas,
  acoes,
}: {
  entradas: Entrada[];
  acoes: { criarEntrada: Acao; receberEntrada: Acao; cancelarEntrada: Acao };
}) {
  const hoje = hojeISO();
  const limite = diasAtras(-45);
  const lista = entradas
    .filter(
      (e) =>
        e.status !== "cancelada" &&
        (e.status === "prevista"
          ? e.previsto_em <= limite
          : e.previsto_em >= hoje.slice(0, 8) + "01"),
    )
    .sort((a, b) => a.previsto_em.localeCompare(b.previsto_em));
  return (
    <Painel titulo="Entradas" meta={<Landmark className="size-4" />}>
      {lista.length ? (
        <Linhas className="-my-3">
          {lista.map((e) => {
            const atrasada = e.status === "prevista" && e.previsto_em < hoje;
            return (
              <li key={e.id} className="flex items-center gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <p className="font-bold leading-snug">{e.descricao}</p>
                  <p
                    className={`text-[13px] ${e.status === "recebida" ? "text-ok" : atrasada ? "text-alerta" : "text-suave"}`}
                  >
                    {NOME_ENTRADA[e.categoria] ?? e.categoria} ·{" "}
                    {e.status === "recebida"
                      ? `recebida ${dataCurta(e.recebida_em?.slice(0, 10) ?? e.previsto_em)}`
                      : `${atrasada ? "esperada" : "entra"} ${dataCurta(e.previsto_em)}`}
                    {e.recorrente ? " · todo mês" : ""}
                  </p>
                </div>
                <span
                  className={`shrink-0 font-black tabular-nums ${e.status === "recebida" ? "text-ok" : ""}`}
                >
                  {brl(e.valor)}
                </span>
                {e.status === "prevista" && (
                  <>
                    <form action={acoes.receberEntrada}>
                      <input type="hidden" name="id" value={e.id} />
                      <button
                        className={`${botaoSecundario} px-3 py-1.5 text-[13px]`}
                      >
                        <Check className="size-3.5" /> Recebi
                      </button>
                    </form>
                    <form action={acoes.cancelarEntrada}>
                      <input type="hidden" name="id" value={e.id} />
                      <button
                        aria-label={`Tirar ${e.descricao}`}
                        className="flex size-8 items-center justify-center rounded-full text-suave transition hover:bg-alerta/10 hover:text-alerta"
                      >
                        <X className="size-4" />
                      </button>
                    </form>
                  </>
                )}
              </li>
            );
          })}
        </Linhas>
      ) : (
        <Vazio>Anote os aluguéis e o que mais entra na casa.</Vazio>
      )}
      <details
        className="mt-3 border-t border-dashed border-borda pt-3"
        open={!lista.length}
      >
        <summary className="cursor-pointer text-[14px] font-bold text-acento">
          Anotar uma entrada
        </summary>
        <form action={acoes.criarEntrada} className="mt-3 space-y-3">
          <input
            name="descricao"
            required
            maxLength={120}
            placeholder="Aluguel da casa da Vila…"
            aria-label="Descrição"
            className={campo}
          />
          <div className="grid grid-cols-2 gap-3">
            <input
              name="valor"
              required
              inputMode="decimal"
              placeholder="Valor em R$"
              aria-label="Valor"
              className={campo}
            />
            <input
              name="previsto_em"
              type="date"
              required
              aria-label="Quando entra"
              className={campo}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <select
              name="categoria"
              defaultValue="aluguel"
              aria-label="Tipo"
              className={campo}
            >
              {Object.entries(NOME_ENTRADA).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
            <label className="flex cursor-pointer items-center gap-2 text-[14px]">
              <input
                type="checkbox"
                name="recorrente"
                value="true"
                defaultChecked
                className="size-4 accent-[var(--acento)]"
              />{" "}
              Todo mês
            </label>
          </div>
          <button className={`${botao} w-full`}>
            <Plus className="size-4" /> Anotar entrada
          </button>
        </form>
      </details>
    </Painel>
  );
}

function PainelOrcamento({
  contas,
  orcamentos,
  salvar,
}: {
  contas: Conta[];
  orcamentos: Orcamento[];
  salvar: Acao;
}) {
  const mes = hojeISO().slice(0, 7);
  const gasto = new Map<string, number>();
  for (const c of contas)
    if (c.status !== "cancelada" && c.vencimento.slice(0, 7) === mes)
      gasto.set(c.categoria, (gasto.get(c.categoria) ?? 0) + (c.valor ?? 0));
  const limites = new Map(
    orcamentos.map((o) => [o.categoria, Number(o.limite)]),
  );
  const cats = CATEGORIAS_SAIDA.filter((c) => gasto.has(c) || limites.has(c));
  const totalLimite = [...limites.values()].reduce((t, v) => t + v, 0);
  return (
    <Painel
      titulo="Orçamento do mês"
      meta={totalLimite ? `${brl(totalLimite)} planejado` : undefined}
    >
      {cats.length ? (
        <ul className="space-y-3">
          {cats.map((c) => {
            const g = gasto.get(c) ?? 0;
            const l = limites.get(c);
            const pct = l ? Math.min(100, (g / l) * 100) : 0;
            const estourou = l != null && g > l;
            return (
              <li key={c}>
                <div className="flex items-baseline justify-between gap-2 text-[14px]">
                  <span className="font-bold">{NOMES[c] ?? c}</span>
                  <span
                    className={`tabular-nums ${estourou ? "font-bold text-alerta" : "text-suave"}`}
                  >
                    {brl(g)}
                    {l != null ? ` de ${brl(l)}` : " · sem limite"}
                  </span>
                </div>
                <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-cartao-2">
                  <div
                    className={`h-full rounded-full ${estourou ? "bg-alerta" : pct > 85 ? "bg-atencao" : "bg-ok"}`}
                    style={{ width: `${l ? Math.max(pct, 2) : 0}%` }}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <Vazio>As categorias aparecem quando houver contas no mês.</Vazio>
      )}
      <form
        action={salvar}
        className="mt-4 grid grid-cols-[1fr_1fr_auto] gap-2 border-t border-dashed border-borda pt-3"
      >
        <select
          name="categoria"
          aria-label="Categoria"
          className={campo}
          defaultValue="moradia"
        >
          {CATEGORIAS_SAIDA.map((c) => (
            <option key={c} value={c}>
              {NOMES[c] ?? c}
            </option>
          ))}
        </select>
        <input
          name="limite"
          inputMode="decimal"
          placeholder="Limite R$"
          aria-label="Limite por mês"
          className={campo}
        />
        <button className={`${botaoSecundario} px-4`}>Salvar</button>
      </form>
      <p className="mt-2 text-[12px] text-suave">
        Limite vazio ou zero tira a categoria do plano.
      </p>
    </Painel>
  );
}

export function TelaFinancas({
  fluxo,
  entradas,
  contas,
  orcamentos,
  analises,
  acoes,
}: {
  fluxo: FluxoMes[];
  entradas: Entrada[];
  contas: Conta[];
  orcamentos: Orcamento[];
  analises: Analise[];
  acoes: {
    criarEntrada: Acao;
    receberEntrada: Acao;
    cancelarEntrada: Acao;
    salvarOrcamento: Acao;
    pedirAnalise: Acao;
    criarConta: Acao;
    pagarConta: Acao;
    cancelarConta: Acao;
  };
}) {
  const atual = hojeISO().slice(0, 7);
  const f = fluxo.find((x) => x.mes === atual) ?? {
    mes: atual,
    entradas: 0,
    saidas: 0,
    recebido: 0,
    pago: 0,
    projetado: 0,
  };
  const sobra = f.entradas - f.saidas;
  const futuros = fluxo.filter((x) => x.mes > atual);
  const sobraFutura = futuros.reduce((t, x) => t + x.entradas - x.saidas, 0);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="grid grid-cols-2 gap-3 lg:col-span-12 lg:grid-cols-4">
          <Mostrador
            rotulo="Entra no mês"
            valor={brl(f.entradas)}
            tom="text-ok"
            detalhe={`${brl(f.recebido)} já recebido`}
          />
          <Mostrador
            rotulo="Sai no mês"
            valor={brl(f.saidas)}
            detalhe={`${brl(f.pago)} já pago`}
          />
          <Mostrador
            rotulo="Sobra do mês"
            valor={brl(sobra)}
            tom={sobra < 0 ? "text-alerta" : "text-ok"}
            detalhe={sobra < 0 ? "falta para fechar" : "se tudo entrar e sair"}
          />
          <Mostrador
            rotulo={`Próximos ${futuros.length} meses`}
            valor={brl(sobraFutura)}
            tom={sobraFutura < 0 ? "text-alerta" : ""}
            detalhe="sobra prevista somada"
          />
        </div>

        <Painel
          titulo="Fluxo de caixa"
          meta="6 meses e a previsão"
          className="lg:col-span-7 xl:col-span-8"
        >
          <div className="-mx-2 overflow-x-auto px-2">
            <div className="min-w-[560px]">
              <FluxoDeCaixa fluxo={fluxo} />
            </div>
          </div>
        </Painel>
        <PainelCoelho analises={analises} pedir={acoes.pedirAnalise} />

        <div className="grid grid-cols-1 gap-4 lg:col-span-7 xl:col-span-8 xl:grid-cols-2">
          <PainelEntradas entradas={entradas} acoes={acoes} />
          <PainelOrcamento
            contas={contas}
            orcamentos={orcamentos}
            salvar={acoes.salvarOrcamento}
          />
        </div>
      </div>

      <h2 className="pt-2 font-conto text-[26px] leading-none">Saídas</h2>
      <TelaContas contas={contas} acoes={acoes} semResumo />
    </div>
  );
}
