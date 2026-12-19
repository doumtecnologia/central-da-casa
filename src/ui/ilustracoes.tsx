/**
 * O Coelho da Central: personagem próprio, desenhado do zero para o projeto.
 * Inspirado no Coelho Branco do livro de Lewis Carroll (1865, domínio público): colete, gravata
 * e um relógio de bolso, sempre com pressa. Não reproduz nenhuma adaptação para cinema ou TV.
 */

type Pose = "relogio" | "correndo" | "cha";

const ROSA = "#ffb3c6";
const traco = {
  stroke: "var(--tinta)",
  strokeWidth: 4,
  strokeLinejoin: "round" as const,
  strokeLinecap: "round" as const,
};

function Orelhas({ correndo }: { correndo: boolean }) {
  const ang = correndo ? [-34, -18] : [-12, 14];
  return (
    <g>
      <g transform={`rotate(${ang[0]} 100 70)`}>
        <ellipse cx="100" cy="36" rx="15" ry="44" fill="#fff" {...traco} />
        <ellipse cx="100" cy="40" rx="6.5" ry="30" fill={ROSA} />
      </g>
      <g transform={`rotate(${ang[1]} 142 70)`}>
        <ellipse cx="142" cy="34" rx="15" ry="44" fill="#fff" {...traco} />
        <ellipse cx="142" cy="38" rx="6.5" ry="30" fill={ROSA} />
      </g>
    </g>
  );
}

function Rosto({ pose }: { pose: Pose }) {
  return (
    <g>
      <circle cx="120" cy="100" r="48" fill="#fff" {...traco} />
      {pose === "cha" ? (
        <>
          <path
            d="M97 99 Q104 92 111 99"
            fill="none"
            {...traco}
            strokeWidth={3.5}
          />
          <path
            d="M131 99 Q138 92 145 99"
            fill="none"
            {...traco}
            strokeWidth={3.5}
          />
        </>
      ) : (
        <>
          <ellipse
            cx="104"
            cy="97"
            rx="5.5"
            ry={pose === "correndo" ? 8.5 : 7}
            fill="var(--tinta)"
          />
          <ellipse
            cx="138"
            cy="97"
            rx="5.5"
            ry={pose === "correndo" ? 8.5 : 7}
            fill="var(--tinta)"
          />
          <circle cx="106" cy="94" r="2" fill="#fff" />
          <circle cx="140" cy="94" r="2" fill="#fff" />
        </>
      )}
      <circle cx="92" cy="114" r="8" fill={ROSA} opacity=".7" />
      <circle cx="150" cy="114" r="8" fill={ROSA} opacity=".7" />
      <path
        d="M115 109 L127 109 L121 116 Z"
        fill={ROSA}
        stroke="var(--tinta)"
        strokeWidth={2}
        strokeLinejoin="round"
      />
      {pose === "correndo" ? (
        <ellipse cx="121" cy="126" rx="5" ry="6" fill="var(--tinta)" />
      ) : (
        <path
          d="M113 120 Q121 128 129 120"
          fill="none"
          {...traco}
          strokeWidth={3}
        />
      )}
      <g
        stroke="var(--tinta)"
        strokeWidth={1.6}
        strokeLinecap="round"
        opacity=".55"
      >
        <line x1="84" y1="110" x2="64" y2="106" />
        <line x1="84" y1="116" x2="63" y2="118" />
        <line x1="158" y1="110" x2="178" y2="106" />
        <line x1="158" y1="116" x2="179" y2="118" />
      </g>
    </g>
  );
}

function Relogio({ x, y, r = 17 }: { x: number; y: number; r?: number }) {
  return (
    <g>
      <circle
        cx={x}
        cy={y - r - 4}
        r="4"
        fill="none"
        stroke="var(--ouro)"
        strokeWidth={3}
      />
      <circle
        cx={x}
        cy={y}
        r={r}
        fill="var(--ouro)"
        {...traco}
        strokeWidth={3}
      />
      <circle cx={x} cy={y} r={r - 5} fill="#fff" />
      <line
        x1={x}
        y1={y}
        x2={x}
        y2={y - r + 8}
        stroke="var(--tinta)"
        strokeWidth={2.2}
        strokeLinecap="round"
      />
      <line
        x1={x}
        y1={y}
        x2={x - 5}
        y2={y - 4}
        stroke="var(--tinta)"
        strokeWidth={2}
        strokeLinecap="round"
      />
      <circle cx={x} cy={y} r="1.8" fill="var(--acento)" />
    </g>
  );
}

function Xicara({ x, y }: { x: number; y: number }) {
  return (
    <g>
      <path
        d={`M${x - 18} ${y - 12} Q${x - 12} ${y - 22} ${x - 6} ${y - 12} Q${x} ${y - 2} ${x + 6} ${y - 12}`}
        fill="none"
        stroke="var(--suave)"
        strokeWidth={2.5}
        strokeLinecap="round"
        opacity=".7"
      />
      <ellipse
        cx={x}
        cy={y + 20}
        rx="26"
        ry="6"
        fill="var(--ceu)"
        {...traco}
        strokeWidth={3}
      />
      <path
        d={`M${x - 18} ${y} L${x + 18} ${y} L${x + 13} ${y + 18} Q${x} ${y + 24} ${x - 13} ${y + 18} Z`}
        fill="#fff"
        {...traco}
        strokeWidth={3}
      />
      <path
        d={`M${x + 17} ${y + 4} q12 2 6 12 q-3 3 -8 1`}
        fill="none"
        {...traco}
        strokeWidth={3}
      />
      <circle cx={x - 4} cy={y + 9} r="3" fill="var(--acento)" />
    </g>
  );
}

