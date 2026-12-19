import { cancelarConta, criarConta, pagarConta } from "@/app/actions";
import { membroAtual } from "@/lib/dados";
import { TelaContas } from "@/ui/telas-casa";

export default async function Contas() {
  const { supabase, membro } = await membroAtual();
  if (!membro) return null;

  const [{ data: abertas }, { data: pagas }] = await Promise.all([
    supabase.from("contas").select("id, descricao, categoria, valor, vencimento, recorrente, codigo, status, paga_em, prevista, comprovante_em").eq("status", "aberta").order("vencimento"),
    supabase.from("contas").select("id, descricao, categoria, valor, vencimento, recorrente, codigo, status, paga_em, prevista, comprovante_em").eq("status", "paga").order("paga_em", { ascending: false }).limit(20),
  ]);

  return <TelaContas contas={[...(abertas ?? []), ...(pagas ?? [])]} acoes={{ criarConta, pagarConta, cancelarConta }} />;
}
