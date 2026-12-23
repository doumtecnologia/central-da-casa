import { Cctv, House, ShieldCheck, ShieldOff, Siren } from "lucide-react";
import { Linhas, Painel, Vazio } from "@/components";
import { FUSO } from "@/lib/datas";

export type EstadoSeguranca = {
  casa_vazia: boolean;
  casa_vazia_desde: string | null;
  alarme_noite: boolean;
  alarme_noite_desde: string | null;
  alarme_disparo_em: string | null;
  alarme_disparo_local: string | null;
};
export type Alerta = {
  id: string;
  origem: string;
  texto: string;
  criado_em: string;
};

const quando = new Intl.DateTimeFormat("pt-BR", {
  timeZone: FUSO,
  weekday: "short",
  day: "2-digit",
  month: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
});
const limpar = (t: string) =>
  t
    .replace(/<[^>]+>/g, "")
    .replace(/\s·\s\d\d:\d\d/, "")
    .split("\n")[0];

function Modo({
  ligado,
  titulo,
  desde,
  ajuda,
  icone: Icone,
}: {
  ligado: boolean;
  titulo: string;
  desde: string | null;
  ajuda: string;
  icone: typeof House;
}) {
  return (
    <div
      className={`flex items-start gap-3 rounded-2xl border p-4 ${ligado ? "border-acento bg-acento-claro" : "border-borda bg-cartao-2"}`}
    >
      <span
        className={`flex size-10 shrink-0 items-center justify-center rounded-full ${ligado ? "bg-acento text-white dark:text-fundo" : "bg-cartao text-suave"}`}
      >
        <Icone className="size-5" />
      </span>
      <div className="min-w-0">
        <p className="font-extrabold">
          {titulo}:{" "}
          <span className={ligado ? "text-acento" : "text-suave"}>
            {ligado ? "ligado" : "desligado"}
          </span>
        </p>
        <p className="text-[13px] text-suave">
          {ligado && desde ? `desde ${quando.format(new Date(desde))}` : ajuda}
        </p>
      </div>
    </div>
  );
}

/** Segurança: estado dos modos (espelhado do Home Assistant pelo vigia) e os últimos avisos. Sem vídeo aqui, de propósito. */
export function PainelSeguranca({
  estado,
  alertas,
}: {
  estado: EstadoSeguranca | null;
  alertas: Alerta[];
}) {
  const e = estado ?? {
    casa_vazia: false,
    casa_vazia_desde: null,
    alarme_noite: false,
    alarme_noite_desde: null,
    alarme_disparo_em: null,
    alarme_disparo_local: null,
  };
  const movimentos = alertas.filter((a) =>
    a.origem.startsWith("binary_sensor."),
  );
  return (
    <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-12">
      <Painel
        titulo="Segurança"
        meta={<Cctv className="size-4" />}
        className="lg:col-span-5"
      >
        <div className="space-y-3">
          <Modo
            ligado={e.casa_vazia}
            titulo="Casa vazia"
            desde={e.casa_vazia_desde}
            ajuda="Mande “saímos” no Telegram para ligar."
            icone={e.casa_vazia ? ShieldCheck : House}
          />
          <Modo
            ligado={e.alarme_noite}
            titulo="Alarme da noite"
            desde={e.alarme_noite_desde}
            ajuda="Às 20h o Coelho pergunta no Telegram."
            icone={e.alarme_noite ? Siren : ShieldOff}
          />
        </div>
        {e.alarme_disparo_em && (
          <p className="mt-3 text-[13px] text-suave">
            Último disparo: {quando.format(new Date(e.alarme_disparo_em))}
            {e.alarme_disparo_local ? ` (${e.alarme_disparo_local})` : ""}
          </p>
        )}
        <p className="mt-3 text-[12px] text-suave">
          O vídeo fica só dentro de casa, no Home Assistant. Aqui aparecem só os
          avisos.
        </p>
      </Painel>

      <Painel
        titulo="Últimos avisos das câmeras"
        meta={`${movimentos.length} recentes`}
        className="lg:col-span-7"
      >
        {alertas.length ? (
          <Linhas className="-my-3">
            {alertas.map((a) => (
              <li
                key={a.id}
                className="flex items-baseline justify-between gap-3 py-2.5"
              >
                <span
                  className={`min-w-0 truncate ${a.texto.includes("ALARME") ? "font-bold text-alerta" : ""}`}
                >
                  {limpar(a.texto)}
                </span>
                <span className="shrink-0 text-[13px] text-suave tabular-nums">
                  {quando.format(new Date(a.criado_em))}
                </span>
              </li>
            ))}
          </Linhas>
        ) : (
          <Vazio>
            Nenhum aviso ainda. Eles aparecem aqui quando o modo casa vazia ou o
            alarme estiverem ligados.
          </Vazio>
        )}
      </Painel>
    </div>
  );
}
