import { connection } from "next/server";
import { nada } from "../acoes";
import { historicoDemo } from "../dados";
import { TelaContas } from "@/ui/telas-casa";

export default async function DemoContas() {
  await connection();
  return <TelaContas contas={historicoDemo()} acoes={{ criarConta: nada, pagarConta: nada, cancelarConta: nada }} />;
}
