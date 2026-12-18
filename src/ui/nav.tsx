"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, House, ListChecks } from "lucide-react";

const ABAS = [
  { caminho: "", rotulo: "Início", icone: House },
  { caminho: "/listas", rotulo: "Listas", icone: ListChecks },
  { caminho: "/lembretes", rotulo: "Lembretes", icone: Bell },
];

/** Barra flutuante no rodapé. `base` é "" no app e "/demo" na demonstração. */
export function Nav({ base }: { base: string }) {
  const atual = usePathname();

  return (
    <nav className="fixed inset-x-0 bottom-5 z-20 flex justify-center px-4">
      <div className="flex items-center gap-1 rounded-full border border-borda bg-cartao/85 p-1.5 shadow-[0_20px_40px_-16px_rgba(13,16,32,0.35)] backdrop-blur-xl">
        {ABAS.map(({ caminho, rotulo, icone: Icone }) => {
          const href = base + caminho || "/";
          const ativo = atual === href;
          return (
            <Link
              key={rotulo}
              href={href}
              aria-current={ativo ? "page" : undefined}
              className={`flex items-center gap-2 rounded-full px-4 py-2.5 text-sm font-semibold transition ${
                ativo ? "bg-tinta text-cartao" : "text-suave hover:text-tinta"
              }`}
            >
              <Icone className="size-[18px]" strokeWidth={2.2} />
              <span className={ativo ? "" : "hidden sm:inline"}>{rotulo}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
