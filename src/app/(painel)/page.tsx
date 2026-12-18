import Link from "next/link";
import { Cartao, Vazio } from "@/components";
import { formatarQuando, membroAtual } from "@/lib/dados";

export default async function Inicio() {
  const { supabase, membro } = await membroAtual();
  if (!membro) return null;

  const [{ data: lembretes }, { data: listas }] = await Promise.all([
    supabase
      .from("lembretes")
      .select("id, texto, quando, recorrencia")
      .eq("status", "pendente")
      .order("quando")
      .limit(5),
    supabase.from("listas").select("id, nome, itens_lista(id, feito)").order("nome"),
  ]);

  return (
    <div className="space-y-4">
      <Cartao titulo="Próximos lembretes" acao={<Link href="/lembretes" className="text-sm text-emerald-700">Ver todos</Link>}>
        {lembretes?.length ? (
          <ul className="divide-y divide-stone-100">
            {lembretes.map((l) => (
              <li key={l.id} className="flex items-center justify-between gap-3 py-2.5">
                <span>{l.texto}</span>
                <span className="shrink-0 text-xs text-stone-500">
                  {formatarQuando(l.quando)}
                  {l.recorrencia ? ` · ${l.recorrencia}` : ""}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <Vazio>Nenhum lembrete pendente.</Vazio>
        )}
      </Cartao>

      <div className="grid gap-4 sm:grid-cols-3">
        {listas?.map((lista) => {
          const abertos = lista.itens_lista.filter((i) => !i.feito).length;
          return (
            <Link
              key={lista.id}
              href={`/listas?l=${lista.id}`}
              className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-stone-200 hover:ring-emerald-300"
            >
              <p className="text-sm text-stone-500">{lista.nome}</p>
              <p className="mt-1 text-3xl font-semibold">{abertos}</p>
              <p className="text-xs text-stone-400">{abertos === 1 ? "item pendente" : "itens pendentes"}</p>
            </Link>
          );
        })}
      </div>

      <Cartao titulo="Pelo WhatsApp">
        <p className="text-sm text-stone-600">
          Mande para o número da casa: <em>“põe leite na lista do mercado”</em> ou{" "}
          <em>“me lembra amanhã às 8h de pagar a luz”</em>. Tudo aparece aqui.
        </p>
      </Cartao>
    </div>
  );
}
