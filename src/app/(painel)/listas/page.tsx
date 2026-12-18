import { adicionarItem, alternarItem, criarLista, limparFeitos } from "@/app/actions";
import { membroAtual } from "@/lib/dados";
import { TelaListas, type Item } from "@/ui/telas";

export default async function Listas({ searchParams }: PageProps<"/listas">) {
  const { supabase, membro } = await membroAtual();
  if (!membro) return null;

  const { l } = await searchParams;
  const { data } = await supabase.from("listas").select("id, nome, itens_lista(id, feito)").order("nome");
  const listas = (data ?? []).map((x) => ({ id: x.id, nome: x.nome, abertos: x.itens_lista.filter((i) => !i.feito).length }));
  const atual = listas.find((x) => x.id === l) ?? listas[0];

  const { data: itens } = atual
    ? await supabase
        .from("itens_lista")
        .select("id, texto, quantidade, feito")
        .eq("lista_id", atual.id)
        .order("criado_em")
        .returns<Item[]>()
    : { data: [] as Item[] };

  return (
    <TelaListas
      base=""
      listas={listas}
      atual={atual}
      itens={itens ?? []}
      acoes={{ adicionarItem, alternarItem, limparFeitos, criarLista }}
    />
  );
}
