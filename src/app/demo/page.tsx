import { connection } from "next/server";
import { nada } from "./acoes";
import { aparelhosDemo, atividadeDemo, historicoDemo, lembretesDemo, listasDemo } from "./dados";
import { TelaInicio } from "@/ui/telas";

export default async function DemoInicio() {
  await connection();
  return (
    <TelaInicio
      base="/demo"
      lembretes={lembretesDemo()}
      listas={listasDemo}
      historico={historicoDemo()}
      aparelhos={aparelhosDemo}
      atividade={atividadeDemo()}
      acoes={{ pagarConta: nada, comandar: nada }}
    />
  );
}
