import { connection } from "next/server";
import { lembretesDemo, listasDemo } from "./dados";
import { TelaInicio } from "@/ui/telas";

export default async function DemoInicio() {
  await connection();
  return <TelaInicio base="/demo" lembretes={lembretesDemo()} listas={listasDemo} />;
}
