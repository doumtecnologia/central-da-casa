// Dados fictícios da demonstração pública (/demo). Nada aqui toca o Supabase.
const em = (horas: number) => new Date(Date.now() + horas * 3_600_000).toISOString();

export const membrosDemo = [
  { id: "m1", nome: "Ana" },
  { id: "m2", nome: "Leo" },
];

export const lembretesDemo = () => [
  { id: "r1", texto: "Pagar a conta de luz", quando: em(3), recorrencia: "mensal", destinatarios: ["m1", "m2"] },
  { id: "r2", texto: "Reunião de pais na escola", quando: em(26), recorrencia: null, destinatarios: ["m1", "m2"] },
  { id: "r3", texto: "Vacina do bebê", quando: em(50), recorrencia: null, destinatarios: ["m1"] },
  { id: "r4", texto: "Trocar o filtro do ar", quando: em(98), recorrencia: "mensal", destinatarios: ["m2"] },
  { id: "r5", texto: "Levar o lixo reciclável", quando: em(122), recorrencia: "semanal", destinatarios: ["m2"] },
];

export const recentesDemo = () => [
  { id: "e1", texto: "Mensalidade da escola chegou no DDA", quando: em(-20), status: "enviado" },
  { id: "e2", texto: "Comprar fraldas", quando: em(-44), status: "enviado" },
];

export const itensDemo: Record<string, { id: string; texto: string; quantidade: string | null; feito: boolean }[]> = {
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
].map((l) => ({ ...l, abertos: itensDemo[l.id].filter((i) => !i.feito).length }));

const diaISO = (dias: number) => {
  const d = new Date(Date.now() + dias * 86_400_000 - 3 * 3_600_000);
  return d.toISOString().slice(0, 10);
};

export const contasDemo = () => [
  { id: "c1", descricao: "Mensalidade da escola", categoria: "escola", valor: 1850, vencimento: diaISO(-1), recorrente: true, codigo: "34191.79001 01043.510047 91020.150008 1 99990000185000", status: "aberta", paga_em: null },
  { id: "c2", descricao: "Conta de luz", categoria: "luz", valor: 231.4, vencimento: diaISO(0), recorrente: true, codigo: null, status: "aberta", paga_em: null },
  { id: "c3", descricao: "Conta de água", categoria: "agua", valor: 98.5, vencimento: diaISO(3), recorrente: true, codigo: null, status: "aberta", paga_em: null },
  { id: "c4", descricao: "Internet", categoria: "internet", valor: 119.9, vencimento: diaISO(9), recorrente: true, codigo: null, status: "aberta", paga_em: null },
  { id: "c7", descricao: "Plano de saúde", categoria: "saude", valor: 642, vencimento: diaISO(24), recorrente: true, codigo: null, status: "aberta", paga_em: null, prevista: true },
  { id: "c5", descricao: "Plano de saúde", categoria: "saude", valor: 642, vencimento: diaISO(-7), recorrente: true, codigo: null, status: "paga", paga_em: new Date(Date.now() - 6 * 86_400_000).toISOString(), comprovante_em: diaISO(-6) },
  { id: "c6", descricao: "Fatura do cartão", categoria: "cartao", valor: 1312.77, vencimento: diaISO(-4), recorrente: false, codigo: null, status: "paga", paga_em: new Date(Date.now() - 4 * 86_400_000).toISOString() },
];

export const aparelhosDemo = [
  { id: "a1", nome_alexa: "ar" },
  { id: "a2", nome_alexa: "tv" },
];

export const comandosDemo = () => [
  { id: "k1", comando: "desliga o ar", status: "enviado", criado_em: new Date(Date.now() - 40 * 60_000).toISOString() },
  { id: "k2", comando: "liga o ar", status: "enviado", criado_em: new Date(Date.now() - 140 * 60_000).toISOString() },
];

/** Histórico fictício: contas pagas nos últimos meses, para os gráficos da demonstração. */
export const historicoDemo = () => {
  const base = contasDemo();
  const pagas: typeof base = [];
  const mensais = [
    { d: "Conta de luz", c: "luz", v: [212.3, 198.7, 240.1, 263.4, 227.9], dia: 19 },
    { d: "Conta de água", c: "agua", v: [91.2, 88.4, 102.7, 95.3, 99.1], dia: 22 },
    { d: "Mensalidade da escola", c: "escola", v: [1850, 1850, 1850, 1850, 1850], dia: 18 },
    { d: "Internet", c: "internet", v: [119.9, 119.9, 119.9, 119.9, 119.9], dia: 28 },
    { d: "Plano de saúde", c: "saude", v: [598, 598, 642, 642, 642], dia: 12 },
  ];
  const agora = new Date(Date.now() - 3 * 3_600_000);
  for (const m of mensais)
    m.v.forEach((valor, i) => {
      const dt = new Date(Date.UTC(agora.getUTCFullYear(), agora.getUTCMonth() - (5 - i), m.dia));
      const venc = dt.toISOString().slice(0, 10);
      pagas.push({ id: `h-${m.c}-${i}`, descricao: m.d, categoria: m.c, valor, vencimento: venc, recorrente: true, codigo: null, status: "paga", paga_em: dt.toISOString(), comprovante_em: venc });
    });
  return [...pagas, ...base];
};

export const atividadeDemo = () => {
  const t = (min: number) => new Date(Date.now() - min * 60_000).toISOString();
  return [
    { id: "m1", texto: "conta de água 98,50 vence dia 22", direcao: "entrada", criado_em: t(95), nome: "Leo" },
    { id: "m2", texto: "Anotei: Conta de água · R$ 98,50\nvence ter 22/12", direcao: "saida", criado_em: t(95) },
    { id: "m3", texto: "liga o ar às 22h", direcao: "entrada", criado_em: t(40), nome: "Ana" },
    { id: "m4", texto: "Combinado! Às 22:00 eu peço para a Alexa: liga o ar", direcao: "saida", criado_em: t(40) },
  ];
};
