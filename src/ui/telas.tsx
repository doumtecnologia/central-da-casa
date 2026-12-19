import Link from "next/link";
import { Bell, Check, LogOut, Plus, Repeat, Trash2, X } from "lucide-react";
import {
  Avatar,
  botao,
  botaoFantasma,
  campo,
  campoBase,
  Data,
  estiloLista,
  Linhas,
  LinkSecao,
  Mostrador,
  Painel,
  Vazio,
} from "@/components";
import { FUSO, partesData, ROTULO_RECORRENCIA, saudacao } from "@/lib/datas";
import { BarrasMensais, PorCategoria } from "@/ui/graficos";
import { fraseDoCoelho, MarcaCoelho, RelogioDoMes } from "@/ui/coelho";
import { Coelho, Naipes } from "@/ui/ilustracoes";
import { Lateral, Nav } from "@/ui/nav";
import {
  BotoesAparelho,
  brl,
  diasAte,
  hojeISO,
  LinhaConta,
  resumoContas,
  type Aparelho,
  type Conta,
} from "@/ui/telas-casa";

type Acao = (dados: FormData) => void | Promise<void>;

export type Lembrete = {
  id: string;
  texto: string;
  quando: string;
  recorrencia: string | null;
  destinatarios?: string[];
};
export type ResumoLista = { id: string; nome: string; abertos: number };
export type Item = {
  id: string;
  texto: string;
  quantidade: string | null;
  feito: boolean;
};
export type MembroSimples = { id: string; nome: string };

const dataCabecalho = new Intl.DateTimeFormat("pt-BR", {
  timeZone: FUSO,
  weekday: "long",
  day: "numeric",
  month: "long",
});

/* ───────────────────────── Moldura ───────────────────────── */

export function Moldura({
  nome,
  base,
  sair,
  aviso,
  children,
}: {
  nome: string;
  base: string;
  sair: Acao;
  aviso?: React.ReactNode;
  children: React.ReactNode;
}) {
  const hoje = dataCabecalho.format(new Date());
  const usuario = (
    <div className="flex items-center gap-2">
      <Avatar nome={nome} />
      <span className="min-w-0 flex-1 truncate text-[14px] font-medium">
        {nome.split(" ")[0]}
      </span>
      <form action={sair}>
        <button
          aria-label="Sair"
          className="flex size-9 items-center justify-center rounded-md text-suave transition hover:text-tinta"
        >
          <LogOut className="size-[18px]" />
        </button>
      </form>
    </div>
  );
  return (
    <div className="flex min-h-dvh">
      <Lateral base={base} rodape={usuario} />
      <div className="min-w-0 flex-1">
        {aviso}
        <div className="mx-auto max-w-[1400px] px-4 pb-28 pt-[max(env(safe-area-inset-top),1.25rem)] sm:px-6 lg:px-8 lg:pb-10 lg:pt-7">
          <header className="mb-6 flex items-end justify-between gap-4">
            <div className="min-w-0">
              <p className="text-[13px] text-suave first-letter:uppercase">
                {hoje}
              </p>
              <h1 className="mt-0.5 truncate font-[family-name:var(--font-conto)] text-[30px] leading-tight lg:text-[36px]">
                {saudacao()}, {nome.split(" ")[0]}
              </h1>
            </div>
            <div className="flex items-center gap-1 lg:hidden">
              <MarcaCoelho className="size-9" />
              <Avatar nome={nome} />
              <form action={sair}>
                <button
                  aria-label="Sair"
                  className="flex size-9 items-center justify-center rounded-md text-suave transition hover:text-tinta"
                >
                  <LogOut className="size-[18px]" />
                </button>
              </form>
            </div>
          </header>
          {children}
        </div>
      </div>
      <Nav base={base} />
    </div>
  );
}

/* ───────────────────────── Hoje (cockpit) ───────────────────────── */

const DIA_SEMANA = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];

