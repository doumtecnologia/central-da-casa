import { connection } from "next/server";
import { nada } from "./acoes";
import { aparelhosDemo, contasDemo, lembretesDemo, listasDemo } from "./dados";
import { TelaInicio } from "@/ui/telas";

export default async function DemoInicio() {
  await connection();
  return (
    <TelaInicio
      base="/demo"
      lembretes={lembretesDemo()}
      listas={listasDemo}
      contas={contasDemo().filter((c) => c.status === "aberta")}
      aparelhos={aparelhosDemo}
      acoes={{ pagarConta: nada, comandar: nada }}
    />
  );
}
