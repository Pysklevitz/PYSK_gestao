// Lançamento em uma linha: "mercado 85,90 nubank" → { descricao, valor, conta, ... }
// Só interpreta o texto; quem grava é a tela de Novo lançamento, depois que a pessoa confere.

const sem = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

// "85", "85,9", "85,90", "1.234,56", "1234.56", "R$85" → número (ou null)
export function lerValor(tok) {
  let t = sem(tok).replace(/^r\$/, '')
  if (!/^\d{1,3}(\.\d{3})+(,\d{1,2})?$|^\d+([.,]\d{1,2})?$/.test(t)) return null
  if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.')
  else if (/\.\d{3}$/.test(t)) t = t.replace(/\./g, '')
  const v = Number(t)
  return v > 0 ? Math.round(v * 100) / 100 : null
}

const ISO = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

export function lerLinhaRapida(texto, hoje = new Date()) {
  const toks = String(texto || '').trim().split(/\s+/).filter(Boolean)
  if (!toks.length) return null
  let valor = null, parcelas = 1, banco = null, meio = null, data = null, tipo = 'Despesa'
  const resto = []
  for (const tok of toks) {
    const s = sem(tok)
    const v = valor === null ? lerValor(tok) : null
    if (v !== null) { valor = v; continue }
    const px = s.match(/^(\d{1,2})x$/); if (px && Number(px[1]) >= 1) { parcelas = Number(px[1]); continue }
    if (['nubank', 'nu', 'roxinho'].includes(s)) { banco = 'Nubank'; continue }
    if (['itau', 'itaú'].includes(s)) { banco = 'Itaú'; continue }
    if (['cartao', 'credito'].includes(s)) { meio = 'cartão'; continue }
    if (['pix', 'debito', 'conta'].includes(s)) { meio = 'conta'; continue }
    if (s === 'dinheiro' || s === 'especie') { banco = 'Dinheiro'; continue }
    if (s === 'pj') { banco = 'Conta PJ'; continue }
    if (s === 'hoje') { data = ISO(hoje); continue }
    if (s === 'ontem') { const d = new Date(hoje); d.setDate(d.getDate() - 1); data = ISO(d); continue }
    const dm = s.match(/^(\d{1,2})\/(\d{1,2})$/)
    if (dm && Number(dm[1]) <= 31 && Number(dm[2]) <= 12) {
      let a = hoje.getFullYear(); const m = Number(dm[2]), d = Number(dm[1])
      if (m > hoje.getMonth() + 1 + 1) a -= 1   // "28/12" digitado em janeiro = dezembro passado
      data = `${a}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`; continue
    }
    if (['recebi', 'receita', 'entrada'].includes(s)) { tipo = 'Receita'; continue }
    resto.push(tok)
  }
  if (valor === null) return null
  let conta = null
  if (banco === 'Dinheiro' || banco === 'Conta PJ') conta = banco
  else if (banco) conta = `${banco} – ${meio === 'conta' || tipo === 'Receita' ? 'conta' : 'cartão'}`
  else if (meio === 'conta') conta = 'Itaú – conta'
  const desc = resto.join(' ')
  return {
    descricao: desc ? desc.charAt(0).toUpperCase() + desc.slice(1) : '',
    valor, conta, data, tipo,
    parcelas: conta && /cartão/.test(conta) && tipo === 'Despesa' ? parcelas : 1,
  }
}
