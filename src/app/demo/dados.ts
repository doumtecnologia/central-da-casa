// Dados fictícios da demonstração pública (/demo). Nada aqui toca o Supabase.
const em = (horas: number) =>
  new Date(Date.now() + horas * 3_600_000).toISOString();

export const membrosDemo = [
  { id: "m1", nome: "Ana" },
  { id: "m2", nome: "Leo" },
];

export const lembretesDemo = () => [
  {
    id: "r1",
    texto: "Pagar a conta de luz",
    quando: em(3),
    recorrencia: "mensal",
    destinatarios: ["m1", "m2"],
  },
  {
    id: "r2",
    texto: "Reunião de pais na escola",
    quando: em(26),
    recorrencia: null,
    destinatarios: ["m1", "m2"],
  },
  {
    id: "r3",
    texto: "Vacina do bebê",
    quando: em(50),
    recorrencia: null,
    destinatarios: ["m1"],
  },
  {
    id: "r4",
    texto: "Trocar o filtro do ar",
    quando: em(98),
    recorrencia: "mensal",
    destinatarios: ["m2"],
  },
  {
    id: "r5",
    texto: "Levar o lixo reciclável",
    quando: em(122),
    recorrencia: "semanal",
    destinatarios: ["m2"],
  },
];

export const recentesDemo = () => [
  {
    id: "e1",
    texto: "Mensalidade da escola chegou no DDA",
    quando: em(-20),
    status: "enviado",
  },
  { id: "e2", texto: "Comprar fraldas", quando: em(-44), status: "enviado" },
];

export const itensDemo: Record<
  string,
  { id: string; texto: string; quantidade: string | null; feito: boolean }[]
> = {
  l1: [
    { id: "i1", texto: "Leite integral", quantidade: "6", feito: false },
    { id: "i2", texto: "Café", quantidade: "2", feito: false },
    { id: "i3", texto: "Bananas", quantidade: "1 dz", feito: false },
    { id: "i4", texto: "Pão de forma", quantidade: null, feito: false },
    { id: "i5", texto: "Detergente", quantidade: "3", feito: true },
    { id: "i6", texto: "Arroz", quantidade: "5 kg", feito: true },
  ],
  l2: [
    { id: "i7", texto: "Pomada para assadura", quantidade: null, feito: false },
    { id: "i8", texto: "Soro fisiológico", quantidade: "2", feito: false },
  ],
  l3: [
    { id: "i9", texto: "Lâmpada da cozinha", quantidade: null, feito: false },
    { id: "i10", texto: "Pilhas AA", quantidade: "4", feito: false },
    { id: "i11", texto: "Chamar o eletricista", quantidade: null, feito: true },
  ],
};

export const listasDemo = [
  { id: "l3", nome: "Casa" },
  { id: "l2", nome: "Farmácia" },
  { id: "l1", nome: "Mercado" },
].map((l) => ({
  ...l,
  abertos: itensDemo[l.id].filter((i) => !i.feito).length,
}));

const diaISO = (dias: number) => {
  const d = new Date(Date.now() + dias * 86_400_000 - 3 * 3_600_000);
  return d.toISOString().slice(0, 10);
};

export const contasDemo = () => [
  {
    id: "c1",
    descricao: "Mensalidade da escola",
    categoria: "escola",
    valor: 1850,
    vencimento: diaISO(-1),
    recorrente: true,
    codigo: "34191.79001 01043.510047 91020.150008 1 99990000185000",
    status: "aberta",
    paga_em: null,
  },
  {
    id: "c2",
    descricao: "Conta de luz",
    categoria: "luz",
    valor: 231.4,
    vencimento: diaISO(0),
    recorrente: true,
    codigo: null,
    status: "aberta",
    paga_em: null,
  },
  {
    id: "c3",
    descricao: "Conta de água",
    categoria: "agua",
    valor: 98.5,
    vencimento: diaISO(3),
    recorrente: true,
    codigo: null,
    status: "aberta",
    paga_em: null,
  },
  {
    id: "c4",
    descricao: "Internet",
    categoria: "internet",
    valor: 119.9,
    vencimento: diaISO(9),
    recorrente: true,
    codigo: null,
    status: "aberta",
    paga_em: null,
  },
  {
    id: "c7",
    descricao: "Plano de saúde",
    categoria: "saude",
    valor: 642,
    vencimento: diaISO(24),
    recorrente: true,
    codigo: null,
    status: "aberta",
    paga_em: null,
    prevista: true,
  },
  {
    id: "c5",
    descricao: "Plano de saúde",
    categoria: "saude",
    valor: 642,
    vencimento: diaISO(-7),
    recorrente: true,
    codigo: null,
    status: "paga",
    paga_em: new Date(Date.now() - 6 * 86_400_000).toISOString(),
    comprovante_em: diaISO(-6),
  },
  {
    id: "c6",
    descricao: "Fatura do cartão",
    categoria: "cartao",
    valor: 1312.77,
    vencimento: diaISO(-4),
    recorrente: false,
    codigo: null,
    status: "paga",
    paga_em: new Date(Date.now() - 4 * 86_400_000).toISOString(),
  },
];

