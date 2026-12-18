import { sair } from "@/app/actions";
import { Cartao } from "@/components";
import { membroAtual } from "@/lib/dados";
import { Moldura } from "@/ui/telas";

export default async function PainelLayout({ children }: LayoutProps<"/">) {
  const { membro, email } = await membroAtual();

  return (
    <Moldura nome={membro?.nome ?? email ?? "você"} base="" sair={sair}>
      {membro ? (
        children
      ) : (
        <Cartao className="border-amber-400/40 bg-amber-400/10">
          <p className="font-bold">Seu login ainda não está ligado a nenhuma casa.</p>
          <p className="mt-1 text-sm text-suave">
            Peça para cadastrarem o e-mail <strong className="text-tinta">{email}</strong> na tabela <code>membros</code>.
          </p>
        </Cartao>
      )}
    </Moldura>
  );
}
