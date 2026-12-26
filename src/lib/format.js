export const brl = (v) => (Number(v) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
export const pct = (v, d = 1) => ((Number(v) || 0) * 100).toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d }) + '%'
export const num = (v, d = 2) => (Number(v) || 0).toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d })
export const int = (v) => Math.round(Number(v) || 0).toLocaleString('pt-BR')
export const mx = (v) => num(v, 2) + 'x'
export const dt = (iso) => (iso ? iso.split('-').reverse().join('/') : '—')
