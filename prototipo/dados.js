// DADOS DEMONSTRATIVOS — fictícios, só para o protótipo.
// Nada aqui vem do banco e nada é gravado no banco. Fechou a aba, voltou ao original.

export const HOJE = '2026-12-26'

export const CATEGORIAS = [
  { id: 'alim', nome: 'Alimentação', ic: 'garfo', cor: '#E0A458', orc: 1800, subs: ['Mercado', 'Restaurante', 'Delivery', 'Padaria'] },
  { id: 'mora', nome: 'Moradia', ic: 'casa', cor: '#8FA7C4', orc: 3200, subs: ['Aluguel', 'Condomínio', 'Energia', 'Internet'] },
  { id: 'trans', nome: 'Transporte', ic: 'carro', cor: '#7FB89A', orc: 900, subs: ['Uber', 'Combustível', 'Estacionamento', 'Pedágio'] },
  { id: 'saude', nome: 'Saúde', ic: 'cruz', cor: '#E07A5F', orc: 700, subs: ['Farmácia', 'Dentista', 'Academia'] },
  { id: 'lazer', nome: 'Lazer', ic: 'estrela', cor: '#B49AD6', orc: 600, subs: ['Cinema', 'Viagem', 'Bares'] },
  { id: 'assin', nome: 'Assinaturas', ic: 'repete', cor: '#6CC1C9', orc: 350, subs: ['Streaming', 'Apps e nuvem', 'Música'] },
  { id: 'compras', nome: 'Compras', ic: 'sacola', cor: '#D98FA6', orc: 800, subs: ['Roupas', 'Eletrônicos', 'Casa'] },
  { id: 'pysk', nome: 'Empresa PYSK', ic: 'frasco', cor: '#C8A165', orc: 1500, subs: ['Insumos', 'Frascos', 'Frete'] },
  { id: 'receita', nome: 'Receitas', ic: 'seta-baixo', cor: '#7FB89A', orc: 0, subs: ['Salário', 'Salário PJ', 'Reembolso'] },
]
export const catDe = (id) => CATEGORIAS.find((c) => c.id === id) || CATEGORIAS[0]

export const CONTAS = [
  { id: 'itau-cc', nome: 'Conta corrente', banco: 'Banco A', tipo: 'conta', saldo: 8420.55, serie: [6100, 6900, 5200, 7400, 7900, 8420] },
  { id: 'nu-cc', nome: 'Conta digital', banco: 'Banco B', tipo: 'conta', saldo: 1310.2, serie: [900, 1500, 1200, 800, 1100, 1310] },
  { id: 'caixinha', nome: 'Reserva', banco: 'Banco B', tipo: 'investimento', saldo: 12840.0, serie: [9000, 9800, 10500, 11300, 12100, 12840] },
  { id: 'dinheiro', nome: 'Dinheiro', banco: 'Carteira', tipo: 'conta', saldo: 180, serie: [200, 150, 260, 90, 220, 180] },
]
export const CARTOES = [
  { id: 'itau-ct', nome: 'Cartão Black', banco: 'Banco A', final: '7924', limite: 40000, fecha: 13, vence: 20, aberta: 6555.65, proxima: 3151.56, comp: 'jan/27', venc: '20/01', tom: 'grafite' },
  { id: 'nu-ct', nome: 'Cartão Roxo', banco: 'Banco B', final: '3310', limite: 5600, fecha: 14, vence: 21, aberta: 1288.4, proxima: 640.1, comp: 'jan/27', venc: '21/01', tom: 'ameixa' },
]
export const contaNome = (id) => [...CONTAS, ...CARTOES].find((c) => c.id === id)?.nome || id

const L = (id, data, desc, cat, sub, conta, valor, extra = {}) => ({ id, data, desc, cat, sub, conta, valor, pessoa: 'Você', status: 'ok', ...extra })
export const LANCAMENTOS = [
  L('d1', '2026-12-26', 'Mercado Bom Preço', 'alim', 'Mercado', 'itau-ct', -186.4),
  L('d2', '2026-12-26', 'Uber', 'trans', 'Uber', 'nu-ct', -23.4),
  L('d3', '2026-12-25', 'Restaurante Lume', 'alim', 'Restaurante', 'itau-ct', -212.0, { pessoa: 'Ana', status: 'terceiro' }),
  L('d4', '2026-12-24', 'Streaming Plus', 'assin', 'Streaming', 'itau-ct', -55.9, { recorrente: true }),
  L('d5', '2026-12-23', 'Farmácia Vida', 'saude', 'Farmácia', 'nu-cc', -64.3),
  L('d6', '2026-12-23', 'Pix recebido · cliente', 'receita', 'Reembolso', 'itau-cc', 150.0),
  L('d7', '2026-12-22', 'LOJA CENTRAL SP', 'compras', 'Casa', 'itau-ct', -161.58, { status: 'revisar' }),
  L('d8', '2026-12-21', 'Jaqueta Inverno', 'compras', 'Roupas', 'itau-ct', -199.9, { parcela: '1/3' }),
  L('d9', '2026-12-20', 'Curso Online Pro', 'lazer', 'Viagem', 'itau-ct', -97.14, { parcela: '1/12', status: 'revisar' }),
  L('d10', '2026-12-20', 'Delivery Sushi', 'alim', 'Delivery', 'itau-ct', -59.33),
  L('d11', '2026-12-19', 'Frascos 50 mL (lote)', 'pysk', 'Frascos', 'itau-ct', -420.0),
  L('d12', '2026-12-18', 'Academia Forma', 'saude', 'Academia', 'nu-cc', -129.9, { recorrente: true }),
  L('d13', '2026-12-17', 'Posto Avenida', 'trans', 'Combustível', 'itau-ct', -230.0),
  L('d14', '2026-12-16', 'Bar do Centro', 'lazer', 'Bares', 'nu-ct', -88.0),
  L('d15', '2026-12-15', 'Aluguel', 'mora', 'Aluguel', 'itau-cc', -2400.0, { recorrente: true }),
  L('d16', '2026-12-12', 'Energia', 'mora', 'Energia', 'itau-cc', -187.22, { recorrente: true }),
  L('d17', '2026-12-10', 'Tratamento ortodôntico', 'saude', 'Dentista', 'itau-ct', -310.03, { parcela: '3/12', pessoa: 'Lari', status: 'terceiro' }),
  L('d18', '2026-12-05', 'Salário PJ · retirada do caixa', 'receita', 'Salário PJ', 'itau-cc', 1200.0),
  L('d19', '2026-11-30', 'Salário', 'receita', 'Salário', 'itau-cc', 9800.0),
]

