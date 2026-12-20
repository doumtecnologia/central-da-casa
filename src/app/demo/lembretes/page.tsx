import { connection } from "next/server";
import { nada } from "../acoes";
import {
  historicoDemo,
  lembretesDemo,
  membrosDemo,
  recentesDemo,
} from "../dados";
import { lerMesEDia, TelaAgenda } from "@/ui/agenda";

export default async function DemoAgenda({
  searchParams,
}: {
  searchParams: Promise<{ m?: string; d?: string }>;
}) {
  await connection();
  const { m, d } = await searchParams;
  const { mes, dia } = lerMesEDia(m, d);
  return (
    <TelaAgenda
      base="/demo"
      mes={mes}
      dia={dia}
      lembretes={[
        ...lembretesDemo(),
        ...recentesDemo().map((r) => ({ ...r, recorrencia: null })),
      ]}
      contas={historicoDemo()}
      membros={membrosDemo}
      acoes={{ criarLembrete: nada, cancelarLembrete: nada }}
    />
  );
}
