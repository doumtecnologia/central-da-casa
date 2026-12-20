import { cancelarLembrete, criarLembrete } from "@/app/actions";
import { membroAtual } from "@/lib/dados";
import { lerMesEDia, limitesDoMes, TelaAgenda } from "@/ui/agenda";

const CAMPOS_CONTA =
  "id, descricao, categoria, valor, vencimento, recorrente, codigo, status, paga_em, prevista, comprovante_em";

/** Agenda da casa: calendário do mês com lembretes (e repetições), comandos da casa e vencimentos. */
export default async function Agenda({
  searchParams,
}: {
  searchParams: Promise<{ m?: string; d?: string }>;
}) {
  const { supabase, membro } = await membroAtual();
  if (!membro) return null;

  const { m, d } = await searchParams;
  const { mes, dia } = lerMesEDia(m, d);
  // Janela larga o bastante para o mês exibido e para o dia escolhido (que pode estar em outro mês).
  const inicio = [limitesDoMes(mes).inicio, `${dia.slice(0, 7)}-01`].sort()[0];
  const fim = [
    limitesDoMes(mes).fim,
    limitesDoMes(dia.slice(0, 7)).fim,
  ].sort()[1];

  const [
    { data: membros },
    { data: pendentes },
    { data: avisados },
    { data: contas },
  ] = await Promise.all([
    supabase.from("membros").select("id, nome").eq("ativo", true).order("nome"),
    supabase
      .from("lembretes")
      .select("id, texto, quando, recorrencia, destinatarios, status")
      .eq("status", "pendente")
      .order("quando"),
    supabase
      .from("lembretes")
      .select("id, texto, quando, recorrencia, destinatarios, status")
      .in("status", ["enviado", "erro"])
      .gte("quando", `${inicio}T00:00:00-03:00`)
      .lte("quando", `${fim}T23:59:59-03:00`),
    supabase
      .from("contas")
      .select(CAMPOS_CONTA)
      .neq("status", "cancelada")
      .gte("vencimento", inicio)
      .lte("vencimento", fim),
  ]);

  return (
    <TelaAgenda
      base=""
      mes={mes}
      dia={dia}
      lembretes={[...(pendentes ?? []), ...(avisados ?? [])]}
      contas={contas ?? []}
      membros={membros ?? []}
      acoes={{ criarLembrete, cancelarLembrete }}
    />
  );
}
