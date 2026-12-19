import { comandar, pagarConta } from "@/app/actions";
import { membroAtual } from "@/lib/dados";
import { TelaInicio } from "@/ui/telas";

export default async function Inicio() {
  const { supabase, membro } = await membroAtual();
  if (!membro) return null;

  const [{ data: lembretes }, { data: listas }, { data: contas }, { data: aparelhos }] = await Promise.all([
    supabase.from("lembretes").select("id, texto, quando, recorrencia").eq("status", "pendente").order("quando").limit(12),
    supabase.from("listas").select("id, nome, itens_lista(id, feito)").order("nome"),
    supabase.from("contas").select("id, descricao, categoria, valor, vencimento, recorrente, codigo, status, paga_em, prevista, comprovante_em").eq("status", "aberta").order("vencimento"),
    supabase.from("aparelhos").select("id, nome_alexa").order("nome_alexa"),
  ]);

  return (
    <TelaInicio
      base=""
      lembretes={lembretes ?? []}
      listas={(listas ?? []).map((l) => ({ id: l.id, nome: l.nome, abertos: l.itens_lista.filter((i) => !i.feito).length }))}
      contas={contas ?? []}
      aparelhos={aparelhos ?? []}
      acoes={{ pagarConta, comandar }}
    />
  );
}
