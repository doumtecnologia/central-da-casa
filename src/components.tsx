import { Home, ListTodo, Pill, ShoppingCart, Plane, Baby, type LucideIcon } from "lucide-react";
import { partesData } from "@/lib/datas";

export function Cartao({
  titulo,
  acao,
  children,
  className = "",
}: {
  titulo?: string;
  acao?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={`rounded-[28px] border border-borda bg-cartao p-5 ${className}`}>
      {(titulo || acao) && (
        <div className="mb-4 flex items-center justify-between gap-3">
          {titulo && <h2 className="text-[15px] font-bold tracking-tight">{titulo}</h2>}
          {acao}
        </div>
      )}
      {children}
    </section>
  );
}

export function Secao({ titulo, acao, children }: { titulo: string; acao?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section>
      <div className="mb-3 flex items-end justify-between px-1">
        <h2 className="text-lg font-bold tracking-tight">{titulo}</h2>
        {acao}
      </div>
      {children}
    </section>
  );
}

export function Vazio({ icone: Icone, children }: { icone?: LucideIcon; children: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 py-8 text-center text-sm text-suave">
      {Icone && (
        <span className="flex size-11 items-center justify-center rounded-2xl bg-cartao-2">
          <Icone className="size-5" />
        </span>
      )}
      {children}
    </div>
  );
}

export const campo =
  "w-full rounded-2xl border border-borda bg-cartao-2 px-4 py-3 text-[15px] outline-none transition placeholder:text-suave/70 focus:border-acento focus:bg-cartao focus:ring-4 focus:ring-acento/15";

export const botao =
  "inline-flex items-center justify-center gap-2 rounded-2xl bg-acento px-5 py-3 text-[15px] font-semibold text-white shadow-[0_8px_20px_-8px] shadow-acento/60 transition hover:bg-acento-forte active:scale-[0.98]";

export const botaoFantasma =
  "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium text-suave transition hover:bg-cartao-2 hover:text-tinta";

/** Ícone e cor de cada lista, pelo nome. */
export function estiloLista(nome: string): { icone: LucideIcon; cor: string; fundo: string } {
  const n = nome.toLowerCase();
  if (n.includes("mercado") || n.includes("compra")) return { icone: ShoppingCart, cor: "text-emerald-600 dark:text-emerald-400", fundo: "bg-emerald-500/12" };
  if (n.includes("farm") || n.includes("remédio")) return { icone: Pill, cor: "text-rose-600 dark:text-rose-400", fundo: "bg-rose-500/12" };
  if (n.includes("casa")) return { icone: Home, cor: "text-amber-600 dark:text-amber-400", fundo: "bg-amber-500/14" };
  if (n.includes("viag")) return { icone: Plane, cor: "text-sky-600 dark:text-sky-400", fundo: "bg-sky-500/12" };
  if (n.includes("bebê") || n.includes("bebe")) return { icone: Baby, cor: "text-fuchsia-600 dark:text-fuchsia-400", fundo: "bg-fuchsia-500/12" };
  return { icone: ListTodo, cor: "text-acento", fundo: "bg-acento-claro" };
}

/** Selo de calendário: dia grande, mês pequeno. */
export function SeloData({ iso, destaque = false }: { iso: string; destaque?: boolean }) {
  const p = partesData(iso);
  return (
    <div
      className={`flex size-12 shrink-0 flex-col items-center justify-center rounded-2xl leading-none ${
        destaque ? "bg-acento text-white" : "bg-cartao-2 text-tinta"
      }`}
    >
      <span className="text-[17px] font-extrabold">{p.dia}</span>
      <span className={`mt-0.5 text-[10px] font-semibold uppercase tracking-wide ${destaque ? "text-white/80" : "text-suave"}`}>{p.mes}</span>
    </div>
  );
}

const CORES_AVATAR = ["from-violet-500 to-fuchsia-500", "from-sky-500 to-indigo-500", "from-emerald-500 to-teal-500", "from-orange-400 to-rose-500"];

export function Avatar({ nome, tamanho = "size-10", indice = 0 }: { nome: string; tamanho?: string; indice?: number }) {
  return (
    <span
      className={`inline-flex ${tamanho} shrink-0 items-center justify-center rounded-full bg-gradient-to-br ${
        CORES_AVATAR[indice % CORES_AVATAR.length]
      } text-sm font-bold text-white ring-2 ring-cartao`}
    >
      {nome.trim().charAt(0).toUpperCase()}
    </span>
  );
}
