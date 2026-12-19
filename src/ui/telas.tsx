import Link from "next/link";
import {
  ArrowUpRight,
  Bell,
  CalendarClock,
  Check,
  CheckCheck,
  LogOut,
  MessageCircle,
  Plus,
  Repeat,
  Sparkles,
  Trash2,
  TriangleAlert,
  X,
} from "lucide-react";
import { Avatar, botao, botaoFantasma, campo, Cartao, estiloLista, SeloData, Secao, Vazio } from "@/components";
import { hojePorExtenso, partesData, ROTULO_RECORRENCIA, saudacao } from "@/lib/datas";
import { Nav } from "@/ui/nav";
import { BotoesAparelho, brl, LinhaConta, resumoContas, type Aparelho, type Conta } from "@/ui/telas-casa";

type Acao = (dados: FormData) => void | Promise<void>;

export type Lembrete = { id: string; texto: string; quando: string; recorrencia: string | null; destinatarios?: string[] };
export type ResumoLista = { id: string; nome: string; abertos: number };
export type Item = { id: string; texto: string; quantidade: string | null; feito: boolean };
export type MembroSimples = { id: string; nome: string };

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
  return (
    <div className="mx-auto flex min-h-dvh max-w-2xl flex-col px-5 pb-32 pt-[max(env(safe-area-inset-top),1.5rem)]">
      {aviso}
      <header className="mb-7 flex items-center justify-between gap-4">
        <div className="min-w-0">
          <p className="text-[13px] font-medium text-suave">{hojePorExtenso()}</p>
          <h1 className="truncate text-[28px] font-extrabold leading-tight tracking-tight">
            {saudacao()}, {nome.split(" ")[0]}
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <Avatar nome={nome} tamanho="size-11" />
          <form action={sair}>
            <button
              aria-label="Sair"
              className="flex size-11 items-center justify-center rounded-full border border-borda bg-cartao text-suave transition hover:text-tinta"
            >
              <LogOut className="size-[18px]" />
            </button>
          </form>
        </div>
      </header>
      {children}
      <Nav base={base} />
    </div>
  );
}

/* ───────────────────────── Início ───────────────────────── */