export const aparelhosDemo = [
  { id: "a1", nome_alexa: "ar" },
  { id: "a2", nome_alexa: "tv" },
];

export const comandosDemo = () => [
  {
    id: "k1",
    comando: "desliga o ar",
    status: "enviado",
    criado_em: new Date(Date.now() - 40 * 60_000).toISOString(),
  },
  {
    id: "k2",
    comando: "liga o ar",
    status: "enviado",
    criado_em: new Date(Date.now() - 140 * 60_000).toISOString(),
  },
];

/** Histórico fictício: contas pagas nos últimos meses, para os gráficos da demonstração. */
export const historicoDemo = () => {
  const base = contasDemo();
  const pagas: typeof base = [];
  const mensais = [
    {
      d: "Conta de luz",
      c: "luz",
      v: [212.3, 198.7, 240.1, 263.4, 227.9],
      dia: 19,
    },
    {
      d: "Conta de água",
      c: "agua",
      v: [91.2, 88.4, 102.7, 95.3, 99.1],
      dia: 22,
    },
    {
      d: "Mensalidade da escola",
      c: "escola",
      v: [1850, 1850, 1850, 1850, 1850],
      dia: 18,
    },
    {
      d: "Internet",
      c: "internet",
      v: [119.9, 119.9, 119.9, 119.9, 119.9],
      dia: 28,
    },
    { d: "Plano de saúde", c: "saude", v: [598, 598, 642, 642, 642], dia: 12 },
  ];
  const agora = new Date(Date.now() - 3 * 3_600_000);
  for (const m of mensais)
    m.v.forEach((valor, i) => {
      const dt = new Date(
        Date.UTC(agora.getUTCFullYear(), agora.getUTCMonth() - (5 - i), m.dia),
      );
      const venc = dt.toISOString().slice(0, 10);
      pagas.push({
        id: `h-${m.c}-${i}`,
        descricao: m.d,
        categoria: m.c,
        valor,
        vencimento: venc,
        recorrente: true,
        codigo: null,
        status: "paga",
        paga_em: dt.toISOString(),
        comprovante_em: venc,
      });
    });
  return [...pagas, ...base];
};

export const atividadeDemo = () => {
  const t = (min: number) => new Date(Date.now() - min * 60_000).toISOString();
  return [
    {
      id: "m1",
      texto: "conta de água 98,50 vence dia 22",
      direcao: "entrada",
      criado_em: t(95),
      nome: "Leo",
    },
    {
      id: "m2",
      texto: "Anotei: Conta de água · R$ 98,50\nvence ter 22/12",
      direcao: "saida",
      criado_em: t(95),
    },
    {
      id: "m3",
      texto: "liga o ar às 22h",
      direcao: "entrada",
      criado_em: t(40),
      nome: "Ana",
    },
    {
      id: "m4",
      texto: "Combinado! Às 22:00 eu peço para a Alexa: liga o ar",
      direcao: "saida",
      criado_em: t(40),
    },
  ];
};

/** Dois aluguéis e um extra: recebidos nos meses passados, previstos no atual. */
export const entradasDemo = () => {
  const agora = new Date(Date.now() - 3 * 3_600_000);
  const lista: {
    id: string;
    descricao: string;
    categoria: string;
    valor: number;
    previsto_em: string;
    status: string;
    recorrente: boolean;
    recebida_em: string | null;
  }[] = [];
  const alugueis = [
    { d: "Aluguel da casa da Vila", v: 2400, dia: 5 },
    { d: "Aluguel da sala comercial", v: 1850, dia: 10 },
  ];
  for (let i = 5; i >= 0; i--)
    for (const a of alugueis) {
      const dt = new Date(
        Date.UTC(agora.getUTCFullYear(), agora.getUTCMonth() - i, a.dia),
      )
        .toISOString()
        .slice(0, 10);
      const recebida = i > 0 || a.dia < agora.getUTCDate() - 6;
      lista.push({
        id: `ent-${a.dia}-${i}`,
        descricao: a.d,
        categoria: "aluguel",
        valor: a.v,
        previsto_em: dt,
        status: recebida ? "recebida" : "prevista",
        recorrente: true,
        recebida_em: recebida ? `${dt}T12:00:00Z` : null,
      });
    }
  lista.push({
    id: "ent-extra",
    descricao: "Projeto de freela",
    categoria: "extra",
    valor: 900,
    previsto_em: diaISO(6),
    status: "prevista",
    recorrente: false,
    recebida_em: null,
  });
  return lista;
};

export const orcamentosDemo = [
  { categoria: "luz", limite: 250 },
  { categoria: "agua", limite: 100 },
  { categoria: "saude", limite: 650 },
  { categoria: "cartao", limite: 1200 },
];

export const analisesDemo = () => [
  {
    id: "an1",
    pergunta: "Como fecha este mês?",
    status: "feita",
    criado_em: new Date(Date.now() - 30 * 60_000).toISOString(),
    resposta:
      "**Fecha no azul, com uns R$ 900 de sobra**, contando o freela.\n- Os dois aluguéis já entraram: R$ 4.250. Falta o freela de R$ 900, previsto para o dia 25.\n- Saem R$ 4.254,57 no mês: R$ 1.954,77 já pagos e R$ 2.299,80 por pagar.\n- Sem o freela, o mês fecha R$ 4,57 no vermelho.\n\n**Próximo passo:** a escola venceu ontem, pague hoje para evitar multa. E o cartão passou R$ 112,77 do limite que vocês planejaram.",
  },
];

