import { cancelarConta, criarConta, pagarConta } from "@/app/actions";
import { membroAtual } from "@/lib/dados";
import { diasAtras } from "@/lib/datas";
import { TelaContas } from "@/ui/telas-casa";

const CAMPOS = "id, descricao, categoria, valor, vencimento, recorrente, codigo, status, paga_em, prevista, comprovante_em";

export default async function Contas() {
  const { supabase, membro } = await membroAtual();
  if (!membro) return null;

  const desde = diasAtras(200);
  const [{ data: abertas }, { data: recentes }] = await Promise.all([
    supabase.from("contas").select(CAMPOS).eq("status", "aberta").order("vencimento"),
    supabase.from("contas").select(CAMPOS).eq("status", "paga").gte("vencimento", desde).order("vencimento"),
  ]);

  return <TelaContas contas={[...(abertas ?? []), ...(recentes ?? [])]} acoes={{ criarConta, pagarConta, cancelarConta }} />;
}
