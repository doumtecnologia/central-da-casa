import { nada } from "../acoes";
import { itensDemo, listasDemo } from "../dados";
import { TelaListas } from "@/ui/telas";

export default async function DemoListas({ searchParams }: PageProps<"/demo/listas">) {
  const { l } = await searchParams;
  const atual = listasDemo.find((x) => x.id === l) ?? listasDemo.find((x) => x.id === "l1");
  return (
    <TelaListas
      base="/demo"
      listas={listasDemo}
      atual={atual}
      itens={atual ? itensDemo[atual.id] : []}
      acoes={{ adicionarItem: nada, alternarItem: nada, limparFeitos: nada, criarLista: nada }}
    />
  );
}
