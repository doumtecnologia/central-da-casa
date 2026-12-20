"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Enquanto `ativo`, pede ao servidor a versão nova da página a cada `ms` (ex.: esperando a resposta do Coelho). */
export function AtualizarEnquanto({
  ativo,
  ms = 3000,
}: {
  ativo: boolean;
  ms?: number;
}) {
  const router = useRouter();
  useEffect(() => {
    if (!ativo) return;
    const t = setInterval(() => router.refresh(), ms);
    return () => clearInterval(t);
  }, [ativo, ms, router]);
  return null;
}
