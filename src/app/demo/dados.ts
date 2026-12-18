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
