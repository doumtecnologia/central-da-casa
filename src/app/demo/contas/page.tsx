import { connection } from "next/server";
import { nada } from "../acoes";
import {
  analisesDemo,
  entradasDemo,
  fluxoDemo,
  historicoDemo,
  orcamentosDemo,
} from "../dados";
import { TelaFinancas } from "@/ui/financas";

export default async function DemoFinancas() {
  await connection();
  return (
    <TelaFinancas
      fluxo={fluxoDemo()}
      entradas={entradasDemo()}
      contas={historicoDemo()}
      orcamentos={orcamentosDemo}
      analises={analisesDemo()}
      acoes={{
        criarEntrada: nada,
        receberEntrada: nada,
        cancelarEntrada: nada,
        salvarOrcamento: nada,
        pedirAnalise: nada,
        criarConta: nada,
        pagarConta: nada,
        cancelarConta: nada,
      }}
    />
  );
}