/** A semana da casa: sete dias a partir de hoje, com o que vence e o que está marcado em cada um. */
function Semana({
  lembretes,
  contas,
}: {
  lembretes: Lembrete[];
  contas: Conta[];
}) {
  const hoje = hojeISO();
  const [a, m, d] = hoje.split("-").map(Number);
  const hora = new Intl.DateTimeFormat("pt-BR", {
    timeZone: FUSO,
    hour: "2-digit",
    minute: "2-digit",
  });
  const dias = Array.from({ length: 7 }, (_, i) => {
    const dt = new Date(Date.UTC(a, m - 1, d + i));
    const iso = dt.toISOString().slice(0, 10);
    return {
      iso,
      semana: DIA_SEMANA[dt.getUTCDay()],
      dia: dt.getUTCDate(),
      contas: contas.filter(
        (c) =>
          c.status === "aberta" &&
          !c.prevista &&
          (i === 0 ? diasAte(c.vencimento) <= 0 : c.vencimento === iso),
      ),
      lembretes: lembretes.filter((l) => hojeISO(new Date(l.quando)) === iso),
    };
  });
  const compacto = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 0 });

  return (
    <div className="sem-barra h-full overflow-x-auto">
      <ol className="grid h-full min-w-[640px] grid-cols-7">
        {dias.map((x, i) => (
          <li
            key={x.iso}
            className={`min-h-[150px] px-2.5 py-2.5 ${i ? "border-l border-borda" : "bg-acento-claro"}`}
          >
            <div className="flex items-baseline gap-1.5">
              <span
                className={`text-[20px] font-semibold leading-none ${i ? "" : "text-acento"}`}
              >
                {x.dia}
              </span>
              <span
                className={`text-[12px] ${i ? "text-suave" : "font-semibold text-acento"}`}
              >
                {i ? x.semana : "hoje"}
              </span>
            </div>
            <ul className="mt-2.5 space-y-1.5 text-[12px] leading-tight">
              {x.contas.map((c) => (
                <li
                  key={c.id}
                  className={`border-l-2 pl-1.5 ${diasAte(c.vencimento) < 0 ? "border-alerta" : "border-atencao"}`}
                >
                  <span className="block truncate font-medium">
                    {c.descricao}
                  </span>
                  <span
                    className={
                      diasAte(c.vencimento) < 0 ? "text-alerta" : "text-atencao"
                    }
                  >
                    R$ {compacto.format(c.valor ?? 0)}
                  </span>
                </li>
              ))}
              {x.lembretes.slice(0, 3).map((l) => (
                <li key={l.id} className="border-l-2 border-borda pl-1.5">
                  <span className="block truncate">
                    {l.texto.replace(/^🏠\s*/, "")}
                  </span>
                  <span className="text-suave">
                    {hora.format(new Date(l.quando))}
                  </span>
                </li>
              ))}
              {x.lembretes.length > 3 && (
                <li className="pl-2 text-suave">+{x.lembretes.length - 3}</li>
              )}
            </ul>
          </li>
        ))}
      </ol>
    </div>
  );
}

export type Atividade = {
  id: string;
  texto: string;
  direcao: string;
  criado_em: string;
  nome?: string | null;
};

