import { comandar } from "@/app/actions";
import { membroAtual } from "@/lib/dados";
import { agoraISO } from "@/lib/datas";
import { PainelSeguranca } from "@/ui/seguranca";
import { TelaCasa } from "@/ui/telas-casa";

export default async function Casa() {
  const { supabase, membro } = await membroAtual();
  if (!membro) return null;

  const [
    { data: aparelhos },
    { data: recentes },
    { data: estado },
    { data: alertas },
    { data: visitas },
  ] = await Promise.all([
    supabase.from("aparelhos").select("id, nome_alexa").order("nome_alexa"),
    supabase
      .from("comandos_casa")
      .select("id, comando, status, criado_em")
      .order("criado_em", { ascending: false })
      .limit(6),
    supabase
      .from("casas")
      .select(
        "casa_vazia, casa_vazia_desde, alarme_noite, alarme_noite_desde, alarme_disparo_em, alarme_disparo_local, ultimo_batimento, ha_ok_em, fora_desde",
      )
      .eq("id", membro.casa_id)
      .maybeSingle(),
    supabase
      .from("alertas")
      .select("id, origem, texto, criado_em")
      .order("criado_em", { ascending: false })
      .limit(12),
    supabase
      .from("visitas")
      .select("id, nome, inicio, fim, semanal")
      .eq("ativo", true)
      .order("inicio")
      .limit(6),
  ]);
  const agora = agoraISO();

  return (
    <>
      <TelaCasa
        aparelhos={aparelhos ?? []}
        recentes={recentes ?? []}
        comandar={comandar}
      />
      <PainelSeguranca
        estado={estado}
        alertas={alertas ?? []}
        visitas={(visitas ?? []).filter(
          (v: { semanal: boolean; fim: string }) => v.semanal || v.fim > agora,
        )}
        saude={
          estado
            ? {
                ultimo_batimento: estado.ultimo_batimento,
                ha_ok_em: estado.ha_ok_em,
                fora_desde: estado.fora_desde,
                agora,
              }
            : null
        }
      />
    </>
  );
}
