"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { membroAtual } from "@/lib/dados";
import { criarClienteServidor } from "@/lib/supabase/server";

function texto(form: FormData, campo: string) {
  return String(form.get(campo) ?? "").trim();
}

export async function adicionarItem(form: FormData) {
  const { supabase, membro } = await membroAtual();
  const item = texto(form, "texto");
  const listaId = texto(form, "lista_id");
  if (!membro || !item || !listaId) return;
  await supabase.from("itens_lista").insert({
    lista_id: listaId,
    texto: item,
    quantidade: texto(form, "quantidade") || null,
    criado_por: membro.id,
  });
  revalidatePath("/", "layout");
}

export async function alternarItem(form: FormData) {
  const { supabase } = await membroAtual();
  const feito = texto(form, "feito") !== "true";
  await supabase
    .from("itens_lista")
    .update({ feito, feito_em: feito ? new Date().toISOString() : null })
    .eq("id", texto(form, "id"));
  revalidatePath("/", "layout");
}

export async function limparFeitos(form: FormData) {
  const { supabase } = await membroAtual();
  await supabase.from("itens_lista").delete().eq("lista_id", texto(form, "lista_id")).eq("feito", true);
  revalidatePath("/", "layout");
}

export async function criarLista(form: FormData) {
  const { supabase, membro } = await membroAtual();
  const nome = texto(form, "nome");
  if (!membro || !nome) return;
  await supabase.from("listas").insert({ casa_id: membro.casa_id, nome });
  revalidatePath("/", "layout");
}

export async function criarLembrete(form: FormData) {
  const { supabase, membro } = await membroAtual();
  const descricao = texto(form, "texto");
  const data = texto(form, "quando"); // "2026-12-20T08:00", hora de Brasília
  if (!membro || !descricao || !data) return;

  const destinatarios = form.getAll("destinatarios").map(String).filter(Boolean);
  await supabase.from("lembretes").insert({
    casa_id: membro.casa_id,
    texto: descricao,
    quando: new Date(`${data}:00-03:00`).toISOString(), // Brasil sem horário de verão
    recorrencia: texto(form, "recorrencia") || null,
    destinatarios: destinatarios.length ? destinatarios : [membro.id],
    criado_por: membro.id,
  });
  revalidatePath("/", "layout");
}

export async function cancelarLembrete(form: FormData) {
  const { supabase } = await membroAtual();
  await supabase.from("lembretes").update({ status: "cancelado" }).eq("id", texto(form, "id"));
  revalidatePath("/", "layout");
}

export async function sair() {
  const supabase = await criarClienteServidor();
  await supabase.auth.signOut();
  redirect("/entrar");
}
