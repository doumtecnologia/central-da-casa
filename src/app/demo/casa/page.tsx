import { connection } from "next/server";
import { nada } from "../acoes";
import { aparelhosDemo, comandosDemo } from "../dados";
import { TelaCasa } from "@/ui/telas-casa";

export default async function DemoCasa() {
  await connection();
  return <TelaCasa aparelhos={aparelhosDemo} recentes={comandosDemo()} comandar={nada} />;
}
