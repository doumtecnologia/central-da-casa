import {
  Baby,
  Home,
  ListTodo,
  Pill,
  Plane,
  ShoppingCart,
  type LucideIcon,
} from "lucide-react";

/** Bloco da página: título à esquerda, ação discreta à direita, conteúdo separado por fio. */
export function Secao({
  titulo,
  acao,
  children,
}: {
  titulo: string;
  acao?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section>
      <div className="flex items-baseline justify-between gap-4 border-b border-tinta/80 pb-2">
        <h2 className="text-[15px] font-bold">{titulo}</h2>
        {acao}
      </div>
      {children}
    </section>
  );
}

/** Lista com fios entre as linhas (livro-caixa). */
export function Linhas({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return <ul className={`divide-y divide-borda ${className}`}>{children}</ul>;
}

export function Cartao({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`rounded-lg border border-borda bg-cartao p-4 ${className}`}
    >
      {children}
    </section>
  );
}

export function Vazio({
  children,
}: {
  icone?: LucideIcon;
  children: React.ReactNode;
}) {
  return <p className="py-6 text-sm text-suave">{children}</p>;
}

export function LinkSecao({
  href,
  children,
}: {
  href: string;
  children: React.ReactNode;
}) {
  return (
    <a
      href={href}
      className="text-[13px] font-medium text-acento underline-offset-4 hover:underline"
    >
      {children}
    </a>
  );
}

export const campoBase =
  "min-w-0 rounded-2xl border border-borda bg-cartao px-4 py-2.5 text-[15px] outline-none transition placeholder:text-suave/70 focus:border-acento focus:ring-2 focus:ring-acento/20";

export const campo = `w-full ${campoBase}`;

export const botao =
  "inline-flex items-center justify-center gap-2 rounded-full bg-acento px-5 py-2.5 text-[15px] font-bold text-white shadow-[0_3px_0_var(--acento-forte)] transition hover:bg-acento-forte active:translate-y-0.5 active:shadow-none dark:text-fundo";

export const botaoSecundario =
  "inline-flex items-center justify-center gap-1.5 rounded-full border-2 border-ok/40 bg-cartao px-3.5 py-1 text-[13px] font-bold text-ok transition hover:bg-ok hover:text-white";

export const botaoFantasma =
  "inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-[13px] font-medium text-suave transition hover:text-tinta";

/** Ícone de cada lista, pelo nome. */
export function estiloLista(nome: string): { icone: LucideIcon } {
  const n = nome.toLowerCase();
  if (n.includes("mercado") || n.includes("compra"))
    return { icone: ShoppingCart };
  if (n.includes("farm") || n.includes("remédio")) return { icone: Pill };
  if (n.includes("casa")) return { icone: Home };
  if (n.includes("viag")) return { icone: Plane };
  if (n.includes("bebê") || n.includes("bebe")) return { icone: Baby };
  return { icone: ListTodo };
}

const MESES = [
  "jan",
  "fev",
  "mar",
  "abr",
  "mai",
  "jun",
  "jul",
  "ago",
  "set",
  "out",
  "nov",
  "dez",
];

/** Coluna de data do livro-caixa: dia em cima, mês embaixo. Aceita ISO completo ou AAAA-MM-DD. */
export function Data({
  quando,
  tom = "normal",
}: {
  quando: string;
  tom?: "normal" | "alerta" | "atencao" | "apagado";
}) {
  let dia: number;
  let mes: number;
  if (/^\d{4}-\d{2}-\d{2}$/.test(quando)) {
    mes = Number(quando.slice(5, 7)) - 1;
    dia = Number(quando.slice(8, 10));
  } else {
    const p = new Intl.DateTimeFormat("en-CA", {
      timeZone: "America/Sao_Paulo",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(new Date(quando));
    mes = Number(p.find((x) => x.type === "month")!.value) - 1;
    dia = Number(p.find((x) => x.type === "day")!.value);
  }
  const cor = {
    normal: "text-tinta",
    alerta: "text-alerta",
    atencao: "text-atencao",
    apagado: "text-suave",
  }[tom];
  return (
    <span
      className={`flex w-9 shrink-0 flex-col items-start leading-none ${cor}`}
    >
      <span className="text-[17px] font-semibold">
        {String(dia).padStart(2, "0")}
      </span>
      <span className="mt-1 text-[11px] font-medium text-suave">
        {MESES[mes]}
      </span>
    </span>
  );
}

export function Avatar({
  nome,
  tamanho = "size-9",
}: {
  nome: string;
  tamanho?: string;
  indice?: number;
}) {
  return (
    <span
      className={`inline-flex ${tamanho} shrink-0 items-center justify-center rounded-full border border-borda bg-cartao text-[13px] font-bold text-tinta`}
    >
      {nome.trim().charAt(0).toUpperCase()}
    </span>
  );
}

/** Instrumento do cockpit: caixa com barra de título, valor/ação à direita e conteúdo. */
export function Painel({
  titulo,
  meta,
  children,
  className = "",
  semPadding = false,
}: {
  titulo: string;
  meta?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  semPadding?: boolean;
}) {
  return (
    <section
      className={`flex min-w-0 flex-col rounded-3xl border border-borda bg-cartao ${className}`}
    >
      <header className="flex items-center justify-between gap-3 border-b border-dashed border-borda px-5 py-3">
        <h2 className="truncate text-[15px] font-extrabold">{titulo}</h2>
        {meta && <div className="shrink-0 text-[13px] text-suave">{meta}</div>}
      </header>
      <div className={`flex-1 ${semPadding ? "" : "px-5 py-3"}`}>
        {children}
      </div>
    </section>
  );
}

/** Mostrador numérico do topo do cockpit. */
export function Mostrador({
  rotulo,
  valor,
  detalhe,
  tom = "",
}: {
  rotulo: string;
  valor: string;
  detalhe?: React.ReactNode;
  tom?: string;
}) {
  return (
    <div className="min-w-0 rounded-3xl border border-borda bg-cartao px-5 py-3.5">
      <p className="truncate text-[12px] font-medium text-suave">{rotulo}</p>
      <p
        className={`mt-1 truncate text-[22px] font-black leading-tight tracking-tight 2xl:text-[26px] ${tom}`}
      >
        {valor}
      </p>
      {detalhe && (
        <p className="mt-0.5 truncate text-[12px] text-suave">{detalhe}</p>
      )}
    </div>
  );
}