export function TelaInicio({
  base,
  lembretes,
  listas,
  contas = [],
  aparelhos = [],
  acoes,
}: {
  base: string;
  lembretes: Lembrete[];
  listas: ResumoLista[];
  contas?: Conta[];
  aparelhos?: Aparelho[];
  acoes?: { pagarConta: Acao; comandar: Acao };
}) {
  const [proximo, ...demais] = lembretes;
  const pendentes = listas.reduce((t, l) => t + l.abertos, 0);
  const rc = resumoContas(contas);
  const destaqueContas = (rc.urgentes.length ? rc.urgentes : rc.abertas).slice(0, 3);

  return (
    <div className="space-y-8">
      {/* Destaque: o próximo lembrete */}
      <Link
        href={`${base}/lembretes`}
        className="gradiente-casa relative block overflow-hidden rounded-[32px] p-6 text-white shadow-[0_24px_48px_-20px] shadow-acento/70 transition active:scale-[0.99]"
      >
        <div className="absolute -right-10 -top-10 size-40 rounded-full bg-white/10 blur-2xl" />
        <div className="relative flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/18 px-3 py-1 text-xs font-semibold backdrop-blur">
            <CalendarClock className="size-3.5" /> Próximo
          </span>
          <ArrowUpRight className="size-5 opacity-80" />
        </div>
        {proximo ? (
          <>
            <p className="relative mt-6 text-2xl font-extrabold leading-snug tracking-tight">{proximo.texto}</p>
            <p className="relative mt-2 text-sm font-medium text-white/85">
              {partesData(proximo.quando).relativo} às {partesData(proximo.quando).hora}
              {proximo.recorrencia && ` · ${ROTULO_RECORRENCIA[proximo.recorrencia] ?? proximo.recorrencia}`}
            </p>
          </>
        ) : (
          <p className="relative mt-6 text-2xl font-extrabold tracking-tight">Tudo em dia por aqui ✨</p>
        )}
        <div className="relative mt-6 flex gap-6 border-t border-white/20 pt-4 text-sm">
          <div>
            <p className="text-2xl font-extrabold">{lembretes.length}</p>
            <p className="text-white/75">lembretes</p>
          </div>
          <div>
            <p className="text-2xl font-extrabold">{pendentes}</p>
            <p className="text-white/75">itens nas listas</p>
          </div>
          <div>
            <p className="text-2xl font-extrabold tabular-nums">{rc.abertas.length}</p>
            <p className="text-white/75">contas abertas</p>
          </div>
        </div>
      </Link>

      <Secao
        titulo="Contas"
        acao={
          <Link href={`${base}/contas`} className="text-sm font-semibold text-acento">
            {rc.aPagarMes > 0 ? `${brl(rc.aPagarMes)} no mês` : "Ver todas"}
          </Link>
        }
      >
        {destaqueContas.length ? (
          <Cartao className="p-2">
            <ul>
              {destaqueContas.map((c) => (
                <LinhaConta key={c.id} c={c} pagar={acoes?.pagarConta} />
              ))}
            </ul>
          </Cartao>
        ) : (
          <Cartao>
            <Vazio icone={CheckCheck}>Nenhuma conta em aberto.</Vazio>
          </Cartao>
        )}
      </Secao>

      {aparelhos.length > 0 && acoes && (
        <Secao
          titulo="Casa"
          acao={
            <Link href={`${base}/casa`} className="text-sm font-semibold text-acento">
              Aparelhos
            </Link>
          }
        >
          <div className="grid grid-cols-2 gap-3">
            {aparelhos.slice(0, 4).map((a) => (
              <BotoesAparelho key={a.id} a={a} comandar={acoes.comandar} compacto />
            ))}
          </div>
        </Secao>
      )}

      <Secao
        titulo="Listas"
        acao={
          <Link href={`${base}/listas`} className="text-sm font-semibold text-acento">
            Ver todas
          </Link>
        }
      >
        <div className="grid grid-cols-3 gap-3">
          {listas.map((lista) => {
            const { icone: Icone, cor, fundo } = estiloLista(lista.nome);
            return (
              <Link
                key={lista.id}
                href={`${base}/listas?l=${lista.id}`}
                className="flex min-w-0 flex-col rounded-[26px] border border-borda bg-cartao p-4 transition hover:border-acento/40 active:scale-[0.98]"
              >
                <span className={`flex size-11 items-center justify-center rounded-2xl ${fundo} ${cor}`}>
                  <Icone className="size-5" strokeWidth={2.2} />
                </span>
                <p className="mt-5 text-3xl font-extrabold tracking-tight">{lista.abertos}</p>
                <p className="truncate text-sm font-medium text-suave">{lista.nome}</p>
              </Link>
            );
          })}
        </div>
      </Secao>

      <Secao titulo="Agenda">
        {demais.length ? (
          <Cartao className="p-2">
            <ul>
              {demais.map((l) => (
                <LinhaLembrete key={l.id} l={l} />
              ))}
            </ul>
          </Cartao>
        ) : (
          <Cartao>
            <Vazio icone={CalendarClock}>Nada mais na agenda.</Vazio>
          </Cartao>
        )}
      </Secao>

      <a
        href="https://t.me/centralcasa_melo_bot"
        target="_blank"
        rel="noreferrer"
        className="flex items-start gap-4 rounded-[28px] border border-sky-500/25 bg-sky-500/8 p-5 transition hover:border-sky-500/50"
      >
        <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-[#229ed9] text-white">
          <MessageCircle className="size-5" strokeWidth={2.4} />
        </span>
        <div className="text-sm">
          <p className="font-bold">Fale com a casa pelo Telegram</p>
          <p className="mt-1 leading-relaxed text-suave">
            Escreva do seu jeito: “põe leite na lista”, “semana que vem preciso renovar a CNH”, “o que é DDA?”. Tudo aparece aqui.
          </p>
        </div>
      </a>
    </div>
  );
}

function LinhaLembrete({ l, extra, nomes }: { l: Lembrete; extra?: React.ReactNode; nomes?: string[] }) {
  const p = partesData(l.quando);
  return (
    <li className="flex items-center gap-3 rounded-[20px] p-3 transition hover:bg-cartao-2">
      <SeloData iso={l.quando} />
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold">{l.texto}</p>
        <p className="mt-0.5 flex items-center gap-1.5 overflow-hidden whitespace-nowrap text-[13px] text-suave">
          {p.relativo}, {p.hora}
          {l.recorrencia && (
            <span className="inline-flex items-center gap-1 rounded-full bg-acento-claro px-2 py-0.5 text-[11px] font-semibold text-acento">
              <Repeat className="size-3" /> {ROTULO_RECORRENCIA[l.recorrencia] ?? l.recorrencia}
            </span>
          )}
        </p>
      </div>
      {nomes && (
        <div className="flex -space-x-2">
          {nomes.map((n, i) => (
            <Avatar key={n} nome={n} tamanho="size-7" indice={i} />
          ))}
        </div>
      )}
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
  acoes: { adicionarItem: Acao; alternarItem: Acao; limparFeitos: Acao; criarLista: Acao };
}) {
  const abertos = itens.filter((i) => !i.feito);
  const feitos = itens.filter((i) => i.feito);

  return (
    <div className="space-y-6">
      <div className="sem-barra -mx-5 flex gap-2 overflow-x-auto px-5">
        {listas.map((x) => {
          const { icone: Icone } = estiloLista(x.nome);
          const ativo = x.id === atual?.id;
          return (
            <Link
              key={x.id}
              href={`${base}/listas?l=${x.id}`}
              className={`flex shrink-0 items-center gap-2 rounded-full px-4 py-2.5 text-sm font-semibold transition ${
                ativo ? "bg-tinta text-cartao" : "border border-borda bg-cartao text-suave hover:text-tinta"
              }`}
            >
              <Icone className="size-4" />
              {x.nome}
              {x.abertos > 0 && (
                <span className={`rounded-full px-1.5 text-[11px] ${ativo ? "bg-cartao/20" : "bg-cartao-2"}`}>{x.abertos}</span>
              )}
            </Link>
          );
        })}
      </div>

      {atual && (
        <Cartao className="p-3">
          <div className="flex items-center justify-between px-2 pb-3 pt-1">
            <h2 className="text-xl font-extrabold tracking-tight">{atual.nome}</h2>
            {feitos.length > 0 && (
              <form action={acoes.limparFeitos}>
                <input type="hidden" name="lista_id" value={atual.id} />
                <button className={`${botaoFantasma} hover:text-red-500`}>
                  <Trash2 className="size-4" /> Limpar feitos
                </button>
              </form>
            )}
          </div>

          <form action={acoes.adicionarItem} className="mb-2 flex items-center gap-2 rounded-[22px] bg-cartao-2 p-1.5">
            <input type="hidden" name="lista_id" value={atual.id} />
            <input
              name="texto"
              required
              placeholder="Adicionar item…"
              className="min-w-0 flex-1 bg-transparent px-3 py-2 text-[15px] outline-none placeholder:text-suave/70"
            />
            <input
              name="quantidade"
              placeholder="Qtd."
              className="w-16 rounded-xl bg-cartao px-2 py-2 text-center text-sm outline-none placeholder:text-suave/70"
            />
            <button aria-label="Adicionar" className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-acento text-white transition hover:bg-acento-forte">
              <Plus className="size-5" strokeWidth={2.6} />
            </button>
          </form>

          {itens.length ? (
            <ul>
              {[...abertos, ...feitos].map((i) => (
                <li key={i.id}>
                  <form action={acoes.alternarItem}>
                    <input type="hidden" name="id" value={i.id} />
                    <input type="hidden" name="feito" value={String(i.feito)} />
                    <button className="group flex w-full items-center gap-3 rounded-[18px] px-2 py-3 text-left transition hover:bg-cartao-2">
                      <span
                        className={`flex size-6 shrink-0 items-center justify-center rounded-full border-2 transition ${
                          i.feito ? "border-acento bg-acento text-white" : "border-borda group-hover:border-acento"
                        }`}
                      >
                        {i.feito && <Check className="size-3.5" strokeWidth={3.5} />}
                      </span>
                      <span className={`text-[15px] ${i.feito ? "text-suave line-through decoration-suave/50" : "font-medium"}`}>{i.texto}</span>
                      {i.quantidade && (
                        <span className="ml-auto rounded-full bg-cartao-2 px-2.5 py-0.5 text-xs font-semibold text-suave">{i.quantidade}</span>
                      )}
                    </button>
                  </form>
                </li>
              ))}
            </ul>
          ) : (
            <Vazio icone={CheckCheck}>Lista vazia. Nada faltando!</Vazio>
          )}
        </Cartao>
      )}

      <form action={acoes.criarLista} className="flex gap-2">
        <input name="nome" required placeholder="Nova lista (ex.: Viagem)" className={campo} />
        <button className={botao}>
          <Plus className="size-4" strokeWidth={2.6} /> Criar
        </button>
      </form>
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
    <div className="space-y-8">
      <Cartao>
        <div className="mb-4 flex items-center gap-3">
          <span className="flex size-10 items-center justify-center rounded-2xl bg-acento-claro text-acento">
            <Sparkles className="size-5" />
          </span>
          <h2 className="text-lg font-extrabold tracking-tight">Novo lembrete</h2>
        </div>
        <form action={acoes.criarLembrete} className="space-y-3">
          <input name="texto" required placeholder="O que lembrar? Ex.: pagar a conta de luz" className={campo} />
          <div className="grid grid-cols-2 gap-2">
            <input name="quando" type="datetime-local" required className={campo} />
            <select name="recorrencia" className={campo} defaultValue="">
              <option value="">Uma vez</option>
              <option value="diaria">Todo dia</option>
              <option value="semanal">Toda semana</option>
              <option value="mensal">Todo mês</option>
            </select>
          </div>
          <div className="flex flex-wrap gap-2">
            {membros.map((m, i) => (
              <label
                key={m.id}
                className="flex cursor-pointer items-center gap-2 rounded-full border border-borda bg-cartao-2 py-1.5 pl-1.5 pr-4 text-sm font-semibold transition has-[:checked]:border-acento has-[:checked]:bg-acento-claro has-[:checked]:text-acento"
              >
                <input type="checkbox" name="destinatarios" value={m.id} defaultChecked className="peer sr-only" />
                <Avatar nome={m.nome} tamanho="size-7" indice={i} />
                {m.nome}
              </label>
            ))}
          </div>
          <button className={`${botao} w-full`}>
            <Bell className="size-4" /> Agendar
          </button>
        </form>
      </Cartao>

      <Secao titulo="Agendados">
        {pendentes.length ? (
          <Cartao className="p-2">
            <ul>
              {pendentes.map((l) => (
                <LinhaLembrete
                  key={l.id}
                  l={l}
                  nomes={l.destinatarios?.map(nome)}
                  extra={
                    <form action={acoes.cancelarLembrete}>
                      <input type="hidden" name="id" value={l.id} />
                      <button
                        aria-label="Cancelar"
                        className="flex size-8 items-center justify-center rounded-full text-suave transition hover:bg-red-500/10 hover:text-red-500"
                      >
                        <X className="size-4" />
                      </button>
                    </form>
                  }
                />
              ))}
            </ul>
          </Cartao>
        ) : (
          <Cartao>
            <Vazio icone={Bell}>Nada agendado.</Vazio>
          </Cartao>
        )}
      </Secao>

      {recentes.length > 0 && (
        <Secao titulo="Enviados">
          <ul className="space-y-2">
            {recentes.map((l) => (
              <li key={l.id} className="flex items-center gap-3 px-1 text-sm">
                {l.status === "erro" ? (
                  <TriangleAlert className="size-4 shrink-0 text-alerta" />
                ) : (
                  <CheckCheck className="size-4 shrink-0 text-ok" />
                )}
                <span className="min-w-0 flex-1 truncate">{l.texto}</span>
                <span className="shrink-0 text-xs text-suave">
                  {partesData(l.quando).dia} {partesData(l.quando).mes}
                </span>
              </li>
            ))}
          </ul>
        </Secao>
      )}
    </div>
  );
}
