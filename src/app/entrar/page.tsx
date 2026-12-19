"use client";

import { useEffect, useState } from "react";
import { ArrowRight, House, MailCheck } from "lucide-react";
import { botao, campo } from "@/components";
import { criarClienteNavegador } from "@/lib/supabase/client";

export default function Entrar() {
  const [email, setEmail] = useState("");
  const [estado, setEstado] = useState<"livre" | "enviando" | "enviado" | "erro">("livre");

  // Convites do painel do Supabase voltam com os tokens no "#" da URL (fluxo implícito).
  useEffect(() => {
    const hash = new URLSearchParams(window.location.hash.slice(1));
    const access_token = hash.get("access_token");
    const refresh_token = hash.get("refresh_token");
    if (!access_token || !refresh_token) return;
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
    <main className="gradiente-casa relative flex min-h-dvh items-center justify-center overflow-hidden p-5">
      <div className="pointer-events-none absolute -left-24 top-10 size-72 rounded-full bg-white/10 blur-3xl" />
      <div className="relative w-full max-w-sm">
        <div className="mb-8 text-center text-white">
          <div className="mx-auto mb-5 flex size-16 items-center justify-center rounded-[22px] bg-white/15 ring-1 ring-white/30 backdrop-blur">
            <House className="size-8" strokeWidth={2.2} />
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight">Central da Casa</h1>
          <p className="mt-2 text-[15px] text-white/80">Listas, lembretes e aparelhos da casa, também por mensagem.</p>
        </div>

        <div className="rounded-[32px] bg-cartao p-6 text-tinta shadow-[0_30px_60px_-20px_rgba(20,10,60,0.55)]">
          {estado === "enviado" ? (
            <div className="py-2 text-center">
              <div className="mx-auto mb-3 flex size-12 items-center justify-center rounded-2xl bg-acento-claro text-acento">
                <MailCheck className="size-6" />
              </div>
              <p className="font-bold">Confira seu e-mail</p>
              <p className="mt-1 text-sm text-suave">
                Enviamos um link para <strong className="text-tinta">{email}</strong>. Abra neste mesmo navegador.
              </p>
            </div>
          ) : (
            <form onSubmit={enviar} className="space-y-3">
              <label className="block text-sm font-semibold" htmlFor="email">
                Seu e-mail
              </label>
              <input
                id="email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="voce@email.com"
                className={campo}
              />
              <button disabled={estado === "enviando"} className={`${botao} w-full disabled:opacity-60`}>
                {estado === "enviando" ? "Enviando…" : "Receber link de acesso"}
                {estado !== "enviando" && <ArrowRight className="size-4" />}
              </button>
              {estado === "erro" && (
                <p className="text-center text-sm text-red-500">Não foi possível enviar. Este e-mail foi convidado?</p>
              )}
            </form>
          )}
        </div>
        <p className="mt-6 text-center text-xs text-white/70">
          Acesso só para convidados ·{" "}
          <a href="/demo" className="font-semibold text-white underline-offset-2 hover:underline">
            ver demonstração
          </a>
        </p>
      </div>
    </main>
  );
}
