import {
  AirVent,
  Baby,
  Check,
  CircleAlert,
  Droplets,
  GraduationCap,
  HeartPulse,
  Home,
  Lightbulb,
  Plus,
  Power,
  PowerOff,
  Receipt,
  Repeat,
  Tv,
  Volume1,
  Volume2,
  Wallet,
  Wifi,
  CreditCard,
  X,
  type LucideIcon,
} from "lucide-react";
import { botao, campo, Cartao, Secao, Vazio } from "@/components";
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
  paga_em?: string | null;
};
export type Aparelho = { id: string; nome_alexa: string };
export type ComandoRecente = { id: string; comando: string; status: string; criado_em: string };

/* ───────────────────────── utilidades ───────────────────────── */

const moeda = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
export const brl = (v: number | null | undefined) => (v == null ? "—" : moeda.format(v));

/** Hoje em Brasília, AAAA-MM-DD. */
export function hojeISO(agora = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: FUSO, year: "numeric", month: "2-digit", day: "2-digit" }).format(agora);
}

/** Dias até o vencimento (negativo = atrasada). */
export function diasAte(vencimento: string, agora = new Date()) {
  const [a, m, d] = vencimento.split("-").map(Number);
  const [ha, hm, hd] = hojeISO(agora).split("-").map(Number);
  return Math.round((Date.UTC(a, m - 1, d) - Date.UTC(ha, hm - 1, hd)) / 86_400_000);
}

const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const SEMANA = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
function partesVenc(vencimento: string) {
  const [a, m, d] = vencimento.split("-").map(Number);
  const dt = new Date(Date.UTC(a, m - 1, d));
  return { dia: String(d).padStart(2, "0"), mes: MESES[m - 1], semana: SEMANA[dt.getUTCDay()] };
}

export function situacao(c: Conta, agora = new Date()) {
  const n = diasAte(c.vencimento, agora);
  if (n < 0) return { rotulo: n === -1 ? "atrasada · ontem" : `atrasada · ${-n} dias`, tom: "atrasada" as const };
  if (n === 0) return { rotulo: "vence hoje", tom: "hoje" as const };
  if (n === 1) return { rotulo: "amanhã", tom: "perto" as const };
  if (n <= 3) return { rotulo: `em ${n} dias`, tom: "perto" as const };
  const p = partesVenc(c.vencimento);
  return { rotulo: `${p.semana}, ${p.dia}/${c.vencimento.slice(5, 7)}`, tom: "ok" as const };
}

const CATEGORIAS: Record<string, { icone: LucideIcon; cor: string; fundo: string; nome: string }> = {
  luz: { icone: Lightbulb, cor: "text-amber-600 dark:text-amber-400", fundo: "bg-amber-500/14", nome: "Luz" },
  agua: { icone: Droplets, cor: "text-sky-600 dark:text-sky-400", fundo: "bg-sky-500/12", nome: "Água" },
  escola: { icone: GraduationCap, cor: "text-violet-600 dark:text-violet-400", fundo: "bg-violet-500/12", nome: "Escola" },
  internet: { icone: Wifi, cor: "text-cyan-600 dark:text-cyan-400", fundo: "bg-cyan-500/12", nome: "Internet" },
  cartao: { icone: CreditCard, cor: "text-rose-600 dark:text-rose-400", fundo: "bg-rose-500/12", nome: "Cartão" },
  moradia: { icone: Home, cor: "text-orange-600 dark:text-orange-400", fundo: "bg-orange-500/12", nome: "Moradia" },
  saude: { icone: HeartPulse, cor: "text-emerald-600 dark:text-emerald-400", fundo: "bg-emerald-500/12", nome: "Saúde" },
  bebe: { icone: Baby, cor: "text-fuchsia-600 dark:text-fuchsia-400", fundo: "bg-fuchsia-500/12", nome: "Bebê" },
  outros: { icone: Receipt, cor: "text-acento", fundo: "bg-acento-claro", nome: "Outros" },
};
export const estiloConta = (c: string) => CATEGORIAS[c] ?? CATEGORIAS.outros;

const TOM = {
  atrasada: "bg-red-500/12 text-red-600 dark:text-red-400",
  hoje: "bg-alerta/15 text-alerta",
  perto: "bg-amber-500/14 text-amber-700 dark:text-amber-400",
  ok: "bg-cartao-2 text-suave",
};

