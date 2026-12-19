"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bell,
  House,
  LayoutGrid,
  ListChecks,
  Send,
  Wallet,
} from "lucide-react";

const ABAS = [
  { caminho: "", rotulo: "Hoje", icone: LayoutGrid },
  { caminho: "/contas", rotulo: "Contas", icone: Wallet },
  { caminho: "/listas", rotulo: "Listas", icone: ListChecks },
  { caminho: "/lembretes", rotulo: "Lembretes", icone: Bell },
  { caminho: "/casa", rotulo: "Casa", icone: House },
];

/** Barra de abas no rodapé, só no celular. `base` é "" no app e "/demo" na demonstração. */
export function Nav({ base }: { base: string }) {
  const atual = usePathname();
  return (
    <nav className="fixed inset-x-0 bottom-0 z-20 border-t border-borda bg-cartao/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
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
              {ativo && (
                <span className="absolute inset-x-5 top-0 h-0.5 bg-acento" />
              )}
              <Icone className="size-5" strokeWidth={ativo ? 2.2 : 1.8} />
              {rotulo}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

/** Barra lateral no computador. */
export function Lateral({
  base,
  rodape,
}: {
  base: string;
  rodape?: React.ReactNode;
}) {
  const atual = usePathname();
  return (
    <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r border-borda bg-cartao px-4 py-5 lg:flex">
      <Link href={base || "/"} className="flex items-center gap-2.5 px-2">
        <span
          className="grid size-8 grid-cols-2 gap-0.5 rounded-md bg-acento p-1.5"
          aria-hidden
        >
          <span className="rounded-[2px] bg-white/90 dark:bg-fundo/90" />
          <span className="rounded-[2px] bg-white/50 dark:bg-fundo/50" />
          <span className="rounded-[2px] bg-white/50 dark:bg-fundo/50" />
          <span className="rounded-[2px] bg-white/90 dark:bg-fundo/90" />
        </span>
        <span className="text-[15px] font-bold leading-tight">
          Central da Casa
        </span>
      </Link>

      <nav className="mt-8 space-y-0.5">
        {ABAS.map(({ caminho, rotulo, icone: Icone }) => {
          const href = base + caminho || "/";
          const ativo = atual === href;
          return (
            <Link
              key={rotulo}
              href={href}
              aria-current={ativo ? "page" : undefined}
              className={`flex items-center gap-3 rounded-md px-3 py-2 text-[14px] font-medium transition ${
                ativo
                  ? "bg-acento-claro text-acento"
                  : "text-suave hover:bg-cartao-2 hover:text-tinta"
              }`}
            >
              <Icone className="size-[18px]" strokeWidth={ativo ? 2.2 : 1.8} />
              {rotulo}
            </Link>
          );
        })}
      </nav>

      <a
        href="https://t.me/centralcasa_melo_bot"
        target="_blank"
        rel="noreferrer"
        className="mt-6 flex items-center gap-3 rounded-md border border-borda px-3 py-2 text-[13px] text-suave transition hover:border-acento hover:text-acento"
      >
        <Send className="size-4" /> Falar com o bot
      </a>

      <div className="mt-auto">{rodape}</div>
    </aside>
  );
}
