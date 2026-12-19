"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, House, LayoutGrid, ListChecks, Wallet } from "lucide-react";

const ABAS = [
  { caminho: "", rotulo: "Hoje", icone: LayoutGrid },
  { caminho: "/contas", rotulo: "Contas", icone: Wallet },
  { caminho: "/listas", rotulo: "Listas", icone: ListChecks },
  { caminho: "/lembretes", rotulo: "Lembretes", icone: Bell },
  { caminho: "/casa", rotulo: "Casa", icone: House },
];

/** Barra de abas no rodapé. `base` é "" no app e "/demo" na demonstração. */
export function Nav({ base }: { base: string }) {
  const atual = usePathname();

  return (
    <nav className="fixed inset-x-0 bottom-0 z-20 border-t border-borda bg-cartao/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
      <div className="mx-auto grid max-w-2xl grid-cols-5">
        {ABAS.map(({ caminho, rotulo, icone: Icone }) => {
          const href = base + caminho || "/";
          const ativo = atual === href;
          return (
            <Link
              key={rotulo}
              href={href}
              aria-current={ativo ? "page" : undefined}
              className={`relative flex flex-col items-center gap-1 py-2.5 text-[11px] font-medium transition ${ativo ? "text-tinta" : "text-suave hover:text-tinta"}`}
            >
              {ativo && <span className="absolute inset-x-5 top-0 h-0.5 bg-acento" />}
              <Icone className="size-5" strokeWidth={ativo ? 2.2 : 1.8} />
              {rotulo}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
