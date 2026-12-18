import Link from "next/link";
import { sair } from "@/app/actions";
import { membroAtual } from "@/lib/dados";

const ABAS = [
  { href: "/", rotulo: "Início" },
  { href: "/listas", rotulo: "Listas" },
  { href: "/lembretes", rotulo: "Lembretes" },
];

export default async function PainelLayout({ children }: LayoutProps<"/">) {
  const { membro, email } = await membroAtual();

  return (
    <div className="mx-auto flex min-h-dvh max-w-3xl flex-col px-4 pb-24 pt-6">
      <header className="mb-6 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="flex size-10 items-center justify-center rounded-xl bg-emerald-600 text-lg text-white">⌂</div>
          <div>
            <p className="text-xs text-stone-500">Central da Casa</p>
            <p className="font-semibold">Olá, {membro?.nome ?? email}</p>
          </div>
        </div>
        <form action={sair}>
          <button className="text-sm text-stone-500 hover:text-stone-900">Sair</button>
        </form>
      </header>

      {membro ? (
        children
      ) : (
        <div className="rounded-3xl bg-amber-50 p-6 text-amber-900 ring-1 ring-amber-200">
          <p className="font-medium">Seu login ainda não está ligado a nenhuma casa.</p>
          <p className="mt-1 text-sm">
            Peça para cadastrarem o e-mail <strong>{email}</strong> na tabela <code>membros</code>.
          </p>
        </div>
      )}

      <nav className="fixed inset-x-0 bottom-0 border-t border-stone-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-3xl justify-around py-2">
          {ABAS.map((a) => (
            <Link key={a.href} href={a.href} className="rounded-xl px-4 py-2 text-sm font-medium text-stone-600 hover:bg-stone-100">
              {a.rotulo}
            </Link>
          ))}
        </div>
      </nav>
    </div>
  );
}