export function resumoContas(contas: Conta[], agora = new Date()) {
  const abertas = contas.filter((c) => c.status === "aberta");
  const mes = hojeISO(agora).slice(0, 7);
  const doMes = abertas.filter((c) => c.vencimento.slice(0, 7) <= mes);
  const pagasMes = contas.filter((c) => c.status === "paga" && (c.paga_em ?? "").slice(0, 7) === mes);
  return {
    abertas,
    aPagarMes: doMes.reduce((t, c) => t + (c.valor ?? 0), 0),
    pagoMes: pagasMes.reduce((t, c) => t + (c.valor ?? 0), 0),
    atrasadas: abertas.filter((c) => diasAte(c.vencimento, agora) < 0).length,
    urgentes: abertas.filter((c) => diasAte(c.vencimento, agora) <= 3),
  };
}

/* ───────────────────────── Contas ───────────────────────── */

export function LinhaConta({ c, pagar, cancelar }: { c: Conta; pagar?: Acao; cancelar?: Acao }) {
  const { icone: Icone, cor, fundo } = estiloConta(c.categoria);
  const s = situacao(c);
  return (
    <li className="rounded-[20px] p-3 transition hover:bg-cartao-2">
      <div className="flex items-center gap-3">
        <span className={`flex size-11 shrink-0 items-center justify-center rounded-2xl ${fundo} ${cor}`}>
          <Icone className="size-5" strokeWidth={2.2} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold leading-tight">{c.descricao}</p>
          <p className="mt-1 flex items-center gap-1.5 text-[13px]">
            <span className={`whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold ${TOM[s.tom]}`}>{s.rotulo}</span>
            {c.recorrente && <Repeat className="size-3.5 shrink-0 text-suave" aria-label="todo mês" />}
          </p>
        </div>
        <p className="shrink-0 text-right text-[15px] font-extrabold tabular-nums">{brl(c.valor)}</p>
      </div>
      {(pagar || cancelar || c.codigo) && (
        <div className="mt-2 flex items-center gap-2 pl-14">
          {c.codigo && (
            <details className="min-w-0 flex-1 text-[12px]">
              <summary className="cursor-pointer select-none font-semibold text-acento">Código para pagar</summary>
              <p className="mt-1 select-all break-all rounded-xl bg-cartao-2 p-2 font-mono text-[11px] text-tinta">{c.codigo}</p>
            </details>
          )}
          <div className="ml-auto flex items-center gap-1">
            {cancelar && (
              <form action={cancelar}>
                <input type="hidden" name="id" value={c.id} />
                <button aria-label={`Remover ${c.descricao}`} className="flex size-8 items-center justify-center rounded-full text-suave transition hover:bg-red-500/10 hover:text-red-500">
                  <X className="size-4" />
                </button>
              </form>
            )}
            {pagar && (
              <form action={pagar}>
                <input type="hidden" name="id" value={c.id} />
                <button className="inline-flex items-center gap-1.5 rounded-full border border-borda px-3 py-1.5 text-[13px] font-semibold text-suave transition hover:border-ok hover:bg-ok/10 hover:text-ok">
                  <Check className="size-3.5" strokeWidth={3} /> Paguei
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </li>
  );
}

export function TelaContas({ contas, acoes }: { contas: Conta[]; acoes: { criarConta: Acao; pagarConta: Acao; cancelarConta: Acao } }) {
  const r = resumoContas(contas);
  const pagas = contas.filter((c) => c.status === "paga").slice(0, 6);

  return (
    <div className="space-y-8">
      <div className="gradiente-casa relative overflow-hidden rounded-[32px] p-6 text-white shadow-[0_24px_48px_-20px] shadow-acento/70">
        <div className="absolute -right-10 -top-10 size-40 rounded-full bg-white/10 blur-2xl" />
        <span className="relative inline-flex items-center gap-1.5 rounded-full bg-white/18 px-3 py-1 text-xs font-semibold backdrop-blur">
          <Wallet className="size-3.5" /> Contas da casa
        </span>
        <p className="relative mt-5 text-sm font-medium text-white/80">A pagar até o fim do mês</p>
        <p className="relative text-4xl font-extrabold tracking-tight tabular-nums">{brl(r.aPagarMes)}</p>
        <div className="relative mt-5 flex gap-6 border-t border-white/20 pt-4 text-sm">
          <div>
            <p className="text-xl font-extrabold tabular-nums">{brl(r.pagoMes)}</p>
            <p className="text-white/75">pago no mês</p>
          </div>
          <div>
            <p className="text-xl font-extrabold">{r.abertas.length}</p>
            <p className="text-white/75">em aberto</p>
          </div>
          {r.atrasadas > 0 && (
            <div>
              <p className="flex items-center gap-1 text-xl font-extrabold">
                <CircleAlert className="size-5" /> {r.atrasadas}
              </p>
              <p className="text-white/75">{r.atrasadas === 1 ? "atrasada" : "atrasadas"}</p>
            </div>
          )}
        </div>
      </div>

      <Secao titulo="Em aberto">
        {r.abertas.length ? (
          <Cartao className="p-2">
            <ul>
              {r.abertas.map((c) => (
                <LinhaConta key={c.id} c={c} pagar={acoes.pagarConta} cancelar={acoes.cancelarConta} />
              ))}
            </ul>
          </Cartao>
        ) : (
          <Cartao>
            <Vazio icone={Wallet}>Nenhuma conta em aberto. Tudo pago ✨</Vazio>
          </Cartao>
        )}
      </Secao>

      <Cartao>
        <div className="mb-4 flex items-center gap-3">
          <span className="flex size-10 items-center justify-center rounded-2xl bg-acento-claro text-acento">
            <Plus className="size-5" />
          </span>
          <div>
            <h2 className="text-lg font-extrabold tracking-tight">Nova conta</h2>
            <p className="text-[13px] text-suave">Ou mande no bot: “conta de luz 230 vence dia 25”.</p>
          </div>
        </div>
        <form action={acoes.criarConta} className="space-y-3">
          <input name="descricao" required placeholder="Ex.: Conta de luz, Boleto da escola" className={campo} />
          <div className="grid grid-cols-2 gap-2">
            <input name="valor" inputMode="decimal" placeholder="Valor (R$)" className={campo} />
            <input name="vencimento" type="date" required className={campo} />
          </div>
          <input name="codigo" placeholder="Código de barras ou Pix (opcional)" className={campo} />
          <label className="flex cursor-pointer items-center gap-2 px-1 text-sm font-medium text-suave">
            <input type="checkbox" name="recorrente" value="true" className="size-4 accent-[var(--acento)]" /> Vence todo mês
          </label>
          <button className={`${botao} w-full`}>
            <Receipt className="size-4" /> Anotar conta
          </button>
        </form>
      </Cartao>

      {pagas.length > 0 && (
        <Secao titulo="Pagas">
          <ul className="space-y-2">
            {pagas.map((c) => (
              <li key={c.id} className="flex items-center gap-3 px-1 text-sm">
                <Check className="size-4 shrink-0 text-ok" strokeWidth={3} />
                <span className="min-w-0 flex-1 truncate">{c.descricao}</span>
                <span className="shrink-0 font-semibold tabular-nums text-suave">{brl(c.valor)}</span>
              </li>
            ))}
          </ul>
        </Secao>
      )}
    </div>
  );
}

/* ───────────────────────── Casa (aparelhos) ───────────────────────── */

function tipoAparelho(nome: string) {
  const n = nome.toLowerCase();
  if (n === "ar" || n.startsWith("ar ")) return "ar";
  if (n.includes("tv") || n.includes("televis")) return "tv";
  if (n.includes("luz") || n.includes("lâmpada") || n.includes("lampada")) return "luz";
  return "outro";
}

function IconeAparelho({ nome }: { nome: string }) {
  const props = { className: "size-5", strokeWidth: 2.2 };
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

const nomeBonito = (n: string) => (n.length <= 3 ? n.toUpperCase() : n.charAt(0).toUpperCase() + n.slice(1));

function BotaoComando({
  comandar,
  comando,
  rotulo,
  icone: IconeB,
  forte = false,
  soIcone = false,
}: {
  comandar: Acao;
  comando: string;
  rotulo: string;
  icone: LucideIcon;
  forte?: boolean;
  soIcone?: boolean;
}) {
  return (
    <form action={comandar} className="contents">
      <input type="hidden" name="comando" value={comando} />
      <button
        aria-label={soIcone ? rotulo : undefined}
        title={rotulo}
        className={`flex flex-1 items-center justify-center gap-1.5 rounded-2xl px-3 py-2.5 text-sm font-semibold transition active:scale-[0.97] ${
          forte ? "bg-acento text-white hover:bg-acento-forte" : "bg-cartao-2 text-tinta hover:bg-borda"
        }`}
      >
        <IconeB className="size-4" /> {!soIcone && rotulo}
      </button>
    </form>
  );
}

export function BotoesAparelho({ a, comandar, compacto = false }: { a: Aparelho; comandar: Acao; compacto?: boolean }) {
  const tipo = tipoAparelho(a.nome_alexa);
  const artigo = tipo === "tv" || tipo === "luz" ? "a" : "o";
  return (
    <div className={`rounded-[26px] border border-borda bg-cartao ${compacto ? "p-4" : "p-5"}`}>
      <div className="flex items-center gap-3">
        <span className="flex size-11 items-center justify-center rounded-2xl bg-acento-claro text-acento">
          <IconeAparelho nome={a.nome_alexa} />
        </span>
        <div>
          <p className="font-bold">{nomeBonito(a.nome_alexa)}</p>
          {!compacto && <p className="text-[12px] text-suave">pela Alexa</p>}
        </div>
      </div>
      <div className="mt-4 flex gap-2">
        <BotaoComando comandar={comandar} comando={`liga ${artigo} ${a.nome_alexa}`} rotulo="Ligar" icone={Power} forte soIcone={compacto} />
        <BotaoComando comandar={comandar} comando={`desliga ${artigo} ${a.nome_alexa}`} rotulo="Desligar" icone={PowerOff} soIcone={compacto} />
      </div>
      {tipo === "tv" && !compacto && (
        <div className="mt-2 flex gap-2">
          <BotaoComando comandar={comandar} comando="abaixa o volume da tv" rotulo="Volume −" icone={Volume1} />
          <BotaoComando comandar={comandar} comando="aumenta o volume da tv" rotulo="Volume +" icone={Volume2} />
        </div>
      )}
    </div>
  );
}

export function TelaCasa({ aparelhos, recentes, comandar }: { aparelhos: Aparelho[]; recentes: ComandoRecente[]; comandar: Acao }) {
  return (
    <div className="space-y-8">
      <Secao titulo="Aparelhos">
        {aparelhos.length ? (
          <div className="grid gap-3 sm:grid-cols-2">
            {aparelhos.map((a) => (
              <BotoesAparelho key={a.id} a={a} comandar={comandar} />
            ))}
          </div>
        ) : (
          <Cartao>
            <Vazio icone={Power}>Nenhum aparelho cadastrado ainda.</Vazio>
          </Cartao>
        )}
      </Secao>

      <Cartao className="bg-cartao-2">
        <p className="text-sm font-bold">Também pelo bot, com hora</p>
        <p className="mt-1 text-sm leading-relaxed text-suave">
          “liga o ar às 22h”, “desliga a TV daqui 1 hora”, “liga o ar todo dia às 18h”. Os agendados aparecem em Lembretes com 🏠.
        </p>
      </Cartao>

      {recentes.length > 0 && (
        <Secao titulo="Últimos comandos">
          <ul className="space-y-2">
            {recentes.map((c) => (
              <li key={c.id} className="flex items-center gap-3 px-1 text-sm">
                {c.status === "enviado" ? <Check className="size-4 shrink-0 text-ok" strokeWidth={3} /> : <Power className="size-4 shrink-0 text-suave" />}
                <span className="min-w-0 flex-1 truncate">{c.comando}</span>
                <span className="shrink-0 text-xs text-suave">
                  {new Intl.DateTimeFormat("pt-BR", { timeZone: FUSO, hour: "2-digit", minute: "2-digit" }).format(new Date(c.criado_em))}
                </span>
              </li>
            ))}
          </ul>
        </Secao>
      )}
    </div>
  );
}
