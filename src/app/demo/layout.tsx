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
        <p className="-mx-5 mb-5 flex items-center gap-2 border-b border-borda bg-acento-claro px-5 py-2 text-[13px] text-acento">
          <Eye className="size-4" /> Demonstração com dados fictícios. Nada aqui é salvo.
        </p>
      }
    >
      {children}
    </Moldura>
  );
}
