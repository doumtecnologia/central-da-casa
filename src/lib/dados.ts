import "server-only";
import { redirect } from "next/navigation";
import { criarClienteServidor } from "@/lib/supabase/server";

export type Membro = { id: string; nome: string; casa_id: string };

/** Usuário logado + membro da casa. Liga o login ao membro no primeiro acesso. */
export async function membroAtual() {
  const supabase = await criarClienteServidor();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/entrar");

  let { data: membro } = await supabase
    .from("membros")
    .select("id, nome, casa_id")
    .eq("auth_user_id", auth.user.id)
    .maybeSingle<Membro>();

  if (!membro) {
    await supabase.rpc("vincular_membro");
    ({ data: membro } = await supabase
      .from("membros")
      .select("id, nome, casa_id")
      .eq("auth_user_id", auth.user.id)
      .maybeSingle<Membro>());
  }
  return { supabase, membro, email: auth.user.email };
}

export const FUSO = "America/Sao_Paulo";

export function formatarQuando(iso: string) {
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: FUSO,
    weekday: "short",
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}
