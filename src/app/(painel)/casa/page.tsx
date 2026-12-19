import { comandar } from "@/app/actions";
import { membroAtual } from "@/lib/dados";
import { TelaCasa } from "@/ui/telas-casa";

export default async function Casa() {
  const { supabase, membro } = await membroAtual();
  if (!membro) return null;

  const [{ data: aparelhos }, { data: recentes }] = await Promise.all([
    supabase.from("aparelhos").select("id, nome_alexa").order("nome_alexa"),
    supabase.from("comandos_casa").select("id, comando, status, criado_em").order("criado_em", { ascending: false }).limit(6),
  ]);

  return <TelaCasa aparelhos={aparelhos ?? []} recentes={recentes ?? []} comandar={comandar} />;
}
