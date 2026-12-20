import {
  AirVent,
  Check,
  Lightbulb,
  Plus,
  Power,
  PowerOff,
  Repeat,
  Tv,
  Volume1,
  Volume2,
  X,
  type LucideIcon,
} from "lucide-react";
import {
  botao,
  botaoSecundario,
  campo,
  Data,
  Linhas,
  Mostrador,
  Painel,
  Vazio,
} from "@/components";
import { BarrasMensais, MesDaCasa, PorCategoria } from "@/ui/graficos";
import { FUSO } from "@/lib/datas";

type Acao = (dados: FormData) => void | Promise<void>;

export type Conta = {
  id: string;
  descricao: string;
  categoria: string;
  valor: number | null;
  vencimento: string; // AAAA-MM-DD
  recorrente: boolean;
  codigo: string | null;
  status: string;
  prevista?: boolean;
  paga_em?: string | null;
  comprovante_em?: string | null;
};
export type Aparelho = { id: string; nome_alexa: string };
export type ComandoRecente = {
  id: string;
  comando: string;
  status: string;
  criado_em: string;
};

/* ───────────────────────── utilidades ───────────────────────── */

const moeda = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});
export const brl = (v: number | null | undefined) =>
  v == null ? "—" : moeda.format(v);
const numero = new Intl.NumberFormat("pt-BR", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** Hoje em Brasília, AAAA-MM-DD. */
export function hojeISO(agora = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: FUSO,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(agora);
}

/** Dias até o vencimento (negativo = atrasada). */
export function diasAte(vencimento: string, agora = new Date()) {
  const [a, m, d] = vencimento.split("-").map(Number);
  const [ha, hm, hd] = hojeISO(agora).split("-").map(Number);
  return Math.round(
    (Date.UTC(a, m - 1, d) - Date.UTC(ha, hm - 1, hd)) / 86_400_000,
  );
}

const MESES_LONGOS = [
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

export function situacao(c: Conta, agora = new Date()) {
  if (c.prevista)
    return {
      rotulo: "previsão, a conta ainda não chegou",
      tom: "apagado" as const,
    };
  const n = diasAte(c.vencimento, agora);
  if (n < -1)
    return { rotulo: `atrasada há ${-n} dias`, tom: "alerta" as const };
  if (n === -1)
    return { rotulo: "atrasada desde ontem", tom: "alerta" as const };
  if (n === 0) return { rotulo: "vence hoje", tom: "atencao" as const };
  if (n === 1) return { rotulo: "vence amanhã", tom: "atencao" as const };
  if (n <= 3) return { rotulo: `vence em ${n} dias`, tom: "atencao" as const };
  return { rotulo: `vence em ${n} dias`, tom: "normal" as const };
}

const NOME_CATEGORIA: Record<string, string> = {
  luz: "energia",
  agua: "água",
  escola: "escola",
  internet: "internet e telefone",
  cartao: "cartão",
  moradia: "moradia",
  saude: "saúde",
  outros: "outros",
};

export function resumoContas(contas: Conta[], agora = new Date()) {
  const abertas = contas.filter((c) => c.status === "aberta");
  const reais = abertas.filter((c) => !c.prevista);
  const mes = hojeISO(agora).slice(0, 7);
  const pagasMes = contas.filter(
    (c) => c.status === "paga" && (c.paga_em ?? "").slice(0, 7) === mes,
  );
  return {
    abertas,
    reais,
    aPagarMes: abertas
      .filter((c) => c.vencimento.slice(0, 7) <= mes)
      .reduce((t, c) => t + (c.valor ?? 0), 0),
    pagoMes: pagasMes.reduce((t, c) => t + (c.valor ?? 0), 0),
    atrasadas: reais.filter((c) => diasAte(c.vencimento, agora) < 0),
    urgentes: reais.filter((c) => diasAte(c.vencimento, agora) <= 3),
  };
}

const COR_TOM = {
  alerta: "text-alerta",
  atencao: "text-atencao",
  normal: "text-suave",
  apagado: "text-suave",
};

/* ───────────────────────── Contas ───────────────────────── */

export function LinhaConta({
  c,
  pagar,
  cancelar,
}: {
  c: Conta;
  pagar?: Acao;
  cancelar?: Acao;
}) {
  const s = situacao(c);
  const paga = c.status === "paga";
  return (
    <li className={`py-3 ${c.prevista ? "opacity-75" : ""}`}>
      <div className="flex items-start gap-3">
        <Data quando={c.vencimento} tom={paga ? "apagado" : s.tom} />
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1.5 font-semibold leading-snug">
            <span className="truncate">{c.descricao}</span>
            {c.recorrente && (
              <Repeat
                className="size-3.5 shrink-0 text-suave"
                aria-label="Todo mês"
              />
            )}
          </p>
          <p
            className={`mt-0.5 text-[13px] ${paga ? "text-suave" : COR_TOM[s.tom]}`}
          >
            {paga
              ? c.comprovante_em
                ? `paga em ${c.comprovante_em.slice(8, 10)}/${c.comprovante_em.slice(5, 7)}, comprovante conferido`
                : "paga"
              : c.prevista
                ? s.rotulo
                : `${s.rotulo}, ${NOME_CATEGORIA[c.categoria] ?? "outros"}`}
          </p>
        </div>
        <p
          className={`shrink-0 text-right text-[15px] font-semibold ${paga ? "text-suave" : ""}`}
        >
          {c.prevista && c.valor != null && (
            <span className="mr-1 text-[12px] font-normal text-suave">
              cerca de
            </span>
          )}
          {c.valor == null ? "—" : numero.format(c.valor)}
        </p>
      </div>
      {!paga && (pagar || cancelar || c.codigo) && (
        <div className="mt-2 flex items-center gap-2 pl-12">
          {c.codigo && (
            <details className="min-w-0 flex-1 text-[13px]">
              <summary className="cursor-pointer select-none font-medium text-acento">
                Código para pagar
              </summary>
              <p className="mt-1.5 select-all break-all rounded-md border border-borda bg-cartao-2 p-2 text-[12px] leading-relaxed">
                {c.codigo}
              </p>
            </details>
          )}
          <div className="ml-auto flex items-center gap-1">
            {cancelar && (
              <form action={cancelar}>
                <input type="hidden" name="id" value={c.id} />
                <button
                  aria-label={`Remover ${c.descricao}`}
                  className="flex size-8 items-center justify-center rounded-md text-suave transition hover:text-alerta"
                >
                  <X className="size-4" />
                </button>
              </form>
            )}
            {pagar && !c.prevista && (
              <form action={pagar}>
                <input type="hidden" name="id" value={c.id} />
                <button className={botaoSecundario}>
                  <Check className="size-3.5" strokeWidth={2.6} /> Paguei
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </li>
  );
}

export function TelaContas({
  contas,
  acoes,
  semResumo = false,
}: {
  contas: Conta[];
  acoes: { criarConta: Acao; pagarConta: Acao; cancelarConta: Acao };
  /** Dentro do painel financeiro os mostradores do mês já aparecem em cima. */
  semResumo?: boolean;
}) {
  const r = resumoContas(contas);
  const pagas = contas
    .filter((c) => c.status === "paga")
    .sort((a, b) => (b.paga_em ?? "").localeCompare(a.paga_em ?? ""))
    .slice(0, 8);
  const porMes = new Map<string, Conta[]>();
  for (const c of [...r.abertas].sort((a, b) =>
    a.vencimento.localeCompare(b.vencimento),
  )) {
    const k = c.vencimento.slice(0, 7);
    porMes.set(k, [...(porMes.get(k) ?? []), c]);
  }

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      <div className={`grid grid-cols-2 gap-3 lg:col-span-12 lg:grid-cols-4 ${semResumo ? "hidden" : ""}`}>
        <Mostrador
          rotulo="A pagar no mês"
          valor={brl(r.aPagarMes)}
          detalhe="inclui previsões"
        />
        <Mostrador rotulo="Pago no mês" valor={brl(r.pagoMes)} tom="text-ok" />
        <Mostrador
          rotulo="Em aberto"
          valor={String(r.reais.length)}
          detalhe={`${r.abertas.length - r.reais.length} em previsão`}
        />
        <Mostrador
          rotulo="Atrasadas"
          valor={String(r.atrasadas.length)}
          tom={r.atrasadas.length ? "text-alerta" : ""}
          detalhe={
            r.atrasadas.length
              ? brl(r.atrasadas.reduce((t, c) => t + (c.valor ?? 0), 0))
              : "nada atrasado"
          }
        />
      </div>

      <div className="space-y-4 lg:col-span-7 xl:col-span-8">
        {r.abertas.length ? (
          [...porMes.entries()].map(([mes, lista]) => (
            <Painel
              key={mes}
              titulo={`Vencem em ${MESES_LONGOS[Number(mes.slice(5, 7)) - 1]}`}
              meta={brl(lista.reduce((t, c) => t + (c.valor ?? 0), 0))}
            >
              <Linhas className="-my-3">
                {lista.map((c) => (
                  <LinhaConta
                    key={c.id}
                    c={c}
                    pagar={acoes.pagarConta}
                    cancelar={acoes.cancelarConta}
                  />
                ))}
              </Linhas>
            </Painel>
          ))
        ) : (
          <Painel titulo="Em aberto">
            <Vazio>Nenhuma conta em aberto.</Vazio>
          </Painel>
        )}

        {pagas.length > 0 && (
          <Painel titulo="Pagas recentemente" meta={`${pagas.length}`}>
            <Linhas className="-my-3">
              {pagas.map((c) => (
                <LinhaConta key={c.id} c={c} />
              ))}
            </Linhas>
          </Painel>
        )}
      </div>

      <div className="space-y-4 lg:col-span-5 xl:col-span-4">
        <Painel titulo="Mês da casa" meta="por dia de vencimento">
          <MesDaCasa contas={contas} />
        </Painel>
        <Painel titulo="Para onde vai o dinheiro" meta="este mês">
          <PorCategoria contas={contas} />
        </Painel>
        <Painel titulo="Últimos 6 meses">
          <BarrasMensais contas={contas} />
        </Painel>
        <Painel titulo="Anotar uma conta">
          <p className="text-[13px] text-suave">
            Ou mande no bot o PDF ou a foto do boleto, ou escreva “conta de luz
            230 vence dia 25”.
          </p>
          <form action={acoes.criarConta} className="mt-3 space-y-3">
            <input
              name="descricao"
              required
              placeholder="Conta de luz, boleto da escola…"
              aria-label="Descrição"
              className={campo}
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                name="valor"
                inputMode="decimal"
                placeholder="Valor em R$"
                aria-label="Valor"
                className={campo}
              />
              <input
                name="vencimento"
                type="date"
                required
                aria-label="Vencimento"
                className={campo}
              />
            </div>
            <input
              name="codigo"
              placeholder="Linha digitável ou Pix (opcional)"
              aria-label="Código para pagar"
              className={campo}
            />
            <label className="flex cursor-pointer items-center gap-2 text-[14px]">
              <input
                type="checkbox"
                name="recorrente"
                value="true"
                className="size-4 accent-[var(--acento)]"
              />{" "}
              Vence todo mês
            </label>
            <button className={`${botao} w-full`}>
              <Plus className="size-4" /> Anotar conta
            </button>
          </form>
        </Painel>
      </div>
    </div>
  );
}

/* ───────────────────────── Casa (aparelhos) ───────────────────────── */

function tipoAparelho(nome: string) {
  const n = nome.toLowerCase();
  if (n === "ar" || n.startsWith("ar ")) return "ar";
  if (n.includes("tv") || n.includes("televis")) return "tv";
  if (n.includes("luz") || n.includes("lâmpada") || n.includes("lampada"))
    return "luz";
  return "outro";
}

function IconeAparelho({ nome }: { nome: string }) {
  const props = { className: "size-5", strokeWidth: 1.8 };
  switch (tipoAparelho(nome)) {
    case "ar":
      return <AirVent {...props} />;
    case "tv":
      return <Tv {...props} />;
    case "luz":
      return <Lightbulb {...props} />;
    default:
      return <Power {...props} />;
  }
}

const NOME_APARELHO: Record<string, string> = { ar: "Ar", tv: "TV" };
const nomeAparelho = (n: string) =>
  NOME_APARELHO[n.toLowerCase()] ?? n.charAt(0).toUpperCase() + n.slice(1);

function BotaoComando({
  comandar,
  comando,
  rotulo,
  icone: Icone,
  principal = false,
}: {
  comandar: Acao;
  comando: string;
  rotulo: string;
  icone: LucideIcon;
  principal?: boolean;
}) {
  return (
    <form action={comandar}>
      <input type="hidden" name="comando" value={comando} />
      <button
        className={`inline-flex items-center gap-1.5 rounded-md px-3 py-2 text-[13px] font-semibold transition active:translate-y-px ${
          principal
            ? "bg-acento text-white hover:bg-acento-forte dark:text-fundo"
            : "border border-borda bg-cartao text-tinta hover:border-tinta/40"
        }`}
      >
        <Icone className="size-4" strokeWidth={2} /> {rotulo}
      </button>
    </form>
  );
}

export function BotoesAparelho({
  a,
  comandar,
  compacto = false,
}: {
  a: Aparelho;
  comandar: Acao;
  compacto?: boolean;
}) {
  const tipo = tipoAparelho(a.nome_alexa);
  const artigo = tipo === "tv" || tipo === "luz" ? "a" : "o";
  return (
    <li className="py-3">
      <div className="flex items-center gap-3">
        <span className="flex w-9 shrink-0 text-suave">
          <IconeAparelho nome={a.nome_alexa} />
        </span>
        <p className="min-w-0 flex-1 truncate font-semibold">
          {nomeAparelho(a.nome_alexa)}
        </p>
        <div className="flex gap-2">
          <BotaoComando
            comandar={comandar}
            comando={`liga ${artigo} ${a.nome_alexa}`}
            rotulo="Ligar"
            icone={Power}
            principal
          />
          <BotaoComando
            comandar={comandar}
            comando={`desliga ${artigo} ${a.nome_alexa}`}
            rotulo="Desligar"
            icone={PowerOff}
          />
        </div>
      </div>
      {tipo === "tv" && !compacto && (
        <div className="mt-2 flex justify-end gap-2">
          <BotaoComando
            comandar={comandar}
            comando="abaixa o volume da tv"
            rotulo="Volume −"
            icone={Volume1}
          />
          <BotaoComando
            comandar={comandar}
            comando="aumenta o volume da tv"
            rotulo="Volume +"
            icone={Volume2}
          />
        </div>
      )}
    </li>
  );
}

export function TelaCasa({
  aparelhos,
  recentes,
  comandar,
}: {
  aparelhos: Aparelho[];
  recentes: ComandoRecente[];
  comandar: Acao;
}) {
  const hora = new Intl.DateTimeFormat("pt-BR", {
    timeZone: FUSO,
    hour: "2-digit",
    minute: "2-digit",
  });
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      <Painel
        titulo="Aparelhos"
        meta="pela Alexa da sala"
        className="lg:col-span-7"
      >
        {aparelhos.length ? (
          <Linhas className="-my-3">
            {aparelhos.map((a) => (
              <BotoesAparelho key={a.id} a={a} comandar={comandar} />
            ))}
          </Linhas>
        ) : (
          <Vazio>Nenhum aparelho cadastrado.</Vazio>
        )}
      </Painel>

      <div className="space-y-4 lg:col-span-5">
        <Painel titulo="Com hora marcada">
          <p className="text-[14px] leading-relaxed text-suave">
            Pelo bot: “liga o ar às 22h”, “desliga a TV daqui 1 hora”, “liga o
            ar todo dia às 18h”. Os horários marcados aparecem em Lembretes.
          </p>
        </Painel>
        <Painel titulo="Últimos comandos">
          {recentes.length ? (
            <Linhas className="-my-3">
              {recentes.map((c) => (
                <li
                  key={c.id}
                  className="flex items-center gap-3 py-2.5 text-[14px]"
                >
                  <span className="w-11 shrink-0 text-[13px] text-suave">
                    {hora.format(new Date(c.criado_em))}
                  </span>
                  <span className="min-w-0 flex-1 truncate first-letter:uppercase">
                    {c.comando}
                  </span>
                  <span
                    className={`text-[12px] ${c.status === "enviado" ? "text-ok" : "text-suave"}`}
                  >
                    {c.status === "enviado" ? "enviado" : "na fila"}
                  </span>
                </li>
              ))}
            </Linhas>
          ) : (
            <Vazio>Os comandos enviados pelo painel aparecem aqui.</Vazio>
          )}
        </Painel>
      </div>
    </div>
  );
}
