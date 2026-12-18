import { connection } from "next/server";
import { nada } from "../acoes";
import { lembretesDemo, membrosDemo, recentesDemo } from "../dados";
import { TelaLembretes } from "@/ui/telas";

export default async function DemoLembretes() {
  await connection();
  return (
    <TelaLembretes
      membros={membrosDemo}
      pendentes={lembretesDemo()}
      recentes={recentesDemo()}
      acoes={{ criarLembrete: nada, cancelarLembrete: nada }}
    />
  );
}
