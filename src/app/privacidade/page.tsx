import type { Metadata } from "next";
import Link from "next/link";
import { House } from "lucide-react";

export const metadata: Metadata = { title: "Política de privacidade · Central da Casa" };

export default function Privacidade() {
  return (
    <main className="mx-auto max-w-2xl px-5 py-12">
      <Link href="/" className="mb-8 inline-flex items-center gap-2 text-sm font-semibold text-acento">
        <House className="size-4" /> Central da Casa
      </Link>
      <h1 className="text-3xl font-extrabold tracking-tight">Política de privacidade</h1>
      <p className="mt-2 text-sm text-suave">Atualizada em 18 de dezembro de 2026</p>

      <div className="mt-8 space-y-6 text-[15px] leading-relaxed [&_h2]:mb-2 [&_h2]:text-lg [&_h2]:font-bold [&_h2]:tracking-tight">
        <section>
          <h2>O que é</h2>
          <p>
            A Central da Casa é um sistema pessoal e de uso doméstico, mantido por André Melo (Doum Tecnologia, Ourinhos/SP), para organizar
            listas, lembretes e contas de uma única casa. Ela não é oferecida ao público e só atende pessoas previamente cadastradas como
            moradoras.
          </p>
        </section>
        <section>
          <h2>Quais dados são tratados</h2>
          <ul className="list-disc space-y-1 pl-5">
            <li>Nome, e-mail e número de WhatsApp das pessoas cadastradas na casa.</li>
            <li>O texto das mensagens enviadas ao número da Central pelo WhatsApp, para entender o pedido e responder.</li>
            <li>Os itens de listas e os lembretes criados por essas pessoas.</li>
          </ul>
          <p className="mt-2">Mensagens de números que não estão cadastrados são ignoradas e não são guardadas.</p>
        </section>
        <section>
          <h2>Para que são usados</h2>
          <p>
            Apenas para o funcionamento da Central: registrar listas e lembretes, enviar os avisos combinados por WhatsApp e mostrar tudo no
            painel. Os dados não são vendidos, compartilhados para publicidade nem usados para outra finalidade.
          </p>
        </section>
        <section>
          <h2>Onde ficam</h2>
          <p>
            Em um banco de dados Supabase (região São Paulo), com acesso restrito às pessoas da casa. As mensagens passam pela API oficial do
            WhatsApp (Meta) e por uma automação n8n mantida pelo responsável.
          </p>
        </section>
        <section>
          <h2>Seus direitos (LGPD)</h2>
          <p>
            Qualquer pessoa cadastrada pode pedir acesso, correção ou exclusão dos seus dados, ou deixar de usar a Central, pelo e-mail{" "}
            <a href="mailto:contato@doumtecnologia.com.br" className="font-semibold text-acento">
              contato@doumtecnologia.com.br
            </a>
            . A exclusão remove o cadastro, as mensagens registradas e os lembretes da pessoa.
          </p>
        </section>
      </div>
    </main>
  );
}
