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
        <p className="mb-5 inline-flex items-center gap-2 self-start rounded-full bg-acento-claro px-3 py-1.5 text-xs font-semibold text-acento">
          <Eye className="size-3.5" /> Demonstração com dados fictícios
        </p>
      }
    >
      {children}
    </Moldura>
  );
}
