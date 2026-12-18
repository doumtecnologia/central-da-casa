import { cancelarLembrete, criarLembrete } from "@/app/actions";
import { botao, campo, Cartao, Vazio } from "@/components";
import { formatarQuando, membroAtual } from "@/lib/dados";

export default async function Lembretes() {
  const { supabase, membro } = await membroAtual();
  if (!membro) return null;

  const [{ data: membros }, { data: pendentes }, { data: recentes }] = await Promise.all([
    supabase.from("membros").select("id, nome").eq("ativo", true).order("nome"),
    supabase.from("lembretes").select("id, texto, quando, recorrencia, destinatarios").eq("status", "pendente").order("quando"),
    supabase
      .from("lembretes")
      .select("id, texto, quando, status")
      .in("status", ["enviado", "erro"])
      .order("quando", { ascending: false })
      .limit(5),
  ]);
  const nome = (id: string) => membros?.find((m) => m.id === id)?.nome ?? "?";

  return (
    <div className="space-y-4">
      <Cartao titulo="Novo lembrete">
        <form action={criarLembrete} className="space-y-3">
          <input name="texto" required placeholder="Ex.: pagar a conta de luz" className={campo} />
          <div className="grid grid-cols-2 gap-2">
            <input name="quando" type="datetime-local" required className={campo} />
            <select name="recorrencia" className={campo} defaultValue="">
              <option value="">Uma vez</option>
              <option value="diaria">Todo dia</option>
              <option value="semanal">Toda semana</option>
              <option value="mensal">Todo mês</option>
            </select>
          </div>
          <div className="flex flex-wrap gap-4 text-sm">
            {membros?.map((m) => (
              <label key={m.id} className="flex items-center gap-2">
                <input type="checkbox" name="destinatarios" value={m.id} defaultChecked className="accent-emerald-600" />
                {m.nome}
              </label>
            ))}
          </div>
          <button className={`${botao} w-full`}>Agendar</button>
        </form>
      </Cartao>

      <Cartao titulo="Agendados">
        {pendentes?.length ? (
          <ul className="divide-y divide-stone-100">
            {pendentes.map((l) => (
              <li key={l.id} className="flex items-center gap-3 py-2.5">
                <div className="min-w-0 flex-1">
                  <p className="truncate">{l.texto}</p>
                  <p className="text-xs text-stone-500">
                    {formatarQuando(l.quando)}
                    {l.recorrencia ? ` · ${l.recorrencia}` : ""} · para {l.destinatarios.map(nome).join(" e ")}
                  </p>
                </div>
                <form action={cancelarLembrete}>
                  <input type="hidden" name="id" value={l.id} />
                  <button className="text-sm text-stone-400 hover:text-red-600">Cancelar</button>
                </form>
              </li>
            ))}
          </ul>
        ) : (
          <Vazio>Nada agendado.</Vazio>
        )}
      </Cartao>

      {!!recentes?.length && (
        <Cartao titulo="Enviados recentemente">
          <ul className="space-y-1 text-sm text-stone-500">
            {recentes.map((l) => (
              <li key={l.id}>
                {l.status === "erro" ? "⚠️" : "✓"} {l.texto} — {formatarQuando(l.quando)}
              </li>
            ))}
          </ul>
        </Cartao>
      )}
    </div>
  );
}