/** Mesmo cálculo de fluxo_mensal no banco: 5 meses atrás, o atual e 3 à frente, projetando o que é mensal. */
export const fluxoDemo = () => {
  const agora = new Date(Date.now() - 3 * 3_600_000);
  const meses = Array.from({ length: 9 }, (_, i) =>
    new Date(Date.UTC(agora.getUTCFullYear(), agora.getUTCMonth() - 5 + i, 1))
      .toISOString()
      .slice(0, 7),
  );
  const atual = meses[5];
  type Mov = {
    tipo: "e" | "s";
    chave: string;
    valor: number;
    mes: string;
    feito: boolean;
    mensal: boolean;
  };
  const mov: Mov[] = [
    ...entradasDemo().map((e) => ({
      tipo: "e" as const,
      chave: e.descricao,
      valor: e.valor,
      mes: e.previsto_em.slice(0, 7),
      feito: e.status === "recebida",
      mensal: e.recorrente,
    })),
    ...historicoDemo().map((c) => ({
      tipo: "s" as const,
      chave: c.descricao,
      valor: c.valor ?? 0,
      mes: c.vencimento.slice(0, 7),
      feito: c.status === "paga",
      mensal: c.recorrente,
    })),
  ];
  const ultimos = new Map<string, Mov>();
  for (const m of mov)
    if (m.mensal && (ultimos.get(m.tipo + m.chave)?.mes ?? "") <= m.mes)
      ultimos.set(m.tipo + m.chave, m);
  const proj = [...ultimos.values()].flatMap((u) =>
    meses
      .filter((m) => m > u.mes && m >= atual)
      .map((mes) => ({ ...u, mes, feito: false, proj: true })),
  );
  const tudo = [...mov.map((m) => ({ ...m, proj: false })), ...proj];
  return meses.map((mes) => {
    const d = tudo.filter((t) => t.mes === mes);
    const soma = (f: (t: (typeof d)[number]) => boolean) =>
      d.filter(f).reduce((s, t) => s + t.valor, 0);
    return {
      mes,
      entradas: soma((t) => t.tipo === "e"),
      saidas: soma((t) => t.tipo === "s"),
      recebido: soma((t) => t.tipo === "e" && t.feito),
      pago: soma((t) => t.tipo === "s" && t.feito),
      projetado: d
        .filter((t) => t.proj)
        .reduce((s, t) => s + (t.tipo === "e" ? t.valor : -t.valor), 0),
    };
  });
};

/** Segurança: alarme da noite ligado desde as 20h de ontem, com um disparo. */
export const segurancaDemo = () => {
  const ontem20h = new Date(
    Date.now() - ((new Date().getUTCHours() + 24 - 23) % 24) * 3_600_000,
  );
  return {
    casa_vazia: false,
    casa_vazia_desde: null,
    alarme_noite: true,
    alarme_noite_desde: ontem20h.toISOString(),
    alarme_disparo_em: new Date(Date.now() - 5 * 3_600_000).toISOString(),
    alarme_disparo_local: "entrada",
  };
};

export const alertasDemo = () => {
  const h = (n: number) => new Date(Date.now() - n * 3_600_000).toISOString();
  return [
    {
      id: "al1",
      origem: "binary_sensor.movimento_entrada",
      texto: "🚨 <b>ALARME: movimento na entrada</b> · 02:14",
      criado_em: h(5),
    },
    {
      id: "al2",
      origem: "input_boolean.alarme_noite",
      texto: "🚨 Alarme da noite ligado: entrada e fundo vigiando. · 20:31",
      criado_em: h(10),
    },
    {
      id: "al3",
      origem: "binary_sensor.movimento_fundo",
      texto: "👀 Movimento: Movimento fundo · 15:02",
      criado_em: h(30),
    },
    {
      id: "al4",
      origem: "input_boolean.casa_vazia",
      texto: "🔒 Modo casa vazia ligado. Estou de olho nas câmeras. · 14:40",
      criado_em: h(31),
    },
  ];
};

export const visitasDemo = () => {
  const proxQuinta = new Date(
    Date.now() + ((4 - new Date().getUTCDay() + 7) % 7 || 7) * 86_400_000,
  );
  const d = proxQuinta.toISOString().slice(0, 10);
  return [
    {
      id: "vi1",
      nome: "A diarista",
      inicio: `${d}T11:00:00Z`,
      fim: `${d}T15:00:00Z`,
      semanal: true,
    },
  ];
};

export const saudeDemo = () => {
  const agora = Date.now();
  return {
    ultimo_batimento: new Date(agora - 40_000).toISOString(),
    ha_ok_em: new Date(agora - 40_000).toISOString(),
    fora_desde: null,
    agora: new Date(agora).toISOString(),
  };
};