export const HISTORICO = [
  { quando: '2026-12-26 18:42', quem: 'Você', acao: 'Categoria alterada', alvo: 'Mercado Bom Preço', de: 'Outros', para: 'Alimentação · Mercado', via: 'Revisão rápida' },
  { quando: '2026-12-26 18:40', quem: 'Você', acao: 'Pessoa alterada', alvo: 'Restaurante Lume', de: 'Você', para: 'Ana', via: 'Edição' },
  { quando: '2026-12-26 09:12', quem: 'Sistema', acao: 'Fatura importada', alvo: 'Cartão Black · jan/27', de: '', para: '43 lançamentos', via: 'Importação' },
  { quando: '2026-12-25 21:03', quem: 'Você', acao: 'Regra criada', alvo: 'UBER', de: '', para: 'Transporte · Uber', via: 'Revisão rápida' },
  { quando: '2026-12-24 08:00', quem: 'Sistema', acao: 'Assinatura prevista', alvo: 'Streaming Plus', de: '', para: 'R$ 55,90 em jan/27', via: 'Fixos' },
  { quando: '2026-12-23 14:20', quem: 'Você', acao: 'Movido para a lixeira', alvo: 'Teste', de: '', para: 'Lixeira', via: 'Edição' },
  { quando: '2026-12-22 19:55', quem: 'Você', acao: 'Recebimento registrado', alvo: 'Ana', de: '', para: 'R$ 150,00', via: 'Terceiros' },
]

export const MESES6 = ['jul', 'ago', 'set', 'out', 'nov', 'dez']
export const FLUXO = { entradas: [10400, 10900, 11000, 10600, 11800, 11150], saidas: [8200, 9100, 8700, 9900, 8800, 7420] }
export const PATRIMONIO = [18900, 20200, 21900, 22600, 24800, 26250]

export const PROXIMOS = [
  { data: '2026-12-29', t: 'Academia Forma', v: -129.9, tipo: 'fixo' },
  { data: '2026-12-31', t: 'Salário previsto', v: 9800, tipo: 'entrada' },
  { data: '2027-01-05', t: 'Internet', v: -119.9, tipo: 'fixo' },
  { data: '2027-01-15', t: 'Aluguel', v: -2400, tipo: 'fixo' },
  { data: '2027-01-20', t: 'Fatura Cartão Black', v: -6555.65, tipo: 'fatura' },
  { data: '2027-01-21', t: 'Fatura Cartão Roxo', v: -1288.4, tipo: 'fatura' },
]

export const NEGOCIO = {
  kpis: { faturado: 2640, lucro: 2006, margem: 0.76, ticket: 114.8, pedidos: 23 },
  vendas14: [0, 218, 109, 0, 129, 0, 470, 0, 0, 0, 0, 0, 0, 560],
  vendas: [
    { id: 'PED-0123', cliente: 'Cliente A', perfume: 'Noir Âmbar 50 mL', valor: 129, status: 'Pago', data: '2026-12-18' },
    { id: 'PED-0122', cliente: 'Cliente B', perfume: 'Bergamota Fresh 50 mL', valor: 109, status: 'Pago', data: '2026-12-18' },
    { id: 'PED-0121', cliente: 'Cliente C', perfume: 'Oud Royal 50 mL', valor: 129, status: 'Pendente', data: '2026-12-17' },
    { id: 'PED-0120', cliente: 'Cliente D', perfume: 'Flor de Laranjeira 50 mL', valor: 109, status: 'Pago', data: '2026-12-14' },
  ],
  estoque: [
    { nome: 'Noir Âmbar', prontos: 3, mac: 0, dias: 0 },
    { nome: 'Bergamota Fresh', prontos: 2, mac: 10, dias: 6 },
    { nome: 'Oud Royal', prontos: 1, mac: 10, dias: 12 },
    { nome: 'Flor de Laranjeira', prontos: 0, mac: 8, dias: 18 },
  ],
}
