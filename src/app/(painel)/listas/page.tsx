import Link from "next/link";
import { adicionarItem, alternarItem, criarLista, limparFeitos } from "@/app/actions";
import { botao, campo, Cartao, Vazio } from "@/components";
import { membroAtual } from "@/lib/dados";

type Item = { id: string; texto: string; quantidade: string | null; feito: boolean };

export default async function Listas({ searchParams }: PageProps<"/listas">) {
  const { supabase, membro } = await membroAtual();
  if (!membro) return null;

  const { l } = await searchParams;
  const { data: listas } = await supabase.from("listas").select("id, nome").order("nome");
  const atual = listas?.find((x) => x.id === l) ?? listas?.[0];

  const { data: itens } = atual
    ? await supabase
        .from("itens_lista")
        .select("id, texto, quantidade, feito")
        .eq("lista_id", atual.id)
        .order("feito")
        .order("criado_em")
        .returns<Item[]>()
    : { data: [] as Item[] };

  return (
    <div className="space-y-4">
      <div className="flex gap-2 overflow-x-auto pb-1">
        {listas?.map((x) => (
          <Link
            key={x.id}
            href={`/listas?l=${x.id}`}
            className={`shrink-0 rounded-full px-4 py-2 text-sm font-medium ${
              x.id === atual?.id ? "bg-emerald-600 text-white" : "bg-white text-stone-600 ring-1 ring-stone-200"
            }`}
          >
            {x.nome}
          </Link>
        ))}
      </div>

      {atual && (
        <Cartao
          titulo={atual.nome}
          acao={
            itens?.some((i) => i.feito) && (
              <form action={limparFeitos}>
                <input type="hidden" name="lista_id" value={atual.id} />
                <button className="text-sm text-stone-500 hover:text-red-600">Limpar comprados</button>
              </form>
            )
          }
        >
          <form action={adicionarItem} className="mb-3 flex gap-2">
            <input type="hidden" name="lista_id" value={atual.id} />
            <input name="texto" required placeholder="Adicionar item…" className={campo} />
            <input name="quantidade" placeholder="Qtd." className={`${campo} w-20`} />
            <button className={botao}>+</button>
          </form>

          {itens?.length ? (
            <ul className="divide-y divide-stone-100">
              {itens.map((i) => (
                <li key={i.id}>
                  <form action={alternarItem}>
                    <input type="hidden" name="id" value={i.id} />
                    <input type="hidden" name="feito" value={String(i.feito)} />
                    <button className="flex w-full items-center gap-3 py-2.5 text-left">
                      <span
                        className={`flex size-5 shrink-0 items-center justify-center rounded-md border text-xs ${
                          i.feito ? "border-emerald-600 bg-emerald-600 text-white" : "border-stone-300"
                        }`}
                      >
                        {i.feito && "✓"}
                      </span>
                      <span className={i.feito ? "text-stone-400 line-through" : ""}>{i.texto}</span>
                      {i.quantidade && <span className="ml-auto text-xs text-stone-500">{i.quantidade}</span>}
                    </button>
                  </form>
                </li>
              ))}
            </ul>
          ) : (
            <Vazio>Lista vazia.</Vazio>
          )}
        </Cartao>
      )}

      <form action={criarLista} className="flex gap-2">
        <input name="nome" required placeholder="Nova lista (ex.: Viagem)" className={campo} />
        <button className={botao}>Criar</button>
      </form>
    </div>
  );
}
