import { cancelarLembrete, criarLembrete } from "@/app/actions";
import { membroAtual } from "@/lib/dados";
import { TelaLembretes } from "@/ui/telas";

export default async function Lembretes() {
  const { supabase, membro } = await membroAtual();
  if (!membro) return null;

  const [{ data: membros }, { data: pendentes }, { data: recentes }] = await Promise.all([
    supabase.from("membros").select("id, nome").eq("ativo", true).order("nome"),
    supabase.from("lembretes").select("id, texto, quando, recorrencia, destinatarios").eq("status", "pendente").order("quando"),
    supabase.from("lembretes").select("id, texto, quando, status").in("status", ["enviado", "erro"]).order("quando", { ascending: false }).limit(5),
  ]);

  return (
    <TelaLembretes
      membros={membros ?? []}
      pendentes={pendentes ?? []}
      recentes={recentes ?? []}
      acoes={{ criarLembrete, cancelarLembrete }}
    />
  );
}
