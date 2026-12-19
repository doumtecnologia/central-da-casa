import type { Metadata } from "next";
import { Eye } from "lucide-react";
import { nada } from "./acoes";
import { Moldura } from "@/ui/telas";

export const metadata: Metadata = { title: "Central da Casa · demonstração" };

export default function DemoLayout({ children }: LayoutProps<"/demo">) {
  return (
    <Moldura
      nome="Ana"
      base="/demo"
      sair={nada}
      aviso={
        <p className="flex items-center gap-2 border-b border-borda bg-acento-claro px-4 py-2 text-[13px] text-acento sm:px-6 lg:px-8">
          <Eye className="size-4" /> Demonstração com dados fictícios. Nada aqui é salvo.
        </p>
      }
    >
      {children}
    </Moldura>
  );
}