/** O Coelho. `pose`: olhando o relógio, correndo (atrasado) ou tomando chá (tudo em dia). */
export function Coelho({
  pose = "relogio",
  className = "w-40",
}: {
  pose?: Pose;
  className?: string;
}) {
  const correndo = pose === "correndo";
  return (
    <svg
      viewBox="0 0 240 262"
      className={className}
      role="img"
      aria-label={
        correndo
          ? "O Coelho correndo, atrasado"
          : pose === "cha"
            ? "O Coelho tomando chá"
            : "O Coelho olhando o relógio"
      }
    >
      <ellipse
        cx="120"
        cy="250"
        rx={correndo ? 70 : 58}
        ry="8"
        fill="var(--tinta)"
        opacity=".1"
      />
      {correndo && (
        <g
          stroke="var(--ceu)"
          strokeWidth={4}
          strokeLinecap="round"
          opacity=".8"
        >
          <line x1="10" y1="150" x2="48" y2="150" />
          <line x1="20" y1="174" x2="56" y2="174" />
          <line x1="4" y1="198" x2="40" y2="198" />
        </g>
      )}
      <g transform={correndo ? "rotate(-9 120 180)" : undefined}>
        {/* pés */}
        {correndo ? (
          <>
            <ellipse
              cx="70"
              cy="232"
              rx="24"
              ry="11"
              transform="rotate(-24 70 232)"
              fill="#fff"
              {...traco}
            />
            <ellipse
              cx="166"
              cy="240"
              rx="24"
              ry="11"
              transform="rotate(10 166 240)"
              fill="#fff"
              {...traco}
            />
          </>
        ) : (
          <>
            <ellipse cx="96" cy="240" rx="23" ry="11" fill="#fff" {...traco} />
            <ellipse cx="144" cy="240" rx="23" ry="11" fill="#fff" {...traco} />
          </>
        )}
        {/* corpo e colete */}
        <ellipse cx="120" cy="186" rx="50" ry="56" fill="#fff" {...traco} />
        <path
          d="M78 164 Q120 146 162 164 L158 222 Q120 240 82 222 Z"
          fill="var(--acento)"
          {...traco}
          strokeWidth={3.5}
        />
        <path
          d="M105 156 L120 194 L135 156 Z"
          fill="#fff"
          stroke="var(--tinta)"
          strokeWidth={3}
          strokeLinejoin="round"
        />
        <circle
          cx="120"
          cy="206"
          r="4"
          fill="var(--ouro)"
          stroke="var(--tinta)"
          strokeWidth={2}
        />
        <circle
          cx="120"
          cy="221"
          r="4"
          fill="var(--ouro)"
          stroke="var(--tinta)"
          strokeWidth={2}
        />
        {/* gravata */}
        <path
          d="M120 152 L102 142 L102 162 Z M120 152 L138 142 L138 162 Z"
          fill="var(--ceu)"
          {...traco}
          strokeWidth={3}
        />
        <circle
          cx="120"
          cy="152"
          r="5"
          fill="var(--ceu)"
          {...traco}
          strokeWidth={3}
        />
        {/* braço esquerdo */}
        <ellipse
          cx={correndo ? 70 : 74}
          cy={correndo ? 168 : 196}
          rx="12"
          ry="14"
          fill="#fff"
          {...traco}
        />
        {/* braço direito: relógio ou xícara */}
        {pose === "cha" ? (
          <>
            <Xicara x={172} y={168} />
            <ellipse cx="160" cy="194" rx="12" ry="12" fill="#fff" {...traco} />
            <path
              d="M120 206 Q100 232 112 238"
              fill="none"
              stroke="var(--ouro)"
              strokeWidth={2.5}
              strokeDasharray="2 4"
              strokeLinecap="round"
            />
          </>
        ) : (
          <>
            <path
              d="M120 206 Q150 214 162 182"
              fill="none"
              stroke="var(--ouro)"
              strokeWidth={2.5}
              strokeDasharray="2 4"
              strokeLinecap="round"
            />
            <Relogio x={correndo ? 182 : 172} y={correndo ? 140 : 160} />
            <ellipse
              cx={correndo ? 170 : 164}
              cy={correndo ? 156 : 176}
              rx="12"
              ry="12"
              fill="#fff"
              {...traco}
            />
          </>
        )}
        <Orelhas correndo={correndo} />
        <Rosto pose={pose} />
        {correndo && (
          <path
            d="M176 70 q6 10 0 14 q-6 -4 0 -14 Z"
            fill="var(--ceu)"
            stroke="var(--tinta)"
            strokeWidth={2}
          />
        )}
      </g>
    </svg>
  );
}

/** Naipes de baralho espalhados, para enfeitar cabeçalhos. */
export function Naipes({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 200 60" className={className} aria-hidden>
      <text x="8" y="30" fontSize="22" fill="var(--acento)" opacity=".5">
        ♥
      </text>
      <text x="52" y="50" fontSize="16" fill="var(--tinta)" opacity=".25">
        ♠
      </text>
      <text x="96" y="22" fontSize="18" fill="var(--acento)" opacity=".35">
        ♦
      </text>
      <text x="142" y="46" fontSize="20" fill="var(--tinta)" opacity=".2">
        ♣
      </text>
      <text x="180" y="18" fontSize="14" fill="var(--ouro)" opacity=".6">
        ♥
      </text>
    </svg>
  );
}
