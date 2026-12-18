import { membroAtual } from "@/lib/dados";
import { TelaInicio } from "@/ui/telas";

export default async function Inicio() {
  const { supabase, membro } = await membroAtual();
  if (!membro) return null;

  const [{ data: lembretes }, { data: listas }] = await Promise.all([
    supabase.from("lembretes").select("id, texto, quando, recorrencia").eq("status", "pendente").order("quando").limit(6),
    supabase.from("listas").select("id, nome, itens_lista(id, feito)").order("nome"),
  ]);

  return (
    <TelaInicio
      base=""
      lembretes={lembretes ?? []}
      listas={(listas ?? []).map((l) => ({ id: l.id, nome: l.nome, abertos: l.itens_lista.filter((i) => !i.feito).length }))}
    />
  );
}
