import {
  cancelarConta,
  cancelarEntrada,
  criarConta,
  criarEntrada,
  pagarConta,
  pedirAnalise,
  receberEntrada,
  salvarOrcamento,
} from "@/app/actions";
import { membroAtual } from "@/lib/dados";
import { diasAtras } from "@/lib/datas";
import { TelaFinancas } from "@/ui/financas";

const CAMPOS =
  "id, descricao, categoria, valor, vencimento, recorrente, codigo, status, paga_em, prevista, comprovante_em";

/** Finanças da casa: entradas (aluguéis), saídas (contas), fluxo de caixa, orçamento e o Coelho analisando. */
export default async function Financas() {
  const { supabase, membro } = await membroAtual();
  if (!membro) return null;

  const desde = diasAtras(200);
  const [
    { data: abertas },
    { data: recentes },
    { data: entradas },
    { data: fluxo },
    { data: orcamentos },
    { data: analises },
  ] = await Promise.all([
    supabase
      .from("contas")
      .select(CAMPOS)
      .eq("status", "aberta")
      .order("vencimento"),
    supabase
      .from("contas")
      .select(CAMPOS)
      .eq("status", "paga")
      .gte("vencimento", desde)
      .order("vencimento"),
    supabase
      .from("entradas")
      .select(
        "id, descricao, categoria, valor, previsto_em, status, recorrente, recebida_em",
      )
      .neq("status", "cancelada")
      .gte("previsto_em", desde)
      .order("previsto_em"),
    supabase.rpc("meu_fluxo_mensal"),
    supabase.from("orcamentos").select("categoria, limite"),
    supabase
      .from("analises")
      .select("id, pergunta, resposta, status, criado_em")
      .order("criado_em", { ascending: false })
      .limit(3),
  ]);

  return (
    <TelaFinancas
      fluxo={(fluxo ?? []).map((f: Record<string, unknown>) => ({
        mes: String(f.mes),
        entradas: Number(f.entradas),
        saidas: Number(f.saidas),
        recebido: Number(f.recebido),
        pago: Number(f.pago),
        projetado: Number(f.projetado),
      }))}
      entradas={(entradas ?? []).map((e) => ({ ...e, valor: Number(e.valor) }))}
      contas={[...(abertas ?? []), ...(recentes ?? [])]}
      orcamentos={orcamentos ?? []}
      analises={analises ?? []}
      acoes={{
        criarEntrada,
        receberEntrada,
        cancelarEntrada,
        salvarOrcamento,
        pedirAnalise,
        criarConta,
        pagarConta,
        cancelarConta,
      }}
    />
  );
}
