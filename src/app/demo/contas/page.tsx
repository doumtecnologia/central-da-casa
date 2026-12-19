import { connection } from "next/server";
import { nada } from "../acoes";
import { contasDemo } from "../dados";
import { TelaContas } from "@/ui/telas-casa";

export default async function DemoContas() {
  await connection();
  return <TelaContas contas={contasDemo()} acoes={{ criarConta: nada, pagarConta: nada, cancelarConta: nada }} />;
}
