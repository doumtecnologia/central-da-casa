"use client";

import { useEffect, useState } from "react";
import { MailCheck } from "lucide-react";
import { botao, campo } from "@/components";
import { Coelho } from "@/ui/ilustracoes";
import { criarClienteNavegador } from "@/lib/supabase/client";

export default function Entrar() {
  const [email, setEmail] = useState("");
  const [estado, setEstado] = useState<
    "livre" | "enviando" | "enviado" | "erro"
  >("livre");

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
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-6 py-12">
      <Coelho pose="relogio" className="w-36" />
      <h1 className="mt-4 font-[family-name:var(--font-conto)] text-[52px] leading-none">
        Coelho
      </h1>
      <p className="mt-2 font-[family-name:var(--font-conto)] text-[22px] text-acento">
        a central da casa que corre por vocês
      </p>
      <p className="mt-6 border-t border-borda pt-4 text-[15px] leading-relaxed text-suave">
        Contas, listas, lembretes e os aparelhos da casa num lugar só. O Coelho
        vive com pressa para a família não precisar viver.
      </p>

      <div className="mt-10">
        {estado === "enviado" ? (
          <div className="flex gap-3 border-l-2 border-acento pl-4">
            <MailCheck className="mt-0.5 size-5 shrink-0 text-acento" />
            <div>
              <p className="font-semibold">Confira seu e-mail</p>
              <p className="mt-1 text-[14px] text-suave">
                O link de acesso foi para{" "}
                <strong className="text-tinta">{email}</strong>. Abra neste
                mesmo navegador.
              </p>
            </div>
          </div>
        ) : (
          <form onSubmit={enviar} className="space-y-3">
            <label className="block text-[14px] font-semibold" htmlFor="email">
              E-mail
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
            <button
              disabled={estado === "enviando"}
              className={`${botao} w-full disabled:opacity-60`}
            >
              {estado === "enviando" ? "Enviando…" : "Seguir o Coelho"}
            </button>
            {estado === "erro" && (
              <p className="text-[14px] text-alerta">
                Não foi possível enviar o link. Confira se este e-mail foi
                convidado para a casa.
              </p>
            )}
          </form>
        )}
      </div>

      <p className="mt-12 text-[13px] text-suave">
        Acesso só para quem foi convidado.{" "}
        <a
          href="/demo"
          className="font-medium text-acento underline underline-offset-4"
        >
          Ver a demonstração
        </a>
      </p>
    </main>
  );
}
