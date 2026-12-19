import { comandar, pagarConta } from "@/app/actions";
import { membroAtual } from "@/lib/dados";
import { diasAtras } from "@/lib/datas";
import { TelaInicio } from "@/ui/telas";

const CAMPOS_CONTA = "id, descricao, categoria, valor, vencimento, recorrente, codigo, status, paga_em, prevista, comprovante_em";

export default async function Inicio() {
  const { supabase, membro } = await membroAtual();
  if (!membro) return null;

  const seisMeses = diasAtras(200);
  const [{ data: lembretes }, { data: listas }, { data: contas }, { data: aparelhos }, { data: mensagens }, { data: membros }] = await Promise.all([
    supabase.from("lembretes").select("id, texto, quando, recorrencia").eq("status", "pendente").order("quando").limit(30),
    supabase.from("listas").select("id, nome, itens_lista(id, feito)").order("nome"),
    supabase.from("contas").select(CAMPOS_CONTA).neq("status", "cancelada").gte("vencimento", seisMeses).order("vencimento"),
    supabase.from("aparelhos").select("id, nome_alexa").order("nome_alexa"),
    supabase.from("mensagens").select("id, texto, direcao, criado_em, membro_id").order("criado_em", { ascending: false }).limit(6),
    supabase.from("membros").select("id, nome"),
  ]);
  const nome = (id: string | null) => membros?.find((m) => m.id === id)?.nome.split(" ")[0] ?? null;

  return (
    <TelaInicio
      base=""
      lembretes={lembretes ?? []}
      listas={(listas ?? []).map((l) => ({ id: l.id, nome: l.nome, abertos: l.itens_lista.filter((i) => !i.feito).length }))}
      historico={contas ?? []}
      aparelhos={aparelhos ?? []}
      atividade={(mensagens ?? []).reverse().map((m) => ({ ...m, nome: nome(m.membro_id) }))}
      acoes={{ pagarConta, comandar }}
    />
  );
}
