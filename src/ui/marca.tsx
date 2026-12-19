/**
 * Marca do Coelho: um relógio de bolso com orelhas no lugar da coroa,
 * ponteiros a cinco minutos do meio-dia (sempre quase atrasado).
 */
export function MarcaCoelho({ className = "size-9" }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden>
      <ellipse
        cx="16.5"
        cy="7"
        rx="2.6"
        ry="6.5"
        transform="rotate(-12 16.5 7)"
        fill="var(--cartao)"
        stroke="var(--tinta)"
        strokeWidth="1.6"
      />
      <ellipse
        cx="23.5"
        cy="7"
        rx="2.6"
        ry="6.5"
        transform="rotate(12 23.5 7)"
        fill="var(--cartao)"
        stroke="var(--tinta)"
        strokeWidth="1.6"
      />
      <ellipse
        cx="16.7"
        cy="7.6"
        rx="0.9"
        ry="3.8"
        transform="rotate(-12 16.7 7.6)"
        fill="var(--alerta)"
        opacity=".55"
      />
      <ellipse
        cx="23.3"
        cy="7.6"
        rx="0.9"
        ry="3.8"
        transform="rotate(12 23.3 7.6)"
        fill="var(--alerta)"
        opacity=".55"
      />
      <rect x="17.5" y="11.5" width="5" height="3" rx="1" fill="var(--ouro)" />
      <circle cx="20" cy="25.5" r="12" fill="var(--ouro)" />
      <circle cx="20" cy="25.5" r="9.6" fill="var(--cartao)" />
      <line
        x1="20"
        y1="25.5"
        x2="20"
        y2="17.8"
        stroke="var(--tinta)"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <line
        x1="20"
        y1="25.5"
        x2="17.3"
        y2="19.6"
        stroke="var(--tinta)"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
      <circle cx="20" cy="25.5" r="1.3" fill="var(--alerta)" />
    </svg>
  );
}
