// Ícone e cor de cada categoria (lista de lançamentos no estilo do protótipo)
import React from 'react'
const P = {
  casa: <><path d="M3 11 12 4l9 7" /><path d="M5 10v10h14V10" /><path d="M10 20v-6h4v6" /></>,
  talher: <><path d="M7 3v8a2 2 0 0 0 2 2v8M11 3v8M9 3v4" /><path d="M17 21V3c-2 1.5-3 4-3 7v3h3" /></>,
  carro: <><path d="M5 16V11l2-5h10l2 5v5" /><path d="M3 16h18v3H3z" /><circle cx="7.5" cy="13" r=".8" /><circle cx="16.5" cy="13" r=".8" /></>,
  cruz: <path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z" />,
  sacola: <><path d="M5 8h14l-1 13H6z" /><path d="M9 8V6a3 3 0 0 1 6 0v2" /></>,
  ticket: <><path d="M3 8a2 2 0 0 0 0 4v0a2 2 0 0 0 0 4v2h18v-2a2 2 0 0 1 0-4 2 2 0 0 1 0-4V6H3z" /><path d="M14 6v12" strokeDasharray="2 2" /></>,
  repete: <><path d="M17 2l4 4-4 4" /><path d="M3 11V9a3 3 0 0 1 3-3h15" /><path d="M7 22l-4-4 4-4" /><path d="M21 13v2a3 3 0 0 1-3 3H3" /></>,
  livro: <><path d="M4 5a2 2 0 0 1 2-2h14v16H6a2 2 0 0 0-2 2z" /><path d="M4 21V5" /></>,
  aviao: <path d="M10 14 3 11l1-2 8 1 4-6 2 1-2 7 5 2-1 2-6-1-3 6-2-1 1-6z" />,
  presente: <><rect x="3" y="8" width="18" height="5" /><path d="M5 13v8h14v-8M12 8v13M12 8c-2-4-6-4-6-1s6 1 6 1 6 2 6-1-4-3-6 1" /></>,
  coracao: <path d="M12 20s-8-5-8-11a4 4 0 0 1 8-1 4 4 0 0 1 8 1c0 6-8 11-8 11z" />,
  aneis: <><circle cx="9" cy="14" r="5" /><circle cx="15" cy="14" r="5" /><path d="M8 5h2l-1 3zM14 5h2l-1 3z" /></>,
  pasta: <><rect x="3" y="7" width="18" height="13" rx="2" /><path d="M9 7V5h6v2M3 13h18" /></>,
  frasco: <><path d="M10 3h4v3h-4zM9 6h6l1 3v11H8V9z" /><path d="M8 13h8" /></>,
  banco: <><path d="M3 10 12 4l9 6M5 10v8M19 10v8M9 10v8M15 10v8M3 20h18" /></>,
  pontos: <><circle cx="6" cy="12" r="1.3" /><circle cx="12" cy="12" r="1.3" /><circle cx="18" cy="12" r="1.3" /></>,
  cartao: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 10h18M7 15h3" /></>,
  entra: <><path d="M12 4v15M6 13l6 6 6-6" /></>,
  sobe: <><path d="M3 17l6-6 4 4 8-8" /><path d="M15 7h6v6" /></>,
  troca: <><path d="M4 8h14l-3-3M20 16H6l3 3" /></>,
}
const MAPA = {
  Moradia: ['casa', '#b08d57'], 'Alimentação': ['talher', '#d9a441'], Transporte: ['carro', '#6f9fb0'], 'Saúde': ['cruz', '#d97a6c'], Compras: ['sacola', '#c48bb0'],
  Lazer: ['ticket', '#9b8fd9'], Assinaturas: ['repete', '#5fb3a1'], 'Educação': ['livro', '#7fa36b'], Viagem: ['aviao', '#5c9bd6'], 'Presentes e família': ['presente', '#e08aa0'],
  'Doações e igreja': ['coracao', '#d4787f'], Casamento: ['aneis', '#e7c98f'], Trabalho: ['pasta', '#8a8f99'], 'Empresa PYSK': ['frasco', '#e7c98f'], 'Taxas bancárias': ['banco', '#a39b8b'],
  Outros: ['pontos', '#8a8273'], 'Cartão sem detalhamento': ['cartao', '#8a8273'], 'Salário': ['entra', '#6fbf87'], 'Reembolso de pessoas': ['entra', '#6fbf87'], 'Vendas PYSK': ['entra', '#6fbf87'],
  Rendimentos: ['sobe', '#6fbf87'], 'Outras entradas': ['entra', '#6fbf87'], Investimento: ['sobe', '#5fb3a1'], 'Transferência entre contas': ['troca', '#8a8f99'], 'Pagamento de fatura': ['cartao', '#8a8f99'],
}
export const corCategoria = (c) => (MAPA[c] || MAPA.Outros)[1]
export function CatIcone({ cat, size = 18 }) {
  const [n, cor] = MAPA[cat] || MAPA.Outros
  return <span className="cat-ic" style={{ '--cc': cor }} aria-hidden="true"><svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{P[n]}</svg></span>
}
