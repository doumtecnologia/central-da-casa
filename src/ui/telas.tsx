import Link from "next/link";
import { Bell, Check, LogOut, Plus, Repeat, Trash2, X } from "lucide-react";
import { Avatar, botao, botaoFantasma, campo, campoBase, Data, estiloLista, Linhas, LinkSecao, Secao, Vazio } from "@/components";
import { FUSO, partesData, ROTULO_RECORRENCIA, saudacao } from "@/lib/datas";
import { Nav } from "@/ui/nav";
import { BotoesAparelho, brl, diasAte, hojeISO, LinhaConta, resumoContas, type Aparelho, type Conta } from "@/ui/telas-casa";

type Acao = (dados: FormData) => void | Promise<void>;

export type Lembrete = { id: string; texto: string; quando: string; recorrencia: string | null; destinatarios?: string[] };
export type ResumoLista = { id: string; nome: string; abertos: number };
export type Item = { id: string; texto: string; quantidade: string | null; feito: boolean };
export type MembroSimples = { id: string; nome: string };

const dataCabecalho = new Intl.DateTimeFormat("pt-BR", { timeZone: FUSO, weekday: "long", day: "numeric", month: "long" });

/* ───────────────────────── Moldura ───────────────────────── */

export function Moldura({ nome, base, sair, aviso, children }: { nome: string; base: string; sair: Acao; aviso?: React.ReactNode; children: React.ReactNode }) {
  const hoje = dataCabecalho.format(new Date());
  return (
    <div className="mx-auto flex min-h-dvh max-w-2xl flex-col px-5 pb-28 pt-[max(env(safe-area-inset-top),1.25rem)]">
      {aviso}
      <header className="mb-8 flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-[13px] text-suave first-letter:uppercase">{hoje}</p>
          <h1 className="mt-0.5 truncate text-[26px] font-bold leading-tight tracking-tight">
            {saudacao()}, {nome.split(" ")[0]}
          </h1>
        </div>
        <div className="flex items-center gap-1">
          <Avatar nome={nome} />
          <form action={sair}>
            <button aria-label="Sair" className="flex size-9 items-center justify-center rounded-md text-suave transition hover:text-tinta">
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

/* ───────────────────────── Hoje (painel da casa) ───────────────────────── */

const DIA_SEMANA = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];

/** A semana da casa: sete dias a partir de hoje, com o que vence e o que está marcado em cada um. */
function Semana({ lembretes, contas, base }: { lembretes: Lembrete[]; contas: Conta[]; base: string }) {
  const hoje = hojeISO();
  const [a, m, d] = hoje.split("-").map(Number);
  const dias = Array.from({ length: 7 }, (_, i) => {
    const dt = new Date(Date.UTC(a, m - 1, d + i));
    const iso = dt.toISOString().slice(0, 10);
    const doDia = contas.filter((c) => c.status === "aberta" && !c.prevista && (i === 0 ? diasAte(c.vencimento) <= 0 : c.vencimento === iso));
    const marcados = lembretes.filter((l) => hojeISO(new Date(l.quando)) === iso).length;
    return {
      iso,
      semana: DIA_SEMANA[dt.getUTCDay()],
      dia: dt.getUTCDate(),
      valor: doDia.reduce((t, c) => t + (c.valor ?? 0), 0),
      contas: doDia.length,
      atrasada: i === 0 && doDia.some((c) => diasAte(c.vencimento) < 0),
      marcados,
    };
  });
  const compacto = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 0 });

  return (
    <section aria-label="Próximos sete dias" className="sem-barra -mx-5 overflow-x-auto px-5">
      <ol className="grid min-w-[340px] grid-cols-7 border-y border-tinta/80">
        {dias.map((x, i) => (
          <li key={x.iso} className={`flex flex-col px-1.5 py-2.5 ${i ? "border-l border-borda" : "bg-acento text-white dark:text-fundo"}`}>
            <span className={`text-[11px] ${i ? "text-suave" : "opacity-75"}`}>{i ? x.semana : "hoje"}</span>
            <span className="text-[20px] font-semibold leading-tight">{x.dia}</span>
            <Link href={`${base}/contas`} className="mt-2 min-h-[30px] text-[11px] leading-tight">
              {x.contas > 0 && (
                <span className={`block font-semibold ${i ? "text-atencao" : ""}`}>
                  {compacto.format(x.valor)}
                </span>
              )}
              {x.marcados > 0 && (
                <span className={`mt-1 flex gap-0.5 ${i ? "text-suave" : "opacity-75"}`} aria-label={`${x.marcados} ${x.marcados === 1 ? "lembrete" : "lembretes"}`}>
                  {Array.from({ length: Math.min(x.marcados, 4) }, (_, k) => (
                    <span key={k} className="size-1.5 rounded-full bg-current" />
                  ))}
                </span>
              )}
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}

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
  const rc = resumoContas(contas);
  const atencao = rc.urgentes;
  const proximasContas = rc.reais.filter((c) => !atencao.includes(c)).slice(0, 3);

  return (
    <div className="space-y-9">
      <Semana lembretes={lembretes} contas={contas} base={base} />

      {atencao.length > 0 && (
        <Secao titulo="Precisa de atenção" acao={<span className="text-[13px] text-suave">{brl(atencao.reduce((t, c) => t + (c.valor ?? 0), 0))}</span>}>
          <Linhas>
            {atencao.map((c) => (
              <LinhaConta key={c.id} c={c} pagar={acoes?.pagarConta} />
            ))}
          </Linhas>
        </Secao>
      )}

      <Secao titulo="Agenda" acao={<LinkSecao href={`${base}/lembretes`}>Lembretes</LinkSecao>}>
        {lembretes.length ? (
          <Linhas>
            {lembretes.slice(0, 5).map((l) => (
              <LinhaLembrete key={l.id} l={l} />
            ))}
          </Linhas>
        ) : (
          <Vazio>Nada marcado para os próximos dias.</Vazio>
        )}
      </Secao>

      <Secao titulo="Próximas contas" acao={<LinkSecao href={`${base}/contas`}>{rc.aPagarMes > 0 ? `${brl(rc.aPagarMes)} no mês` : "Contas"}</LinkSecao>}>
        {proximasContas.length ? (
          <Linhas>
            {proximasContas.map((c) => (
              <LinhaConta key={c.id} c={c} />
            ))}
          </Linhas>
        ) : (
          <Vazio>{atencao.length ? "Nenhuma outra conta em aberto." : "Nenhuma conta em aberto."}</Vazio>
        )}
      </Secao>

      {aparelhos.length > 0 && acoes && (
        <Secao titulo="Casa" acao={<LinkSecao href={`${base}/casa`}>Aparelhos</LinkSecao>}>
          <Linhas>
            {aparelhos.slice(0, 3).map((a) => (
              <BotoesAparelho key={a.id} a={a} comandar={acoes.comandar} compacto />
            ))}
          </Linhas>
        </Secao>
      )}

      <Secao titulo="Listas" acao={<LinkSecao href={`${base}/listas`}>Abrir</LinkSecao>}>
        <Linhas>
          {listas.map((lista) => {
            const { icone: Icone } = estiloLista(lista.nome);
            return (
              <li key={lista.id}>
                <Link href={`${base}/listas?l=${lista.id}`} className="flex items-center gap-3 py-3 transition hover:text-acento">
                  <span className="flex w-9 shrink-0 text-suave">
                    <Icone className="size-5" strokeWidth={1.8} />
                  </span>
                  <span className="flex-1 font-semibold">{lista.nome}</span>
                  <span className="text-[14px] text-suave">{lista.abertos ? `${lista.abertos} ${lista.abertos === 1 ? "item" : "itens"}` : "completa"}</span>
                </Link>
              </li>
            );
          })}
        </Linhas>
      </Secao>

      <p className="border-t border-borda pt-4 text-[13px] leading-relaxed text-suave">
        Tudo aqui também funciona pelo{" "}
        <a href="https://t.me/centralcasa_melo_bot" target="_blank" rel="noreferrer" className="font-medium text-acento underline underline-offset-4">
          bot no Telegram
        </a>
        : “põe leite na lista”, “conta de luz 230 vence dia 25”, “liga o ar às 22h”.
      </p>
    </div>
  );
}

function LinhaLembrete({ l, extra, nomes }: { l: Lembrete; extra?: React.ReactNode; nomes?: string[] }) {
  const p = partesData(l.quando);
  const daCasa = l.texto.startsWith("🏠");
  return (
    <li className="flex items-start gap-3 py-3">
      <Data quando={l.quando} />
      <div className="min-w-0 flex-1">
        <p className="font-semibold leading-snug">{l.texto.replace(/^🏠\s*/, "")}</p>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[13px] text-suave">
          <span>
            {p.relativo}, {p.hora}
          </span>
          {daCasa && <span>pela Alexa</span>}
          {l.recorrencia && (
            <span className="inline-flex items-center gap-1">
              <Repeat className="size-3" /> {ROTULO_RECORRENCIA[l.recorrencia] ?? l.recorrencia}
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
  acoes: { adicionarItem: Acao; alternarItem: Acao; limparFeitos: Acao; criarLista: Acao };
}) {
  const abertos = itens.filter((i) => !i.feito);
  const feitos = itens.filter((i) => i.feito);

  return (
    <div className="space-y-8">
      <nav aria-label="Listas" className="sem-barra -mx-5 flex gap-5 overflow-x-auto border-b border-borda px-5">
        {listas.map((x) => {
          const ativo = x.id === atual?.id;
          return (
            <Link
              key={x.id}
              href={`${base}/listas?l=${x.id}`}
              aria-current={ativo ? "page" : undefined}
              className={`-mb-px shrink-0 border-b-2 pb-2.5 text-[15px] font-semibold transition ${
                ativo ? "border-acento text-tinta" : "border-transparent text-suave hover:text-tinta"
              }`}
            >
              {x.nome}
              {x.abertos > 0 && <span className="ml-1.5 text-[13px] font-normal text-suave">{x.abertos}</span>}
            </Link>
          );
        })}
      </nav>

      {atual && (
        <section>
          <form action={acoes.adicionarItem} className="flex gap-2">
            <input type="hidden" name="lista_id" value={atual.id} />
            <input name="texto" required placeholder={`Adicionar em ${atual.nome}`} aria-label="Item" className={`${campoBase} flex-1`} />
            <input name="quantidade" placeholder="Qtd." aria-label="Quantidade" className={`${campoBase} w-16 shrink-0 text-center`} />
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
                    <input type="hidden" name="feito" value={String(i.feito)} />
                    <button className="group flex w-full items-center gap-3 py-3 text-left">
                      <span
                        className={`flex size-5 shrink-0 items-center justify-center rounded border-[1.5px] transition ${
                          i.feito ? "border-acento bg-acento text-white dark:text-fundo" : "border-suave/60 group-hover:border-acento"
                        }`}
                      >
                        {i.feito && <Check className="size-3.5" strokeWidth={3} />}
                      </span>
                      <span className={`flex-1 text-[15px] ${i.feito ? "text-suave line-through decoration-suave/50" : ""}`}>{i.texto}</span>
                      {i.quantidade && <span className="text-[14px] text-suave">{i.quantidade}</span>}
                    </button>
                  </form>
                </li>
              ))}
            </Linhas>
          ) : (
            <Vazio>Nada faltando em {atual.nome}.</Vazio>
          )}

          {feitos.length > 0 && (
            <form action={acoes.limparFeitos} className="mt-2 flex justify-end">
              <input type="hidden" name="lista_id" value={atual.id} />
              <button className={`${botaoFantasma} hover:text-alerta`}>
                <Trash2 className="size-4" /> Tirar os {feitos.length} marcados
              </button>
            </form>
          )}
        </section>
      )}

      <Secao titulo="Nova lista">
        <form action={acoes.criarLista} className="mt-3 flex gap-2">
          <input name="nome" required placeholder="Viagem, festa da Lola…" aria-label="Nome da lista" className={campo} />
          <button className={botao}>Criar</button>
        </form>
      </Secao>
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
    <div className="space-y-9">
      <Secao titulo="Marcados" acao={<span className="text-[13px] text-suave">{pendentes.length}</span>}>
        {pendentes.length ? (
          <Linhas>
            {pendentes.map((l) => (
              <LinhaLembrete
                key={l.id}
                l={l}
                nomes={l.destinatarios?.map(nome)}
                extra={
                  <form action={acoes.cancelarLembrete}>
                    <input type="hidden" name="id" value={l.id} />
                    <button aria-label={`Cancelar ${l.texto}`} className="flex size-8 items-center justify-center rounded-md text-suave transition hover:text-alerta">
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
      </Secao>

      <Secao titulo="Novo lembrete">
        <form action={acoes.criarLembrete} className="mt-4 space-y-3">
          <input name="texto" required placeholder="O que lembrar" aria-label="O que lembrar" className={campo} />
          <div className="grid grid-cols-2 gap-3">
            <input name="quando" type="datetime-local" required aria-label="Quando" className={campo} />
            <select name="recorrencia" className={campo} defaultValue="" aria-label="Repetir">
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
                  <input type="checkbox" name="destinatarios" value={m.id} defaultChecked className="sr-only" />
                  {m.nome}
                </label>
              ))}
            </div>
          </fieldset>
          <button className={`${botao} w-full`}>
            <Bell className="size-4" /> Marcar lembrete
          </button>
        </form>
      </Secao>

      {recentes.length > 0 && (
        <Secao titulo="Já avisados">
          <Linhas>
            {recentes.map((l) => (
              <li key={l.id} className="flex items-center gap-3 py-2.5 text-[14px]">
                <Data quando={l.quando} tom="apagado" />
                <span className="min-w-0 flex-1 truncate text-suave">{l.texto.replace(/^🏠\s*/, "")}</span>
                <span className={`text-[12px] ${l.status === "erro" ? "text-alerta" : "text-suave"}`}>{l.status === "erro" ? "não entregue" : "avisado"}</span>
              </li>
            ))}
          </Linhas>
        </Secao>
      )}
    </div>
  );
}
