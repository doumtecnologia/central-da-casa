import { connection } from "next/server";
import { nada } from "../acoes";
import {
  alertasDemo,
  aparelhosDemo,
  comandosDemo,
  segurancaDemo,
} from "../dados";
import { PainelSeguranca } from "@/ui/seguranca";
import { TelaCasa } from "@/ui/telas-casa";

export default async function DemoCasa() {
  await connection();
  return (
    <>
      <TelaCasa
        aparelhos={aparelhosDemo}
        recentes={comandosDemo()}
        comandar={nada}
      />
      <PainelSeguranca estado={segurancaDemo()} alertas={alertasDemo()} />
    </>
  );
}
