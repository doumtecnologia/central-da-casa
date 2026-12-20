"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { membroAtual } from "@/lib/dados";
import { criarClienteServidor } from "@/lib/supabase/server";

function texto(form: FormData, campo: string) {
  return String(form.get(campo) ?? "").trim();
}

/** "1.500,00", "1500,5", "R$ 1500" → número (ou null). */
function dinheiro(bruto: string) {
  const s = bruto.replace(/[R$\s]/g, "");
  if (!s) return null;
  const n = Number(
    /,\d{1,2}$/.test(s)
      ? s.replace(/\./g, "").replace(",", ".")
      : s.replace(/,/g, ""),
  );
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : null;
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
  await supabase
    .from("itens_lista")
    .delete()
    .eq("lista_id", texto(form, "lista_id"))
    .eq("feito", true);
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

  const destinatarios = form
    .getAll("destinatarios")
    .map(String)
    .filter(Boolean);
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
  await supabase
    .from("lembretes")
    .update({ status: "cancelado" })
    .eq("id", texto(form, "id"));
  revalidatePath("/", "layout");
}

export async function criarConta(form: FormData) {
  const { supabase, membro } = await membroAtual();
  const descricao = texto(form, "descricao");
  const vencimento = texto(form, "vencimento"); // AAAA-MM-DD
  if (!membro || !descricao || !/^\d{4}-\d{2}-\d{2}$/.test(vencimento)) return;
  const bruto = texto(form, "valor").replace(/[R$\s]/g, "");
  const valor = bruto
    ? Number(
        /,\d{1,2}$/.test(bruto)
          ? bruto.replace(/\./g, "").replace(",", ".")
          : bruto.replace(",", "."),
      )
    : null;
  const { data: categoria } = await supabase.rpc("categoria_conta", {
    t: descricao,
  });
  await supabase.from("contas").insert({
    casa_id: membro.casa_id,
    descricao,
    categoria: categoria ?? "outros",
    valor: valor != null && Number.isFinite(valor) && valor > 0 ? valor : null,
    vencimento,
    recorrente: texto(form, "recorrente") === "true",
    codigo: texto(form, "codigo") || null,
    origem: "painel",
    criado_por: membro.id,
  });
  revalidatePath("/", "layout");
}

export async function pagarConta(form: FormData) {
  const { supabase } = await membroAtual();
  await supabase.rpc("pagar_conta", { p_id: texto(form, "id") });
  revalidatePath("/", "layout");
}

export async function cancelarConta(form: FormData) {
  const { supabase } = await membroAtual();
  await supabase
    .from("contas")
    .update({ status: "cancelada" })
    .eq("id", texto(form, "id"));
  revalidatePath("/", "layout");
}

/** Botões da tela Casa: grava o pedido; o n8n entrega à Alexa em até 3 s. O banco só aceita comando de aparelho. */
export async function comandar(form: FormData) {
  const { supabase, membro } = await membroAtual();
  const comando = texto(form, "comando").toLowerCase().slice(0, 120);
  if (!membro || !comando) return;
  await supabase
    .from("comandos_casa")
    .insert({ casa_id: membro.casa_id, comando, criado_por: membro.id });
  revalidatePath("/", "layout");
}

/* ── Financeiro ── */
export async function criarEntrada(form: FormData) {
  const { supabase, membro } = await membroAtual();
  const descricao = texto(form, "descricao").slice(0, 120);
  const previsto = texto(form, "previsto_em");
  const valor = dinheiro(texto(form, "valor"));
  const categoria = ["aluguel", "salario", "extra", "outros"].includes(
    texto(form, "categoria"),
  )
    ? texto(form, "categoria")
    : "outros";
  if (!membro || !descricao || !valor || !/^\d{4}-\d{2}-\d{2}$/.test(previsto))
    return;
  await supabase.from("entradas").insert({
    casa_id: membro.casa_id,
    descricao,
    categoria,
    valor,
    previsto_em: previsto,
    recorrente: texto(form, "recorrente") === "true",
    criado_por: membro.id,
  });
  revalidatePath("/", "layout");
}

export async function receberEntrada(form: FormData) {
  const { supabase } = await membroAtual();
  await supabase.rpc("receber_entrada", { p_id: texto(form, "id") });
  revalidatePath("/", "layout");
}

export async function cancelarEntrada(form: FormData) {
  const { supabase } = await membroAtual();
  await supabase
    .from("entradas")
    .update({ status: "cancelada" })
    .eq("id", texto(form, "id"));
  revalidatePath("/", "layout");
}

export async function salvarOrcamento(form: FormData) {
  const { supabase, membro } = await membroAtual();
  const categoria = texto(form, "categoria").slice(0, 30);
  if (!membro || !categoria) return;
  const limite = dinheiro(texto(form, "limite"));
  if (!limite)
    await supabase
      .from("orcamentos")
      .delete()
      .eq("casa_id", membro.casa_id)
      .eq("categoria", categoria);
  else
    await supabase
      .from("orcamentos")
      .upsert({ casa_id: membro.casa_id, categoria, limite });
  revalidatePath("/", "layout");
}

/** Pergunta para o Coelho: grava o pedido; o n8n responde com o Claude em alguns segundos. */
export async function pedirAnalise(form: FormData) {
  const { supabase, membro } = await membroAtual();
  const pergunta = texto(form, "pergunta").slice(0, 500);
  if (!membro || pergunta.length < 3) return;
  await supabase
    .from("analises")
    .insert({ casa_id: membro.casa_id, pergunta, criado_por: membro.id });
  revalidatePath("/", "layout");
}

export async function sair() {
  const supabase = await criarClienteServidor();
  await supabase.auth.signOut();
  redirect("/entrar");
}
