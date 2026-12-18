"use client";

import { useEffect, useState } from "react";
import { criarClienteNavegador } from "@/lib/supabase/client";

export default function Entrar() {
  const [email, setEmail] = useState("");
  const [estado, setEstado] = useState<"livre" | "enviando" | "enviado" | "erro" | "entrando">("livre");

  // Convites do painel do Supabase voltam com os tokens no "#" da URL (fluxo implícito).
  useEffect(() => {
    const hash = new URLSearchParams(window.location.hash.slice(1));
    const access_token = hash.get("access_token");
    const refresh_token = hash.get("refresh_token");
    if (!access_token || !refresh_token) return;
    setEstado("entrando");
    criarClienteNavegador()
      .auth.setSession({ access_token, refresh_token })
      .then(({ error }) => {
        if (error) return setEstado("erro");
        window.location.replace("/");
      });
  }, []);

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setEstado("enviando");
    const { error } = await criarClienteNavegador().auth.signInWithOtp({
      email,
      options: {
        shouldCreateUser: false, // só entra quem foi convidado no Supabase
        emailRedirectTo: `${window.location.origin}/auth/callback`,
      },
    });
    setEstado(error ? "erro" : "enviado");
  }

  return (
    <main className="flex min-h-dvh items-center justify-center p-6">
      <div className="w-full max-w-sm rounded-3xl bg-white p-8 shadow-sm ring-1 ring-stone-200">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-3 flex size-14 items-center justify-center rounded-2xl bg-emerald-600 text-2xl text-white">
            ⌂
          </div>
          <h1 className="text-xl font-semibold">Central da Casa</h1>
          <p className="mt-1 text-sm text-stone-500">Listas, lembretes e a rotina da casa num lugar só.</p>
        </div>

        {estado === "entrando" ? (
          <p className="text-center text-sm text-stone-500">Entrando…</p>
        ) : estado === "enviado" ? (
          <p className="rounded-2xl bg-emerald-50 p-4 text-center text-sm text-emerald-800">
            Pronto! Abra o link que enviamos para <strong>{email}</strong>.
          </p>
        ) : (
          <form onSubmit={enviar} className="space-y-3">
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="seu@email.com"
              className="w-full rounded-xl border border-stone-200 px-4 py-3 outline-none focus:border-emerald-600"
            />
            <button
              disabled={estado === "enviando"}
              className="w-full rounded-xl bg-emerald-600 py-3 font-medium text-white hover:bg-emerald-700 disabled:opacity-60"
            >
              {estado === "enviando" ? "Enviando…" : "Receber link de acesso"}
            </button>
            {estado === "erro" && (
              <p className="text-center text-sm text-red-600">
                Não foi possível enviar. Este e-mail foi convidado?
              </p>
            )}
          </form>
        )}
      </div>
    </main>
  );
}
