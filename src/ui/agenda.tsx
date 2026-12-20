import Link from "next/link";
import {
  Bell,
  ChevronLeft,
  ChevronRight,
  House,
  Receipt,
  Repeat,
  X,
} from "lucide-react";
import { botao, campo, Linhas, Painel } from "@/components";
import { FUSO, ROTULO_RECORRENCIA } from "@/lib/datas";
import { Coelho } from "@/ui/ilustracoes";
import { brl, diasAte, hojeISO, type Conta } from "@/ui/telas-casa";

type Acao = (dados: FormData) => void | Promise<void>;

export type LembreteAgenda = {
  id: string;
  texto: string;
  quando: string;
  recorrencia: string | null;
  destinatarios?: string[];
  status?: string;
};

type Evento = {
  chave: string;
  dia: string; // AAAA-MM-DD
  hora: string | null; // HH:MM
  titulo: string;
  tipo: "lembrete" | "casa" | "conta" | "avisado";
  tom: string;
  lembrete?: LembreteAgenda;
  conta?: Conta;
};

const MESES = [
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
const SEMANA = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
const SEMANA_LONGA = [
  "domingo",
  "segunda-feira",
  "terça-feira",
  "quarta-feira",
  "quinta-feira",
  "sexta-feira",
  "sábado",
];

const horaFmt = new Intl.DateTimeFormat("pt-BR", {
  timeZone: FUSO,
  hour: "2-digit",
  minute: "2-digit",
});
const iso = (a: number, m: number, d: number) =>
  new Date(Date.UTC(a, m, d)).toISOString().slice(0, 10);

/** Primeiro e último dia do mês (AAAA-MM). */
export function limitesDoMes(mes: string) {
  const [a, m] = mes.split("-").map(Number);
  return { inicio: iso(a, m - 1, 1), fim: iso(a, m, 0) };
}

/** Mês vizinho: deslocamento em meses a partir de AAAA-MM. */
export function mesVizinho(mes: string, delta: number) {
  const [a, m] = mes.split("-").map(Number);
  return iso(a, m - 1 + delta, 1).slice(0, 7);
}

/** Abre os lembretes repetidos em ocorrências dentro do mês e junta os vencimentos das contas. */
function eventosDoMes(
  mes: string,
  lembretes: LembreteAgenda[],
  contas: Conta[],
): Map<string, Evento[]> {
  const { inicio, fim } = limitesDoMes(mes);
  const mapa = new Map<string, Evento[]>();
  const pôr = (e: Evento) => mapa.set(e.dia, [...(mapa.get(e.dia) ?? []), e]);

  for (const l of lembretes) {
    const primeiro = hojeISO(new Date(l.quando));
    const hora = horaFmt.format(new Date(l.quando));
    const casa = l.texto.startsWith("🏠");
    const titulo = l.texto.replace(/^🏠\s*/, "");
    const passado = l.status && l.status !== "pendente";
    const base = {
      hora,
      titulo,
      lembrete: l,
      tipo: (passado
        ? "avisado"
        : casa
          ? "casa"
          : "lembrete") as Evento["tipo"],
      tom: passado ? "text-suave" : casa ? "text-violet-500" : "text-ceu",
    };
    if (!l.recorrencia || passado) {
      if (primeiro >= inicio && primeiro <= fim)
        pôr({ ...base, chave: `${l.id}-${primeiro}`, dia: primeiro });
      continue;
    }
    const [a, m, d] = primeiro.split("-").map(Number);
    for (let n = 0; n < 400; n++) {
      const dia =
        l.recorrencia === "diaria"
          ? iso(a, m - 1, d + n)
          : l.recorrencia === "semanal"
            ? iso(a, m - 1, d + 7 * n)
            : iso(
                a,
                m - 1 + n,
                Math.min(d, new Date(Date.UTC(a, m + n, 0)).getUTCDate()),
              );
      if (dia > fim) break;
      if (dia >= inicio) pôr({ ...base, chave: `${l.id}-${dia}`, dia });
    }
  }

  for (const c of contas) {
    if (c.status === "cancelada" || c.vencimento < inicio || c.vencimento > fim)
      continue;
    const n = diasAte(c.vencimento);
    const tom =
      c.status === "paga"
        ? "text-ok"
        : c.prevista
          ? "text-suave"
          : n < 0
            ? "text-alerta"
            : n <= 3
              ? "text-atencao"
              : "text-tinta";
    pôr({
      chave: `c-${c.id}`,
      dia: c.vencimento,
      hora: null,
      titulo: `${c.descricao}${c.valor != null ? ` ${brl(c.valor)}` : ""}`,
      tipo: "conta",
      tom,
      conta: c,
    });
  }

  for (const lista of mapa.values())
    lista.sort((x, y) => (x.hora ?? "00:00").localeCompare(y.hora ?? "00:00"));
  return mapa;
}

const COR_FUNDO: Record<string, string> = {
  "text-ceu": "bg-ceu/12",
  "text-acento": "bg-acento/12",
  "text-violet-500": "bg-violet-500/12",
  "text-alerta": "bg-alerta/14",
  "text-atencao": "bg-atencao/14",
  "text-ok": "bg-ok/12",
  "text-tinta": "bg-cartao-2",
  "text-suave": "bg-cartao-2",
};
const COR_PONTO: Record<string, string> = {
  "text-ceu": "bg-ceu",
  "text-acento": "bg-acento",
  "text-violet-500": "bg-violet-500",
  "text-alerta": "bg-alerta",
  "text-atencao": "bg-atencao",
  "text-ok": "bg-ok",
  "text-tinta": "bg-tinta",
  "text-suave": "bg-suave",
};

function IconeEvento({ e }: { e: Evento }) {
  const cls = "size-3.5 shrink-0";
  if (e.tipo === "conta") return <Receipt className={cls} />;
  if (e.tipo === "casa") return <House className={cls} />;
  return <Bell className={cls} />;
}

export function TelaAgenda({
  base,
  mes,
  dia,
  lembretes,
  contas,
  membros,
  acoes,
}: {
  base: string;
  mes: string; // AAAA-MM
  dia: string; // AAAA-MM-DD selecionado
  lembretes: LembreteAgenda[];
  contas: Conta[];
  membros: { id: string; nome: string }[];
  acoes: { criarLembrete: Acao; cancelarLembrete: Acao };
}) {
  const hoje = hojeISO();
  const [a, m] = mes.split("-").map(Number);
  const eventos = eventosDoMes(mes, lembretes, contas);
  const primeiroDow = new Date(Date.UTC(a, m - 1, 1)).getUTCDay();
  const diasNoMes = new Date(Date.UTC(a, m, 0)).getUTCDate();
  const celulas = Array.from(
    { length: Math.ceil((primeiroDow + diasNoMes) / 7) * 7 },
    (_, i) => iso(a, m - 1, i - primeiroDow + 1),
  );
  const doDia = eventosDoMes(dia.slice(0, 7), lembretes, contas).get(dia) ?? [];
  const [, dm, dd] = dia.split("-").map(Number);
  const dowDia = new Date(
    Date.UTC(Number(dia.slice(0, 4)), dm - 1, dd),
  ).getUTCDay();
  const url = (mm: string, d?: string) =>
    `${base}/lembretes?m=${mm}${d ? `&d=${d}` : ""}`;
  const nome = (id: string) =>
    membros.find((x) => x.id === id)?.nome.split(" ")[0] ?? "?";
  const totalMes = [...eventos.values()].reduce((t, l) => t + l.length, 0);

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      <Painel
        titulo={`${MESES[m - 1].charAt(0).toUpperCase() + MESES[m - 1].slice(1)} de ${a}`}
        meta={
          <span className="flex items-center gap-1">
            <Link
              href={url(mesVizinho(mes, -1))}
              aria-label="Mês anterior"
              className="flex size-8 items-center justify-center rounded-full transition hover:bg-cartao-2 hover:text-tinta"
            >
              <ChevronLeft className="size-4" />
            </Link>
            <Link
              href={url(hoje.slice(0, 7), hoje)}
              className="rounded-full px-3 py-1 text-[13px] font-bold transition hover:bg-cartao-2 hover:text-tinta"
            >
              Hoje
            </Link>
            <Link
              href={url(mesVizinho(mes, 1))}
              aria-label="Próximo mês"
              className="flex size-8 items-center justify-center rounded-full transition hover:bg-cartao-2 hover:text-tinta"
            >
              <ChevronRight className="size-4" />
            </Link>
          </span>
        }
        semPadding
        className="lg:col-span-8 xl:col-span-9"
      >
        <div className="grid grid-cols-7 border-b border-borda text-center text-[12px] font-bold text-suave">
          {SEMANA.map((s) => (
            <span key={s} className="py-2">
              {s}
            </span>
          ))}
        </div>
        <ol className="grid grid-cols-7">
          {celulas.map((d, i) => {
            const doMes = d.slice(0, 7) === mes;
            const lista = eventos.get(d) ?? [];
            const selecionado = d === dia;
            const ehHoje = d === hoje;
            return (
              <li
                key={d}
                className={`min-w-0 border-borda ${i % 7 ? "border-l" : ""} ${i >= 7 ? "border-t" : ""}`}
              >
                <Link
                  href={url(mes, d)}
                  aria-current={selecionado ? "date" : undefined}
                  aria-label={`${Number(d.slice(8))} de ${MESES[Number(d.slice(5, 7)) - 1]}, ${lista.length} ${lista.length === 1 ? "item" : "itens"}`}
                  className={`flex h-full min-h-[64px] flex-col gap-1 p-1.5 transition sm:min-h-[112px] sm:p-2 ${
                    selecionado ? "bg-acento-claro" : "hover:bg-cartao-2"
                  } ${doMes ? "" : "opacity-40"}`}
                >
                  <span
                    className={`flex size-7 items-center justify-center self-start rounded-full text-[13px] font-bold ${
                      ehHoje
                        ? "bg-acento text-white dark:text-fundo"
                        : selecionado
                          ? "text-acento"
                          : ""
                    }`}
                  >
                    {Number(d.slice(8))}
                  </span>
                  {/* celular: pontinhos */}
                  <span className="flex flex-wrap gap-0.5 sm:hidden">
                    {lista.slice(0, 4).map((e) => (
                      <span
                        key={e.chave}
                        className={`size-1.5 rounded-full ${COR_PONTO[e.tom]}`}
                      />
                    ))}
                  </span>
                  {/* computador: etiquetas */}
                  <span className="hidden flex-col gap-0.5 sm:flex">
                    {lista.slice(0, 3).map((e) => (
                      <span
                        key={e.chave}
                        className={`flex min-w-0 items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-semibold ${e.tom} ${COR_FUNDO[e.tom]}`}
                      >
                        <IconeEvento e={e} />
                        <span className="truncate">{e.titulo}</span>
                      </span>
                    ))}
                    {lista.length > 3 && (
                      <span className="px-1.5 text-[11px] font-semibold text-suave">
                        +{lista.length - 3}
                      </span>
                    )}
                  </span>
                </Link>
              </li>
            );
          })}
        </ol>
        <div className="flex flex-wrap gap-x-4 gap-y-1 border-t border-borda px-5 py-2.5 text-[12px] text-suave">
          <span className="flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-ceu" /> lembrete
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-violet-500" /> casa (Alexa)
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-atencao" /> conta a vencer
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-alerta" /> atrasada
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-ok" /> paga
          </span>
          <span className="ml-auto">{totalMes} no mês</span>
        </div>
      </Painel>

      <div className="space-y-4 lg:col-span-4 xl:col-span-3">
        <Painel
          titulo={`${dia === hoje ? "Hoje, " : ""}${SEMANA_LONGA[dowDia]}, ${dd} de ${MESES[dm - 1]}`}
          meta={`${doDia.length} ${doDia.length === 1 ? "item" : "itens"}`}
        >
          {doDia.length ? (
            <Linhas className="-my-3">
              {doDia.map((e) => (
                <li key={e.chave} className="flex items-start gap-3 py-3">
                  <span
                    className={`mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full ${COR_FUNDO[e.tom]} ${e.tom}`}
                  >
                    <IconeEvento e={e} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-bold leading-snug">{e.titulo}</p>
                    <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[13px] text-suave">
                      {e.hora && <span>{e.hora}</span>}
                      {e.tipo === "conta" && (
                        <span className={e.tom}>
                          {e.conta?.status === "paga"
                            ? "paga"
                            : e.conta?.prevista
                              ? "previsão"
                              : diasAte(e.dia) < 0
                                ? "atrasada"
                                : "vence neste dia"}
                        </span>
                      )}
                      {e.tipo === "casa" && <span>pela Alexa</span>}
                      {e.tipo === "avisado" && <span>já avisado</span>}
                      {e.lembrete?.recorrencia && (
                        <span className="inline-flex items-center gap-1">
                          <Repeat className="size-3" />{" "}
                          {ROTULO_RECORRENCIA[e.lembrete.recorrencia]}
                        </span>
                      )}
                      {e.lembrete?.destinatarios?.length ? (
                        <span>
                          para {e.lembrete.destinatarios.map(nome).join(" e ")}
                        </span>
                      ) : null}
                    </p>
                  </div>
                  {e.lembrete &&
                    (e.tipo === "lembrete" || e.tipo === "casa") && (
                      <form action={acoes.cancelarLembrete}>
                        <input type="hidden" name="id" value={e.lembrete.id} />
                        <button
                          aria-label={
                            e.lembrete.recorrencia
                              ? `Cancelar ${e.titulo} e as repetições`
                              : `Cancelar ${e.titulo}`
                          }
                          title={
                            e.lembrete.recorrencia
                              ? "Cancela todas as repetições"
                              : "Cancelar"
                          }
                          className="flex size-8 items-center justify-center rounded-full text-suave transition hover:bg-alerta/10 hover:text-alerta"
                        >
                          <X className="size-4" />
                        </button>
                      </form>
                    )}
                </li>
              ))}
            </Linhas>
          ) : (
            <div className="flex flex-col items-center py-3 text-center">
              <Coelho pose="cha" className="w-24" />
              <p className="mt-2 text-[14px] text-suave">
                Dia livre. Dá tempo de um chá.
              </p>
            </div>
          )}
        </Painel>

        <Painel titulo="Marcar neste dia">
          <form action={acoes.criarLembrete} className="space-y-3">
            <input
              name="texto"
              required
              placeholder="O que lembrar"
              aria-label="O que lembrar"
              className={campo}
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                key={dia}
                name="quando"
                type="datetime-local"
                required
                defaultValue={`${dia}T09:00`}
                aria-label="Quando"
                className={campo}
              />
              <select
                name="recorrencia"
                className={campo}
                defaultValue=""
                aria-label="Repetir"
              >
                <option value="">Uma vez</option>
                <option value="diaria">Todo dia</option>
                <option value="semanal">Toda semana</option>
                <option value="mensal">Todo mês</option>
              </select>
            </div>
            <fieldset>
              <legend className="mb-2 text-[13px] text-suave">Para quem</legend>
              <div className="flex flex-wrap gap-2">
                {membros.map((mb) => (
                  <label
                    key={mb.id}
                    className="flex cursor-pointer items-center gap-2 rounded-full border border-borda bg-cartao px-3.5 py-1.5 text-[14px] font-semibold transition has-[:checked]:border-acento has-[:checked]:bg-acento-claro has-[:checked]:text-acento"
                  >
                    <input
                      type="checkbox"
                      name="destinatarios"
                      value={mb.id}
                      defaultChecked
                      className="sr-only"
                    />
                    {mb.nome}
                  </label>
                ))}
              </div>
            </fieldset>
            <button className={`${botao} w-full`}>
              <Bell className="size-4" /> Marcar
            </button>
          </form>
          <p className="mt-3 text-[13px] text-suave">
            Pelo bot também: “me lembra dia 28 às 10h de levar o carro na
            revisão”.
          </p>
        </Painel>
      </div>
    </div>
  );
}

/** Valida ?m=AAAA-MM e ?d=AAAA-MM-DD; sem eles, o mês e o dia de hoje. */
export function lerMesEDia(m?: string, d?: string) {
  const hoje = hojeISO();
  const dia = d && /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : null;
  const mes = m && /^\d{4}-\d{2}$/.test(m) ? m : (dia ?? hoje).slice(0, 7);
  return { mes, dia: dia ?? (mes === hoje.slice(0, 7) ? hoje : `${mes}-01`) };
}