export function TelaInicio({
  base,
  lembretes,
  listas,
  contas = [],
  historico = [],
  aparelhos = [],
  atividade = [],
  acoes,
}: {
  base: string;
  lembretes: Lembrete[];
  listas: ResumoLista[];
  contas?: Conta[];
  historico?: Conta[];
  aparelhos?: Aparelho[];
  atividade?: Atividade[];
  acoes?: { pagarConta: Acao; comandar: Acao };
}) {
  const todas = historico.length ? historico : contas;
  const rc = resumoContas(todas);
  const proxima = rc.reais
    .filter((c) => diasAte(c.vencimento) >= 0)
    .sort((a, b) => a.vencimento.localeCompare(b.vencimento))[0];
  const lembretesHoje = lembretes.filter(
    (l) => hojeISO(new Date(l.quando)) === hojeISO(),
  ).length;
  const itens = listas.reduce((t, l) => t + l.abertos, 0);
  const frase = fraseDoCoelho(todas);
  const hora = new Intl.DateTimeFormat("pt-BR", {
    timeZone: FUSO,
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-6 xl:grid-cols-12">
      <section className="relative overflow-hidden rounded-3xl border border-borda bg-cartao md:col-span-6 xl:col-span-12">
        <Naipes className="pointer-events-none absolute right-4 top-3 hidden w-48 opacity-80 sm:block" />
        <div className="flex items-center gap-4 px-5 py-4 sm:gap-6 sm:px-8">
          <Coelho pose={frase.pose} className="w-24 shrink-0 sm:w-32" />
          <div className="min-w-0">
            <p
              className={`font-[family-name:var(--font-conto)] text-[26px] leading-tight sm:text-[34px] ${frase.tom}`}
            >
              {frase.texto}
            </p>
            <p className="mt-1 text-[15px] text-suave">{frase.detalhe}</p>
          </div>
        </div>
      </section>

      {/* relógio + mostradores */}
      <Painel
        titulo="Relógio do mês"
        meta="o ponteiro é hoje"
        className="md:col-span-3 xl:col-span-4"
      >
        <RelogioDoMes contas={todas} />
      </Painel>

      <div className="flex min-w-0 flex-col gap-4 md:col-span-3 xl:col-span-8">
        <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          <Mostrador
            rotulo="Pago no mês"
            valor={brl(rc.pagoMes)}
            tom="text-ok"
            detalhe="com comprovante ou baixa"
          />
          <Mostrador
            rotulo="Atrasadas"
            valor={String(rc.atrasadas.length)}
            tom={rc.atrasadas.length ? "text-alerta" : ""}
            detalhe={
              rc.atrasadas.length
                ? brl(rc.atrasadas.reduce((t, c) => t + (c.valor ?? 0), 0))
                : "nada atrasado"
            }
          />
          <Mostrador
            rotulo="Próximo vencimento"
            valor={
              proxima
                ? diasAte(proxima.vencimento) === 0
                  ? "hoje"
                  : `${diasAte(proxima.vencimento)} ${diasAte(proxima.vencimento) === 1 ? "dia" : "dias"}`
                : "—"
            }
            tom={proxima && diasAte(proxima.vencimento) <= 3 ? "text-ouro" : ""}
            detalhe={proxima ? proxima.descricao : "nenhuma conta à frente"}
          />
          <Mostrador
            rotulo="Itens nas listas"
            valor={String(itens)}
            detalhe={`${lembretesHoje} ${lembretesHoje === 1 ? "lembrete" : "lembretes"} hoje`}
          />
        </div>
        <Painel
          titulo="Precisa de atenção"
          meta={
            rc.urgentes.length
              ? brl(rc.urgentes.reduce((t, c) => t + (c.valor ?? 0), 0))
              : undefined
          }
          className="flex-1"
        >
          {rc.urgentes.length ? (
            <Linhas className="-my-3">
              {rc.urgentes.map((c) => (
                <LinhaConta key={c.id} c={c} pagar={acoes?.pagarConta} />
              ))}
            </Linhas>
          ) : (
            <div className="flex flex-col items-center py-4 text-center">
              <Coelho pose="cha" className="w-28" />
              <p className="mt-2 text-[14px] text-suave">
                Nenhuma conta vencendo nos próximos 3 dias.
              </p>
            </div>
          )}
        </Painel>
      </div>

      <Painel
        titulo="Próximos 7 dias"
        meta="contas e lembretes"
        semPadding
        className="md:col-span-6 xl:col-span-8"
      >
        <Semana lembretes={lembretes} contas={todas} />
      </Painel>

      <Painel
        titulo="Agenda"
        meta={<LinkSecao href={`${base}/lembretes`}>Lembretes</LinkSecao>}
        className="md:col-span-6 xl:col-span-4"
      >
        {lembretes.length ? (
          <Linhas className="-my-3">
            {lembretes.slice(0, 5).map((l) => (
              <LinhaLembrete key={l.id} l={l} />
            ))}
          </Linhas>
        ) : (
          <Vazio>Nada marcado. Dá tempo de um chá.</Vazio>
        )}
      </Painel>

      <Painel
        titulo="Últimos 6 meses"
        meta={
          <span className="flex items-center gap-3">
            <span className="flex items-center gap-1">
              <span className="size-2 rounded-sm bg-ok" /> pago
            </span>
            <span className="flex items-center gap-1">
              <span className="size-2 rounded-sm border border-dashed border-suave" />{" "}
              em aberto
            </span>
          </span>
        }
        className="md:col-span-3 xl:col-span-5"
      >
        <BarrasMensais contas={todas} />
      </Painel>

      <Painel
        titulo="Para onde vai o dinheiro"
        meta="este mês"
        className="md:col-span-3 xl:col-span-3"
      >
        <PorCategoria contas={todas} />
      </Painel>

      {aparelhos.length > 0 && acoes && (
        <Painel
          titulo="Casa"
          meta={<LinkSecao href={`${base}/casa`}>Aparelhos</LinkSecao>}
          className="md:col-span-3 xl:col-span-4"
        >
          <Linhas className="-my-3">
            {aparelhos.slice(0, 4).map((a) => (
              <BotoesAparelho
                key={a.id}
                a={a}
                comandar={acoes.comandar}
                compacto
              />
            ))}
          </Linhas>
        </Painel>
      )}

      <Painel
        titulo="Listas"
        meta={`${itens} ${itens === 1 ? "item" : "itens"} faltando`}
        className="md:col-span-3 xl:col-span-4"
      >
        <Linhas className="-my-3">
          {listas.map((lista) => {
            const { icone: Icone } = estiloLista(lista.nome);
            return (
              <li key={lista.id}>
                <Link
                  href={`${base}/listas?l=${lista.id}`}
                  className="flex items-center gap-3 py-3 transition hover:text-acento"
                >
                  <Icone
                    className="size-[18px] shrink-0 text-suave"
                    strokeWidth={1.8}
                  />
                  <span className="flex-1 font-semibold">{lista.nome}</span>
                  <span className="text-[14px] text-suave">
                    {lista.abertos ? lista.abertos : "completa"}
                  </span>
                </Link>
              </li>
            );
          })}
        </Linhas>
      </Painel>

      <Painel
        titulo="Conversa com o Coelho"
        meta={
          <a
            href="https://t.me/centralcasa_melo_bot"
            target="_blank"
            rel="noreferrer"
            className="font-medium text-acento underline-offset-4 hover:underline"
          >
            Abrir no Telegram
          </a>
        }
        className="md:col-span-6 xl:col-span-4"
      >
        {atividade.length ? (
          <ul className="space-y-2.5">
            {atividade.slice(0, 6).map((m) => (
              <li
                key={m.id}
                className={`flex ${m.direcao === "entrada" ? "justify-end" : ""}`}
              >
                <div
                  className={`max-w-[85%] rounded-lg px-3 py-2 text-[13px] leading-snug ${m.direcao === "entrada" ? "bg-acento-claro text-tinta" : "bg-cartao-2"}`}
                >
                  <p className="line-clamp-3 whitespace-pre-line">
                    {m.texto.replace(/\*/g, "")}
                  </p>
                  <p className="mt-1 text-[11px] text-suave">
                    {m.direcao === "entrada" ? (m.nome ?? "Morador") : "Coelho"}
                    , {hora.format(new Date(m.criado_em))}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <Vazio>As conversas com o Coelho no Telegram aparecem aqui.</Vazio>
        )}
      </Painel>
    </div>
  );
}

function LinhaLembrete({
  l,
  extra,
  nomes,
}: {
  l: Lembrete;
  extra?: React.ReactNode;
  nomes?: string[];
}) {
  const p = partesData(l.quando);
  const daCasa = l.texto.startsWith("🏠");
  return (
    <li className="flex items-start gap-3 py-3">
      <Data quando={l.quando} />
      <div className="min-w-0 flex-1">
        <p className="font-semibold leading-snug">
          {l.texto.replace(/^🏠\s*/, "")}
        </p>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[13px] text-suave">
          <span>
            {p.relativo}, {p.hora}
          </span>
          {daCasa && <span>pela Alexa</span>}
          {l.recorrencia && (
            <span className="inline-flex items-center gap-1">
              <Repeat className="size-3" />{" "}
              {ROTULO_RECORRENCIA[l.recorrencia] ?? l.recorrencia}
            </span>
          )}
          {nomes && nomes.length > 0 && <span>para {nomes.join(" e ")}</span>}
        </p>
      </div>
      {extra}
    </li>
  );
}

/* ───────────────────────── Listas ───────────────────────── */

export function TelaListas({
  base,
  listas,
  atual,
  itens,
  acoes,
}: {
  base: string;
  listas: ResumoLista[];
  atual?: ResumoLista;
  itens: Item[];
  acoes: {
    adicionarItem: Acao;
    alternarItem: Acao;
    limparFeitos: Acao;
    criarLista: Acao;
  };
}) {
  const abertos = itens.filter((i) => !i.feito);
  const feitos = itens.filter((i) => i.feito);

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      <div className="min-w-0 space-y-6 rounded-lg border border-borda bg-cartao p-4 lg:col-span-8">
        <nav
          aria-label="Listas"
          className="sem-barra -mx-5 flex gap-5 overflow-x-auto border-b border-borda px-5"
        >
          {listas.map((x) => {
            const ativo = x.id === atual?.id;
            return (
              <Link
                key={x.id}
                href={`${base}/listas?l=${x.id}`}
                aria-current={ativo ? "page" : undefined}
                className={`-mb-px shrink-0 border-b-2 pb-2.5 text-[15px] font-semibold transition ${
                  ativo
                    ? "border-acento text-tinta"
                    : "border-transparent text-suave hover:text-tinta"
                }`}
              >
                {x.nome}
                {x.abertos > 0 && (
                  <span className="ml-1.5 text-[13px] font-normal text-suave">
                    {x.abertos}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        {atual && (
          <section>
            <form action={acoes.adicionarItem} className="flex gap-2">
              <input type="hidden" name="lista_id" value={atual.id} />
              <input
                name="texto"
                required
                placeholder={`Adicionar em ${atual.nome}`}
                aria-label="Item"
                className={`${campoBase} flex-1`}
              />
              <input
                name="quantidade"
                placeholder="Qtd."
                aria-label="Quantidade"
                className={`${campoBase} w-16 shrink-0 text-center`}
              />
              <button aria-label="Adicionar" className={`${botao} px-3`}>
                <Plus className="size-5" />
              </button>
            </form>

            {itens.length ? (
              <Linhas className="mt-4">
                {[...abertos, ...feitos].map((i) => (
                  <li key={i.id}>
                    <form action={acoes.alternarItem}>
                      <input type="hidden" name="id" value={i.id} />
                      <input
                        type="hidden"
                        name="feito"
                        value={String(i.feito)}
                      />
                      <button className="group flex w-full items-center gap-3 py-3 text-left">
                        <span
                          className={`flex size-5 shrink-0 items-center justify-center rounded border-[1.5px] transition ${
                            i.feito
                              ? "border-acento bg-acento text-white dark:text-fundo"
                              : "border-suave/60 group-hover:border-acento"
                          }`}
                        >
                          {i.feito && (
                            <Check className="size-3.5" strokeWidth={3} />
                          )}
                        </span>
                        <span
                          className={`flex-1 text-[15px] ${i.feito ? "text-suave line-through decoration-suave/50" : ""}`}
                        >
                          {i.texto}
                        </span>
                        {i.quantidade && (
                          <span className="text-[14px] text-suave">
                            {i.quantidade}
                          </span>
                        )}
                      </button>
                    </form>
                  </li>
                ))}
              </Linhas>
            ) : (
              <Vazio>Nada faltando em {atual.nome}.</Vazio>
            )}

            {feitos.length > 0 && (
              <form
                action={acoes.limparFeitos}
                className="mt-2 flex justify-end"
              >
                <input type="hidden" name="lista_id" value={atual.id} />
                <button className={`${botaoFantasma} hover:text-alerta`}>
                  <Trash2 className="size-4" /> Tirar os {feitos.length}{" "}
                  marcados
                </button>
              </form>
            )}
          </section>
        )}
      </div>

      <div className="space-y-4 lg:col-span-4">
        <Painel
          titulo="Todas as listas"
          meta={`${listas.reduce((t, l) => t + l.abertos, 0)} itens faltando`}
        >
          <Linhas className="-my-3">
            {listas.map((l) => {
              const { icone: Icone } = estiloLista(l.nome);
              return (
                <li key={l.id}>
                  <Link
                    href={`${base}/listas?l=${l.id}`}
                    className={`flex items-center gap-3 py-2.5 transition hover:text-acento ${l.id === atual?.id ? "text-acento" : ""}`}
                  >
                    <Icone
                      className="size-[18px] shrink-0 text-suave"
                      strokeWidth={1.8}
                    />
                    <span className="flex-1 font-semibold">{l.nome}</span>
                    <span className="text-[14px] text-suave">
                      {l.abertos || "completa"}
                    </span>
                  </Link>
                </li>
              );
            })}
          </Linhas>
        </Painel>
        <Painel titulo="Nova lista">
          <form action={acoes.criarLista} className="flex gap-2">
            <input
              name="nome"
              required
              placeholder="Viagem, festa da Lola…"
              aria-label="Nome da lista"
              className={campo}
            />
            <button className={botao}>Criar</button>
          </form>
        </Painel>
      </div>
    </div>
  );
}

/* ───────────────────────── Lembretes ───────────────────────── */

export function TelaLembretes({
  membros,
  pendentes,
  recentes,
  acoes,
}: {
  membros: MembroSimples[];
  pendentes: Lembrete[];
  recentes: { id: string; texto: string; quando: string; status: string }[];
  acoes: { criarLembrete: Acao; cancelarLembrete: Acao };
}) {
  const nome = (id: string) => membros.find((m) => m.id === id)?.nome ?? "?";

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      <Painel
        titulo="Marcados"
        meta={String(pendentes.length)}
        className="lg:col-span-7"
      >
        {pendentes.length ? (
          <Linhas className="-my-3">
            {pendentes.map((l) => (
              <LinhaLembrete
                key={l.id}
                l={l}
                nomes={l.destinatarios?.map(nome)}
                extra={
                  <form action={acoes.cancelarLembrete}>
                    <input type="hidden" name="id" value={l.id} />
                    <button
                      aria-label={`Cancelar ${l.texto}`}
                      className="flex size-8 items-center justify-center rounded-md text-suave transition hover:text-alerta"
                    >
                      <X className="size-4" />
                    </button>
                  </form>
                }
              />
            ))}
          </Linhas>
        ) : (
          <Vazio>Nenhum lembrete marcado.</Vazio>
        )}
      </Painel>

      <div className="space-y-4 lg:col-span-5">
        <Painel titulo="Novo lembrete">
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
                name="quando"
                type="datetime-local"
                required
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
                {membros.map((m) => (
                  <label
                    key={m.id}
                    className="flex cursor-pointer items-center gap-2 rounded-md border border-borda bg-cartao px-3 py-1.5 text-[14px] font-medium transition has-[:checked]:border-acento has-[:checked]:bg-acento-claro has-[:checked]:text-acento"
                  >
                    <input
                      type="checkbox"
                      name="destinatarios"
                      value={m.id}
                      defaultChecked
                      className="sr-only"
                    />
                    {m.nome}
                  </label>
                ))}
              </div>
            </fieldset>
            <button className={`${botao} w-full`}>
              <Bell className="size-4" /> Marcar lembrete
            </button>
          </form>
        </Painel>

        {recentes.length > 0 && (
          <Painel titulo="Já avisados">
            <Linhas className="-my-3">
              {recentes.map((l) => (
                <li
                  key={l.id}
                  className="flex items-center gap-3 py-2.5 text-[14px]"
                >
                  <Data quando={l.quando} tom="apagado" />
                  <span className="min-w-0 flex-1 truncate text-suave">
                    {l.texto.replace(/^🏠\s*/, "")}
                  </span>
                  <span
                    className={`text-[12px] ${l.status === "erro" ? "text-alerta" : "text-suave"}`}
                  >
                    {l.status === "erro" ? "não entregue" : "avisado"}
                  </span>
                </li>
              ))}
            </Linhas>
          </Painel>
        )}
      </div>
    </div>
  );
}
