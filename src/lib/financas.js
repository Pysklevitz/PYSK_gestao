// Finanças pessoais — cálculos (mesma ideia do calc.js da PYSK: tudo derivado dos lançamentos)
import { REGRAS } from './finRegras.js'

const n = (x) => Number(x) || 0
export const EU = 'Guilherme'
export const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
export const nomeMes = (comp) => (comp ? `${MESES[+comp.slice(5, 7) - 1]}/${comp.slice(2, 4)}` : '')
export const nomeMesLongo = (comp) => {
  const L = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
  return comp ? `${L[+comp.slice(5, 7) - 1]} de ${comp.slice(0, 4)}` : ''
}
export const somaMes = (comp, k) => { let y = +comp.slice(0, 4), m = +comp.slice(5, 7) + k; while (m > 12) { m -= 12; y++ } while (m < 1) { m += 12; y-- } return `${y}-${String(m).padStart(2, '0')}` }
export const ehCartao = (l) => /cartão/i.test(l.conta || '')
// valor com sinal para "gasto": despesa soma, estorno abate
export const gasto = (l) => (l.tipo === 'Despesa' ? n(l.valor) : l.tipo === 'Estorno' ? -n(l.valor) : 0)

export const CATEGORIAS = {
  'Moradia': ['Financiamento', 'Condomínio', 'Energia', 'Gás', 'Internet e telefone', 'Manutenção e reformas', 'Móveis e casa', 'Compra do imóvel', 'Compra do imóvel (ITBI)'],
  'Alimentação': ['Mercado', 'Feira e hortifruti', 'Restaurante', 'Delivery', 'Lanches e café', 'Outros'],
  'Transporte': ['Combustível', 'Estacionamento', 'Pedágio', 'App (Uber/99)', 'Transporte público', 'Seguro auto', 'IPVA e licenciamento', 'Multas', 'Manutenção', 'Aluguel de carro', 'Outros'],
  'Saúde': ['Farmácia', 'Academia', 'Dentista e médico', 'Estética e beleza', 'Convênio', 'Outros'],
  'Compras': ['Roupas e calçados', 'Eletrônicos', 'Marketplace', 'Beleza e cosméticos', 'Casa e utilidades', 'Outros'],
  'Lazer': ['Shows e eventos', 'Bares e baladas', 'Cinema', 'Passeios', 'Loteria', 'Outros'],
  'Assinaturas': ['Streaming', 'Apps e nuvem'],
  'Educação': ['Cursos', 'Material'],
  'Viagem': ['Hospedagem', 'Passagens', 'Documentos', 'Outros'],
  'Presentes e família': ['Presentes', 'Casal (Lari)', 'Família'],
  'Doações e igreja': ['Igreja', 'Doações'],
  'Casamento': ['Festa', 'Alianças e joias', 'Outros'],
  'Trabalho': ['Despesas de trabalho'],
  'Empresa PYSK': ['Insumos', 'Material', 'Contador'],
  'Taxas bancárias': ['Tarifa', 'IOF', 'Seguro do cartão', 'Anuidade', 'Juros e encargos'],
  'Outros': ['A classificar', 'Pix para terceiros', 'Saque', 'Estorno', 'Outros'],
  'Cartão sem detalhamento': ['Fatura antiga'],
  // receitas
  'Salário': ['PJ', 'CLT', 'Extra (13º, bônus)'],
  'Reembolso de pessoas': ['Pix recebido', 'Dinheiro'],
  'Vendas PYSK': ['Pix de cliente'],
  'Rendimentos': ['Aplicação automática', 'Investimentos'],
  'Outras entradas': ['A classificar', 'Família', 'Cashback', 'Restituição IR'],
  // neutros
  'Investimento': ['Reserva de emergência', 'Viagem', 'Outros'],
  'Transferência entre contas': ['Nubank / outra conta', 'Conta PJ', 'Pix no crédito / pagamento'],
  'Pagamento de fatura': ['Cartão Itaú', 'Cartão Nubank'],
}
export const TIPOS = ['Despesa', 'Receita', 'Estorno', 'Investimento', 'Resgate', 'Transferência', 'Pagamento de fatura', 'Recebimento de terceiro']
export const CONTAS = ['Itaú – conta', 'Itaú – cartão', 'Nubank – conta', 'Nubank – cartão', 'Conta PJ', 'Dinheiro']

export function classificar(desc, regrasUsuario = []) {
  const u = ' ' + String(desc || '').toUpperCase() + ' '
  for (const r of regrasUsuario) if (r.palavra && u.includes(String(r.palavra).toUpperCase())) return { categoria: r.categoria, subcategoria: r.subcategoria, pessoa: r.pessoa || null, regra: true }
  for (const [k, c, s] of REGRAS) if (u.includes(k)) return { categoria: c, subcategoria: s }
  return { categoria: null, subcategoria: null }
}
export const normDesc = (s) => String(s || '').replace(/\s+BRA$/, '').replace(/\s+/g, ' ').trim().toUpperCase()
export const chaveDe = (l) => `${l.conta}|${l.data}|${n(l.valor).toFixed(2)}|${normDesc(l.descricao)}`

// ---------- modelo ----------
export const CARTOES_PADRAO = [
  { id: 'CT-01', nome: 'Itaú', conta: 'Itaú – cartão', dia_fechamento: 13, dia_vencimento: 20, compra_no_fechamento: 'proxima', limite: 43940, cor: 'grafite', ativo: true, ordem: 1 },
  { id: 'CT-02', nome: 'Nubank', conta: 'Nubank – cartão', dia_fechamento: 14, dia_vencimento: 21, compra_no_fechamento: 'proxima', limite: 5600, cor: 'roxo', ativo: true, ordem: 2 },
]
export const CONFIG_PADRAO = { terceiros_corte: '2027-01', salario_previsto: '11100' }
export function finModelo(db) {
  const todos = (db.fin_lancamentos || []).map((l) => ({ ...l, valor: n(l.valor), data: String(l.data).slice(0, 10) }))
  const L = todos.filter((l) => !l.excluido_em)
  const lixeira = todos.filter((l) => l.excluido_em)
  const comps = [...new Set(L.map((l) => l.competencia))].sort()
  const anos = [...new Set(comps.map((c) => c.slice(0, 4)))].sort()
  const metas = (db.fin_metas || []).map((m) => ({ ...m, valor: n(m.valor) })).sort((a, b) => n(a.prioridade) - n(b.prioridade))
  const patrimonio = (db.fin_patrimonio || []).map((p) => ({ ...p, valor: n(p.valor), data: String(p.data).slice(0, 10) }))
  const pessoasLista = [...new Set(L.map((l) => l.pessoa).filter(Boolean))].sort((a, b) => (a === EU ? -1 : b === EU ? 1 : a.localeCompare(b)))
  const cartoes = ((db.fin_cartoes && db.fin_cartoes.length) ? db.fin_cartoes : CARTOES_PADRAO).map((c) => ({ ...c, dia_fechamento: n(c.dia_fechamento), dia_vencimento: n(c.dia_vencimento), limite: n(c.limite) })).sort((a, b) => n(a.ordem) - n(b.ordem))
  const config = { ...CONFIG_PADRAO }; for (const c of db.fin_config || []) config[c.chave] = c.valor
  const faturasReg = {}; for (const f of db.fin_faturas || []) faturasReg[f.id] = { ...f, valor_pago: n(f.valor_pago) }
  return { L, lixeira, comps, anos, metas, patrimonio, regras: db.fin_regras || [], pessoasLista, ultimaComp: comps[comps.length - 1],
    cartoes, config, faturasReg, tem2: !!(db.fin_cartoes && db.fin_cartoes.length),
    recorrentes: (db.fin_recorrentes || []).map((r) => ({ ...r, valor: n(r.valor), historico: Array.isArray(r.historico) ? r.historico : (() => { try { return JSON.parse(r.historico || '[]') } catch (e) { return [] } })() })),
    contas: (db.fin_contas || []).map((c) => ({ ...c, saldo_inicial: c.saldo_inicial == null || c.saldo_inicial === '' ? null : n(c.saldo_inicial) })).sort((a, b) => n(a.ordem) - n(b.ordem)),
    tem3: Array.isArray(db.fin_contas) }
}

// natureza do lançamento: pessoal (é seu), terceiro (gasto de outra pessoa no seu cartão) ou neutro (não é receita nem despesa)
export const NEUTROS = ['Transferência', 'Pagamento de fatura', 'Investimento', 'Resgate', 'Recebimento de terceiro']
export const ehRecebimentoTerceiro = (l) => l.tipo === 'Recebimento de terceiro' || (l.tipo === 'Receita' && l.categoria === 'Reembolso de pessoas')
export function natureza(l) {
  if (ehRecebimentoTerceiro(l) || NEUTROS.includes(l.tipo)) return 'neutro'
  if ((l.tipo === 'Despesa' || l.tipo === 'Estorno') && l.pessoa && l.pessoa !== EU) return 'terceiro'
  return 'pessoal'
}
export function resumo(ls) {
  const r = { receita: 0, salario: 0, despesa: 0, cartao: 0, terceiros: 0, investido: 0, reembolso: 0, porCat: {}, porPessoa: {}, n: ls.length }
  for (const l of ls) {
    if (ehRecebimentoTerceiro(l)) { r.reembolso += l.valor; continue }      // devolução de terceiro: não é receita
    if (l.tipo === 'Receita') { r.receita += l.valor; if (l.categoria === 'Salário') r.salario += l.valor }
    if (l.tipo === 'Investimento') r.investido += l.valor
    const g = gasto(l)
    if (!g) continue
    if (ehCartao(l)) { r.cartao += g; r.porPessoa[l.pessoa || EU] = (r.porPessoa[l.pessoa || EU] || 0) + g }
    if (natureza(l) === 'terceiro') { r.terceiros += g; continue }       // gasto de terceiro: não é despesa sua
    r.despesa += g
    r.porCat[l.categoria || 'Outros'] = (r.porCat[l.categoria || 'Outros'] || 0) + g
  }
  r.saldo = r.receita - r.despesa
  r.taxa = r.receita > 0 ? (r.receita - r.despesa) / r.receita : 0
  return r
}
export const doPeriodo = (L, per) => (per === 'tudo' ? L : L.filter((l) => l.competencia.startsWith(per)))
export function serieMensal(L, comps) {
  return comps.map((c) => ({ comp: c, ...resumo(L.filter((l) => l.competencia === c)) }))
}
export function faturas(L) {
  const m = {}
  for (const l of L) if (ehCartao(l)) { const k = l.competencia; m[k] = m[k] || { comp: k, total: 0, porConta: {} }; const g = gasto(l); m[k].total += g; m[k].porConta[l.conta] = (m[k].porConta[l.conta] || 0) + g }
  return Object.values(m).sort((a, b) => a.comp.localeCompare(b.comp))
}
// parcelas que ainda vão cair (projeção a partir da última fatura de cada cartão)
export function parcelasFuturas(L) {
  const ult = {}
  for (const l of L) if (ehCartao(l) && l.origem !== 'manual' && !l.grupo) ult[l.conta] = !ult[l.conta] || l.competencia > ult[l.conta] ? l.competencia : ult[l.conta]
  const out = {}
  for (const l of L) {
    if (!ehCartao(l) || l.grupo || l.competencia !== ult[l.conta] || !l.parcela || l.tipo !== 'Despesa') continue
    const [k, t] = String(l.parcela).split('/').map(Number)
    for (let i = 1; i <= t - k; i++) { const c = somaMes(l.competencia, i); out[c] = out[c] || { comp: c, total: 0, itens: [] }; out[c].total += l.valor; out[c].itens.push({ ...l, parcelaFutura: `${k + i}/${t}` }) }
  }
  return Object.values(out).sort((a, b) => a.comp.localeCompare(b.comp))
}
// Parcelas da MESMA compra vindas de faturas diferentes (importadas mês a mês, sem "grupo"):
// mesmo cartão, mesma data de compra, mesma descrição e mesmo total de parcelas. Devolve só as PRÓXIMAS (número maior).
const baseDesc = (d) => String(d || '').toUpperCase().replace(/\s+-\s+(PARCELA.*|\d+\/\d+)$/, '').replace(/\s+\d{2}\/\d{2}$/, '').replace(/\s+/g, ' ').trim()
export function proximasParcelas(L, l) {
  if (l.grupo || !l.parcela || !ehCartao(l)) return []
  const [k, t] = String(l.parcela).split('/').map(Number)
  if (!(k >= 1 && t > k)) return []
  const b = baseDesc(l.descricao)
  return L.filter((y) => y.id !== l.id && !y.grupo && y.conta === l.conta && y.data === l.data && y.parcela && baseDesc(y.descricao) === b && (() => { const [k2, t2] = String(y.parcela).split('/').map(Number); return t2 === t && k2 > k })())
    .sort((a, c) => a.competencia.localeCompare(c.competencia))
}
// quem deve: gasto no cartão por pessoa × Pix recebidos dela (o que ela pagou abate primeiro os meses mais antigos)
export const DIVIDAS_DESDE = '2026-01'   // controle de quem deve começa nesta fatura (antes disso, considerado acertado)
export function pessoasDevedoras(L, desde = DIVIDAS_DESDE) {
  const P = {}
  for (const l of L) {
    const p = l.pessoa; if (!p || p === EU || (desde && l.competencia < desde)) continue
    P[p] = P[p] || { pessoa: p, gasto: 0, pago: 0, meses: {} }
    if (ehCartao(l) && gasto(l)) { P[p].gasto += gasto(l); P[p].meses[l.competencia] = P[p].meses[l.competencia] || { comp: l.competencia, gasto: 0, itens: [] }; P[p].meses[l.competencia].gasto += gasto(l); P[p].meses[l.competencia].itens.push(l) }
    if (ehRecebimentoTerceiro(l)) P[p].pago += l.valor
  }
  return Object.values(P).map((x) => {
    let resto = x.pago
    const meses = Object.values(x.meses).sort((a, b) => a.comp.localeCompare(b.comp)).map((m) => {
      const pagoMes = Math.min(resto, m.gasto); resto -= pagoMes
      return { ...m, pago: pagoMes, aberto: m.gasto - pagoMes, status: m.gasto - pagoMes < 0.01 ? 'Pago' : pagoMes > 0.01 ? 'Parcial' : 'Em aberto' }
    })
    return { ...x, meses, saldo: x.gasto - x.pago, credito: Math.max(0, x.pago - x.gasto) }
  }).filter((x) => x.gasto > 0 || x.pago > 0).sort((a, b) => b.saldo - a.saldo)
}
// metas: progresso
// Teto do cartão: vale só para a SUA parte da fatura (sem as compras de outras pessoas).
// O valor pode mudar a partir de um mês: histórico em fin_config "teto_cartao_hist" = [{ desde: 'AAAA-MM', valor }].
// Meses antes da primeira mudança usam o valor da meta "Teto do cartão".
export function historicoTeto(F) { try { return (JSON.parse(F.config.teto_cartao_hist || '[]') || []).filter((h) => h && h.desde && Number(h.valor) > 0).sort((a, b) => a.desde.localeCompare(b.desde)) } catch (e) { return [] } }
// Salário previsto com histórico: [{desde:'AAAA-MM', valor}] — o valor novo vale a partir do mês escolhido
export function historicoSalario(F) { try { return (JSON.parse(F.config.salario_hist || '[]') || []).filter((h) => h && h.desde && Number(h.valor) > 0).sort((a, b) => a.desde.localeCompare(b.desde)) } catch (e) { return [] } }
export function salarioPrevisto(F, comp) { const h = historicoSalario(F).filter((x) => x.desde <= comp).pop(); return h ? Number(h.valor) : n(F.config.salario_previsto) }
export function tetoCartao(F, comp) {
  const base = F.metas.find((m) => m.tipo === 'teto_cartao' && m.ativa !== false)
  const h = historicoTeto(F).filter((x) => x.desde <= comp).pop()
  return h ? Number(h.valor) : base ? Number(base.valor) : null
}
export function seuNaFatura(F, comp, hoje = hojeISO()) { return faturasCartao(F, hoje).filter((f) => f.comp === comp).reduce((a, f) => a + f.seu, 0) }
export function progressoMetas(F, hojeComp) {
  const inv = F.patrimonio.filter((p) => p.tipo === 'Investimento')
  // saldo investido = último registro de cada investimento + aportes lançados depois dele
  const porNome = {}
  for (const p of inv) if (!porNome[p.nome] || p.data > porNome[p.nome].data) porNome[p.nome] = p
  const base = Object.values(porNome).reduce((a, p) => a + p.valor, 0)
  const dataBase = Object.values(porNome).map((p) => p.data).sort().pop() || '0000'
  const aportes = F.L.filter((l) => l.tipo === 'Investimento' && l.data > dataBase)
  const investido = base + aportes.reduce((a, l) => a + l.valor, 0)
  return F.metas.filter((m) => m.ativa !== false).map((m) => {
    const ini = String(m.inicio || '').slice(0, 7), fim = String(m.prazo || '').slice(0, 7)
    if (m.tipo === 'aporte_mensal') {
      const meses = ini && fim ? Math.max(1, (+fim.slice(0, 4) - +ini.slice(0, 4)) * 12 + (+fim.slice(5) - +ini.slice(5)) + 1) : 12
      const alvo = m.valor * meses
      const feito = F.L.filter((l) => l.tipo === 'Investimento' && (l.subcategoria || '').toLowerCase().startsWith(m.nome.toLowerCase().slice(0, 6))).reduce((a, l) => a + l.valor, 0)
      const noMes = F.L.filter((l) => l.tipo === 'Investimento' && l.competencia === hojeComp && (l.subcategoria || '').toLowerCase().startsWith(m.nome.toLowerCase().slice(0, 6))).reduce((a, l) => a + l.valor, 0)
      return { ...m, alvo, feito, pct: alvo ? feito / alvo : 0, linha: `${fmt(feito)} de ${fmt(alvo)} · este mês ${fmt(noMes)} de ${fmt(m.valor)}`, ok: noMes >= m.valor, comecou: hojeComp >= ini }
    }
    if (m.tipo === 'saldo_alvo') return { ...m, alvo: m.valor, feito: investido, pct: investido / m.valor, linha: `${fmt(investido)} de ${fmt(m.valor)} investidos`, ok: investido >= m.valor, comecou: true }
    if (m.tipo === 'teto_cartao') {
      const comp = F.cartoes[0] ? faturaAberta(F.cartoes[0], hojeISO()) : hojeComp
      const fat = seuNaFatura(F, comp), teto = tetoCartao(F, comp) || m.valor
      return { ...m, alvo: teto, feito: fat, pct: fat / teto, linha: `sua parte na fatura de ${nomeMes(comp)}: ${fmt(fat)} · teto ${fmt(teto)}`, ok: fat <= teto, teto: true, comecou: comp >= ini }
    }
    if (m.tipo === 'percentual_poupanca') {
      const r = resumo(F.L.filter((l) => l.competencia === hojeComp))
      const guard = r.salario > 0 ? (r.investido + Math.max(0, r.saldo - r.investido)) / r.salario : 0
      return { ...m, alvo: m.valor, feito: guard, pct: m.valor ? guard / m.valor : 0, linha: `${nomeMes(hojeComp)}: guardou ${(guard * 100).toFixed(0)}% do salário · meta ${(m.valor * 100).toFixed(0)}%`, ok: guard >= m.valor, comecou: hojeComp >= ini }
    }
    return m
  })
}
const fmt = (v) => 'R$ ' + Math.round(v).toLocaleString('pt-BR')

// ---------- importação de arquivos ----------
export function lerOFX(texto, contaPadrao) {
  const cartao = /<CREDITCARDMSGSRSV1>/i.test(texto)
  const conta = contaPadrao || (/NU PAGAMENTOS/i.test(texto) ? (cartao ? 'Nubank – cartão' : 'Nubank – conta') : cartao ? 'Itaú – cartão' : 'Itaú – conta')
  const out = []
  for (const bloco of texto.split(/<STMTTRN>/i).slice(1)) {
    const g = (k) => (bloco.match(new RegExp(`<${k}>([^<\\r\\n]*)`, 'i')) || [])[1]?.trim()
    const d = g('DTPOSTED') || ''; const v = parseFloat(String(g('TRNAMT') || '0').replace(',', '.'))
    const memo = g('MEMO') || g('NAME') || ''
    if (cartao && /^pagamento recebido/i.test(memo)) continue
    const parc = memo.match(/Parcela (\d+)\/(\d+)/i)
    out.push({ data: `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}`, descricao: memo, valorBruto: cartao ? -v : v, parcela: parc ? `${parc[1]}/${parc[2]}` : null, conta, cartao })
  }
  const dtEnd = (texto.match(/<DTEND>(\d{8})/i) || [])[1]
  return { linhas: out, conta, cartao, competencia: dtEnd ? null : null }
}
export function lerFaturaItau(rows) {
  // rows: matriz (XLSX sheet_to_json header:1)
  let per = null, hdr = -1
  rows.forEach((r, i) => {
    const t = r.filter((x) => x !== null && x !== undefined && x !== '')
    if (typeof t[0] === 'string' && /^Fatura (fechada|aberta|futura)\b/i.test(t[0])) per = t[0].split('-').slice(1).join('-').trim()
    if (hdr < 0 && t[0] === 'Data' && t.includes('Lançamento')) hdr = i
  })
  if (hdr < 0 || !per) return null
  const MES = { janeiro: 1, fevereiro: 2, 'março': 3, abril: 4, maio: 5, junho: 6, julho: 7, agosto: 8, setembro: 9, outubro: 10, novembro: 11, dezembro: 12 }
  const [mn, an] = per.split('/'); const comp = `${an}-${String(MES[mn.toLowerCase()]).padStart(2, '0')}`
  const H = rows[hdr].map((x) => String(x || ''))
  const ix = (nome) => H.indexOf(nome)
  const out = []
  for (const r of rows.slice(hdr + 1)) {
    const d = r[ix('Data')], v = r[ix('Valor')]
    if (d === undefined || d === null || d === '' || v === '' || v === null || v === undefined) continue
    const desc = String(r[ix('Lançamento')] || '').replace(/\s{2,}/g, ' ').trim()
    if (/^PAGAMENTO (EFETUADO|COM SALDO)/i.test(desc)) continue
    let data = d
    if (typeof d === 'number') { const dt = new Date(Math.round((d - 25569) * 86400000)); data = dt.toISOString().slice(0, 10) }
    else if (d instanceof Date) data = d.toISOString().slice(0, 10)
    else if (/^\d{2}\/\d{2}\/\d{4}/.test(String(d))) data = String(d).slice(6, 10) + '-' + String(d).slice(3, 5) + '-' + String(d).slice(0, 2)
    else data = String(d).slice(0, 10)
    const pm = String(r[ix('Parcelamento')] || '').match(/(\d+) de (\d+)/)
    out.push({ data, descricao: desc.replace(/\s+BRA$/, ''), valorBruto: Number(v), parcela: pm ? `${pm[1]}/${pm[2]}` : null, cartaoFinal: String(r[ix('Número final')] || '').replace(/\*/g, ''), conta: 'Itaú – cartão', cartao: true, competencia: comp })
  }
  return { linhas: out, conta: 'Itaú – cartão', cartao: true, competencia: comp }
}
// transforma linhas lidas em lançamentos prontos (categoria, tipo, chave sem duplicar)
export function prepararImportacao(lidos, { competencia, regras, existentes }) {
  const conta = lidos.conta
  const jaTem = new Set(existentes.map((l) => l.chave).filter(Boolean))
  // cartão: a mesma parcela aparece em várias faturas com a mesma data e valor, então a assinatura inclui a fatura e o nº da parcela
  const assin = (l) => `${l.conta}|${l.competencia}|${l.data}|${n(l.valor).toFixed(2)}|${normDesc(l.descricao).replace(/\s+/g, '')}|${l.parcela || ''}`
  const jaTemCartao = {}
  for (const l of existentes) if (ehCartao(l) && !l.excluido_em && l.origem !== 'manual') { const k = assin(l); jaTemCartao[k] = (jaTemCartao[k] || 0) + 1 }
  const contCartao = {}
  const manuais = existentes.filter((l) => l.origem === 'manual' && !l.excluido_em && l.conta === conta)
  const usados = new Set()
  const cont = {}
  return lidos.linhas.map((x) => {
    const comp = x.competencia || competencia || x.data.slice(0, 7)
    const valor = Math.abs(x.valorBruto)
    let tipo, cat = classificar(x.descricao, regras)
    if (x.cartao) tipo = x.valorBruto >= 0 ? 'Despesa' : 'Estorno'
    else tipo = x.valorBruto >= 0 ? 'Receita' : 'Despesa'
    const u = x.descricao.toUpperCase()
    if (!x.cartao && /FATURA PAGA|PAGAMENTO DE FATURA|ITAUCARD/.test(u)) { tipo = 'Pagamento de fatura'; cat = { categoria: 'Pagamento de fatura', subcategoria: 'Cartão Itaú' } }
    if (/PYSKLEVITZ SILVA LTDA/.test(u) && x.valorBruto > 0) { tipo = 'Receita'; cat = { categoria: 'Salário', subcategoria: 'PJ' } }
    else if (/GUILHERME PYSKLEVITZ/.test(u)) { tipo = 'Transferência'; cat = { categoria: 'Transferência entre contas', subcategoria: 'Nubank / outra conta' } }
    if (tipo === 'Estorno' && !cat.categoria) cat = { categoria: 'Outros', subcategoria: 'Estorno' }
    const l = { data: x.data, competencia: comp, conta, tipo, categoria: cat.categoria || (tipo === 'Receita' ? 'Outras entradas' : 'Outros'), subcategoria: cat.subcategoria || 'A classificar',
      descricao: x.descricao, valor: Math.round(valor * 100) / 100, pessoa: cat.pessoa || EU, parcela: x.parcela || null, cartao: x.cartaoFinal || null, origem: 'importação',
      revisar: !cat.categoria }
    if (lidos.cartao) {
      const a = assin(l); contCartao[a] = (contCartao[a] || 0) + 1
      l.chave = `${conta}|${comp}|${l.parcela || ''}|${l.data}|${l.valor.toFixed(2)}|${normDesc(l.descricao)}` + (contCartao[a] > 1 ? `#${contCartao[a]}` : '')
      l.duplicado = jaTem.has(l.chave) || contCartao[a] <= (jaTemCartao[a] || 0)
    } else {
      const k = chaveDe(l); cont[k] = (cont[k] || 0) + 1
      l.chave = k + (cont[k] > 1 ? `#${cont[k]}` : '')
      l.duplicado = jaTem.has(l.chave)
    }
    // compra que você já lançou à mão (ex.: parcela gerada pelo app): a do banco substitui a manual, sem duplicar
    if (!l.duplicado && lidos.cartao) {
      const m = manuais.find((y) => !usados.has(y.id) && y.competencia === l.competencia && Math.abs(Number(y.valor) - l.valor) < 0.02)
      if (m) { usados.add(m.id); l.substitui = m.id; l.pessoa = m.pessoa || l.pessoa; if (m.categoria) { l.categoria = m.categoria; l.subcategoria = m.subcategoria; l.revisar = false } }
    }
    // extrato da conta: o que você já lançou à mão (ex.: salário tirado no Caixa da PYSK) é trocado pelo do banco,
    // se for o mesmo tipo e valor, com até 3 dias de diferença
    if (!l.duplicado && !lidos.cartao) {
      const dif = (a, b) => Math.abs((new Date(a + 'T12:00:00') - new Date(b + 'T12:00:00')) / 86400000)
      const m = manuais.find((y) => !usados.has(y.id) && y.tipo === l.tipo && Math.abs(Number(y.valor) - l.valor) < 0.02 && dif(y.data, l.data) <= 3)
      if (m) { usados.add(m.id); l.substitui = m.id; l.pessoa = m.pessoa || l.pessoa; if (m.categoria) { l.categoria = m.categoria; l.subcategoria = m.subcategoria; l.revisar = false } }
    }
    return l
  })
}


// =====================================================================
// FINANCE CONTROL 2.0
// =====================================================================
const pad = (x) => String(x).padStart(2, '0')
const ultimoDia = (y, m) => new Date(y, m, 0).getDate()          // m = 1..12
const dataDe = (y, m, d) => { while (m > 12) { m -= 12; y++ } return `${y}-${pad(m)}-${pad(Math.min(d, ultimoDia(y, m)))}` }
// vencimento em sábado ou domingo passa para segunda-feira (como o banco faz; feriados não entram)
const diaUtil = (iso) => { const dt = new Date(iso + 'T12:00:00'); const w = dt.getDay(); if (w === 6) dt.setDate(dt.getDate() + 2); else if (w === 0) dt.setDate(dt.getDate() + 1); return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}` }
export const hojeISO = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` }
export const diasEntre = (a, b) => Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 86400000)
export const cartaoDaConta = (F, conta) => F.cartoes.find((c) => c.conta === conta)

// Em qual fatura cai uma compra feita no cartão `c` na data `data` (AAAA-MM-DD).
// competência = mês da fatura (mês do vencimento). Compra no dia do fechamento segue a regra do cartão.
export function faturaDaCompra(c, data) {
  const y = +data.slice(0, 4), m = +data.slice(5, 7), d = +data.slice(8, 10)
  const fechaEste = Math.min(c.dia_fechamento, ultimoDia(y, m))
  const entraNesta = d < fechaEste || (d === fechaEste && c.compra_no_fechamento === 'atual')
  let fy = y, fm = m + (entraNesta ? 0 : 1); if (fm > 12) { fm -= 12; fy++ }
  const fechamento = dataDe(fy, fm, c.dia_fechamento)
  let vy = fy, vm = fm + (c.dia_vencimento > c.dia_fechamento ? 0 : 1); if (vm > 12) { vm -= 12; vy++ }
  const vencimento = diaUtil(dataDe(vy, vm, c.dia_vencimento))
  const competencia = `${vy}-${pad(vm)}`
  let motivo
  if (d < fechaEste) motivo = `Compra no dia ${d}, antes do fechamento (dia ${fechaEste}): entra na fatura de ${nomeMesLongo(competencia)}.`
  else if (d === fechaEste) motivo = `Compra no próprio dia do fechamento. Regra do ${c.nome}: ${c.compra_no_fechamento === 'atual' ? 'entra na fatura atual' : 'vai para a fatura seguinte'} (${nomeMesLongo(competencia)}).`
  else motivo = `Compra no dia ${d}, depois do fechamento (dia ${fechaEste}): vai para a fatura de ${nomeMesLongo(competencia)}.`
  if (vy > y) motivo += ` Virada de ano: a fatura já é de ${vy}.`
  return { competencia, fechamento, vencimento, motivo }
}
// fatura de uma competência: datas de fechamento e vencimento
export function datasFatura(c, comp) {
  const vy = +comp.slice(0, 4), vm = +comp.slice(5, 7)
  let fy = vy, fm = vm - (c.dia_vencimento > c.dia_fechamento ? 0 : 1); if (fm < 1) { fm += 12; fy-- }
  let iy = fy, im = fm - 1; if (im < 1) { im += 12; iy-- }
  return { fechamento: dataDe(fy, fm, c.dia_fechamento), vencimento: diaUtil(dataDe(vy, vm, c.dia_vencimento)), inicio: dataDe(iy, im, c.dia_fechamento) }
}
// fatura que está aberta hoje para cada cartão
export const faturaAberta = (c, hoje = hojeISO()) => faturaDaCompra(c, hoje).competencia

// Divide uma compra em parcelas, uma por fatura, sem duplicar valor (centavos de sobra na 1ª parcela).
export function gerarParcelas(base, nParcelas, cartao) {
  const nP = Math.max(1, Math.floor(nParcelas || 1))
  const totalC = Math.round(n(base.valor) * 100)
  const parteC = Math.floor(totalC / nP), restoC = totalC - parteC * nP
  let comp0, venc0
  if (base.competencia_manual && base.competencia) { comp0 = base.competencia; venc0 = cartao ? datasFatura(cartao, comp0).vencimento : base.data }
  else if (cartao) { const f = faturaDaCompra(cartao, base.data); comp0 = f.competencia; venc0 = f.vencimento }
  else { comp0 = base.data.slice(0, 7); venc0 = base.data }
  const grupo = nP > 1 ? base.grupo || ('G-' + Date.now().toString(36)) : null
  return Array.from({ length: nP }, (_, i) => {
    const comp = somaMes(comp0, i)
    return { ...base, competencia: comp, vencimento: i === 0 ? venc0 : (cartao ? datasFatura(cartao, comp).vencimento : dataDe(+comp.slice(0, 4), +comp.slice(5, 7), +venc0.slice(8, 10))),
      valor: (parteC + (i === 0 ? restoC : 0)) / 100, parcela: nP > 1 ? `${i + 1}/${nP}` : (base.parcela || null), grupo,
      descricao: nP > 1 ? `${base.descricao} - ${i + 1}/${nP}` : base.descricao }
  })
}

// Faturas de cada cartão: total, quanto é seu e de terceiros, status
export function faturasCartao(F, hoje = hojeISO()) {
  const out = {}
  for (const c of F.cartoes) out[c.conta] = {}
  for (const l of F.L) {
    if (!ehCartao(l)) continue
    const g = gasto(l); if (!g) continue
    const m = (out[l.conta] = out[l.conta] || {})
    const f = (m[l.competencia] = m[l.competencia] || { conta: l.conta, comp: l.competencia, total: 0, seu: 0, terceiros: 0, n: 0, projetado: 0 })
    f.total += g; f.n++; if (natureza(l) === 'terceiro') f.terceiros += g; else f.seu += g
  }
  for (const it of previsoesRecorrentes(F, hoje)) {
    if (!ehCartao(it)) continue
    const m = (out[it.conta] = out[it.conta] || {})
    const f = (m[it.competencia] = m[it.competencia] || { conta: it.conta, comp: it.competencia, total: 0, seu: 0, terceiros: 0, n: 0, projetado: 0 })
    f.projetado += it.valor; f.total += it.valor; if (natureza(it) === 'terceiro') f.terceiros += it.valor; else f.seu += it.valor
  }
  for (const p of parcelasFuturas(F.L)) for (const it of p.itens) {
    const m = (out[it.conta] = out[it.conta] || {})
    const f = (m[p.comp] = m[p.comp] || { conta: it.conta, comp: p.comp, total: 0, seu: 0, terceiros: 0, n: 0, projetado: 0 })
    f.projetado += it.valor; f.total += it.valor; if (natureza(it) === 'terceiro') f.terceiros += it.valor; else f.seu += it.valor
  }
  const lista = []
  for (const [conta, m] of Object.entries(out)) {
    const c = cartaoDaConta(F, conta)
    for (const f of Object.values(m)) {
      const reg = F.faturasReg[`${conta}|${f.comp}`]
      let status
      if (reg) status = reg.status
      else if (c) { const d = datasFatura(c, f.comp); status = hoje < d.inicio ? 'Futura' : hoje < d.fechamento ? 'Aberta' : hoje <= d.vencimento ? 'Fechada' : (F.tem2 ? 'Vencida' : 'Sem registro') }
      else status = 'Sem regra'
      lista.push({ ...f, cartao: c, status, pagoEm: reg?.pago_em, valorPago: reg?.valor_pago, ...(c ? datasFatura(c, f.comp) : {}) })
    }
  }
  return lista.sort((a, b) => a.comp.localeCompare(b.comp) || a.conta.localeCompare(b.conta))
}

// ---------- Terceiros ----------
export const STATUS_TERC = ['Pendente', 'Parcialmente recebido', 'Recebido', 'Conciliado', 'Cancelado']
export function terceiros(F, hoje = hojeISO()) {
  const corte = F.config.terceiros_corte || '2027-01'
  const P = {}
  const pes = (p) => (P[p] = P[p] || { pessoa: p, comprado: 0, historico: 0, aReceber: 0, recebido: 0, recebidoHist: 0, itens: [], recebimentos: [] })
  for (const l of F.L) {
    if (!l.pessoa || l.pessoa === EU) continue
    if (ehRecebimentoTerceiro(l)) {
      const x = pes(l.pessoa); const hist = l.status_terceiro === 'Conciliado' || l.competencia < corte
      x.recebimentos.push({ ...l, hist }); if (hist) x.recebidoHist += l.valor; else x.recebido += l.valor
      continue
    }
    if (natureza(l) !== 'terceiro') continue
    const x = pes(l.pessoa); const g = gasto(l)
    x.comprado += g
    const manual = l.status_terceiro === 'Conciliado' || l.status_terceiro === 'Cancelado' ? l.status_terceiro : null
    const st = manual || (l.competencia < corte ? 'Conciliado' : null)
    if (st) { if (st === 'Conciliado') x.historico += g; x.itens.push({ ...l, g, status: st, recebidoItem: st === 'Conciliado' ? g : 0, abertoItem: 0 }) }
    else { x.aReceber += g; x.itens.push({ ...l, g, status: null }) }
  }
  // parcelas de compras antigas que ainda vão cair em faturas a partir do corte (previsão, ainda não lançadas)
  for (const f of parcelasFuturas(F.L)) if (f.comp >= corte) for (const it of f.itens) if (it.pessoa && it.pessoa !== EU) { const x = pes(it.pessoa); x.previsto = (x.previsto || 0) + it.valor; (x.previstoItens = x.previstoItens || []).push({ ...it, comp: f.comp }) }
  return Object.values(P).map((x) => {
    // recebimentos depois do corte abatem primeiro as compras mais antigas (FIFO); estornos já entram como valor negativo
    let saldo = x.recebido
    const abertos = x.itens.filter((i) => !i.status).sort((a, b) => a.competencia.localeCompare(b.competencia) || a.data.localeCompare(b.data))
    for (const i of abertos) {
      if (i.g <= 0) { i.status = 'Recebido'; i.recebidoItem = 0; i.abertoItem = 0; saldo -= i.g; continue }
      const pago = Math.min(Math.max(saldo, 0), i.g); saldo -= pago
      i.recebidoItem = pago; i.abertoItem = Math.round((i.g - pago) * 100) / 100
      i.status = i.abertoItem < 0.01 ? 'Recebido' : pago > 0.009 ? 'Parcialmente recebido' : 'Pendente'
    }
    const emAberto = Math.max(0, Math.round((x.aReceber - x.recebido) * 100) / 100)
    const credito = Math.max(0, Math.round((x.recebido - x.aReceber) * 100) / 100)
    const maisAntigo = abertos.filter((i) => i.abertoItem > 0.009).map((i) => i.vencimento || i.data).sort()[0]
    const status = emAberto < 0.01 ? (x.aReceber > 0 ? 'Recebido' : 'Conciliado') : x.recebido > 0.009 ? 'Parcialmente recebido' : 'Pendente'
    return { ...x, emAberto, credito, status, diasAberto: maisAntigo ? Math.max(0, diasEntre(maisAntigo, hoje)) : 0,
      itens: x.itens.sort((a, b) => b.data.localeCompare(a.data)), recebimentos: x.recebimentos.sort((a, b) => b.data.localeCompare(a.data)) }
  }).map((x) => ({ ...x, previsto: x.previsto || 0, previstoItens: (x.previstoItens || []).sort((a, b) => a.comp.localeCompare(b.comp)) })).filter((x) => x.comprado || x.recebido || x.recebidoHist || x.previsto).sort((a, b) => b.emAberto - a.emAberto || b.previsto - a.previsto || b.comprado - a.comprado)
}

// ---------- Inteligência (só com dados reais; sem dado suficiente, não gera o insight) ----------
export function insights(F, hoje = hojeISO()) {
  const out = []
  const fats = faturasCartao(F, hoje)
  const abertaComp = F.cartoes[0] ? faturaAberta(F.cartoes[0], hoje) : null
  const teto = abertaComp ? tetoCartao(F, abertaComp) : null
  const doMes = (comp) => fats.filter((f) => f.comp === comp).reduce((a, f) => a + f.seu, 0)   // só a sua parte conta para o teto
  if (teto && abertaComp) {
    const v = doMes(abertaComp)
    if (v > teto) out.push({ tag: 'Alerta', tom: 'bad', t: `Sua parte na fatura de ${nomeMesLongo(abertaComp)} já está em ${fmt(v)}, ${Math.round((v / teto - 1) * 100)}% acima do teto de ${fmt(teto)}.`, d: 'Soma de todos os cartões, só o que é seu (sem compras de outras pessoas), incluindo parcelas já contratadas.', link: '/financas/cartoes' })
    else if (v > 0) out.push({ tag: 'Teto do cartão', tom: 'ok', t: `Sua parte na fatura de ${nomeMesLongo(abertaComp)} está em ${fmt(v)}: dentro do teto de ${fmt(teto)}.`, d: `Ainda cabem ${fmt(teto - v)} até o teto.`, link: '/financas/cartoes' })
  }
  // categorias: último mês fechado × média dos 6 anteriores
  const comps = F.comps.filter((c) => c <= hoje.slice(0, 7))
  const ult = comps[comps.length - 1]
  const ant = comps.slice(-7, -1)
  if (ult && ant.length >= 3) {
    const rU = resumo(F.L.filter((l) => l.competencia === ult)).porCat
    const media = {}
    for (const c of ant) for (const [k, v] of Object.entries(resumo(F.L.filter((l) => l.competencia === c)).porCat)) media[k] = (media[k] || 0) + v / ant.length
    const vari = Object.keys({ ...rU, ...media }).filter((k) => !['Moradia', 'Cartão sem detalhamento'].includes(k)).map((k) => ({ k, u: rU[k] || 0, m: media[k] || 0 })).filter((x) => x.m > 150 || x.u > 150)
      .map((x) => ({ ...x, d: x.m ? x.u / x.m - 1 : 1 })).sort((a, b) => (b.u - b.m) - (a.u - a.m))
    const sobe = vari[0]; if (sobe && sobe.d > 0.15 && sobe.u - sobe.m > 100) out.push({ tag: 'Subiu', tom: 'warn', t: `${sobe.k} em ${nomeMes(ult)}: ${fmt(sobe.u)}, ${Math.round(sobe.d * 100)}% acima da sua média (${fmt(sobe.m)}).`, d: 'Comparado com a média dos 6 meses anteriores.', link: '/financas/lancamentos' })
    const desce = [...vari].sort((a, b) => (a.u - a.m) - (b.u - b.m))[0]; if (desce && desce.d < -0.15 && desce.m - desce.u > 100) out.push({ tag: 'Economizou', tom: 'ok', t: `${desce.k} em ${nomeMes(ult)}: ${fmt(desce.u)}, ${Math.round(-desce.d * 100)}% abaixo da média.`, d: `Média dos 6 meses anteriores: ${fmt(desce.m)}.`, link: '/financas/lancamentos' })
    out.push({ categorias: vari.slice(0, 8), compRef: ult })
  }
  // terceiros na fatura (últimos 3 meses)
  const ult3 = comps.slice(-3)
  const tot3 = fats.filter((f) => ult3.includes(f.comp)).reduce((a, f) => ({ t: a.t + f.total, x: a.x + f.terceiros }), { t: 0, x: 0 })
  if (tot3.t > 0 && tot3.x / tot3.t > 0.1) out.push({ tag: 'Terceiros', tom: 'gold', t: `${Math.round(tot3.x / tot3.t * 100)}% das faturas dos últimos 3 meses foram compras de outras pessoas.`, d: `${fmt(tot3.x)} de ${fmt(tot3.t)}. Esse valor infla a fatura mas não é despesa sua.`, link: '/financas/terceiros' })
  // parcelas: mês em que o comprometimento cai
  const fut = parcelasFuturas(F.L)
  if (fut.length >= 2) { const q = fut.find((f, i) => i > 0 && f.total < fut[0].total * 0.6); if (q) out.push({ tag: 'Parcelas', tom: 'ok', t: `Em ${nomeMesLongo(q.comp)} as parcelas já contratadas caem para ${fmt(q.total)}.`, d: `Hoje são ${fmt(fut[0].total)} por mês. Bom mês para reforçar a reserva.`, link: '/financas/planejamento' }) }
  // concentração: top 5 estabelecimentos do ano
  const ano = hoje.slice(0, 4)
  const porLoja = {}; let totAno = 0
  for (const l of F.L) if (l.competencia.startsWith(ano) && natureza(l) === 'pessoal' && gasto(l) > 0 && l.categoria !== 'Moradia') { const k = normDesc(l.descricao).replace(/\s*-\s*\d+\/\d+$/, '').replace(/[*\d]+$/, '').slice(0, 20).trim(); porLoja[k] = (porLoja[k] || 0) + gasto(l); totAno += gasto(l) }
  const top = Object.entries(porLoja).sort((a, b) => b[1] - a[1]).slice(0, 5)
  if (totAno > 0 && top.length === 5) out.push({ tag: 'Onde mais gasta', tom: 'muted', t: `5 lugares somam ${Math.round(top.reduce((a, x) => a + x[1], 0) / totAno * 100)}% dos seus gastos de ${ano} (sem moradia).`, d: top.map(([k, v]) => `${k} ${fmt(v)}`).join(' · '), link: '/financas/lancamentos' })
  return out
}
// recorrentes detectados: mesma descrição em pelo menos 3 dos últimos 4 meses, com valor parecido
export function recorrentesDetectados(F, hoje = hojeISO()) {
  const comps = F.comps.filter((c) => c <= hoje.slice(0, 7)).slice(-4)
  if (comps.length < 3) return []
  const g = {}
  for (const l of F.L) {
    if (!comps.includes(l.competencia) || natureza(l) !== 'pessoal' || gasto(l) <= 0 || l.parcela) continue
    const k = normDesc(l.descricao).replace(/\d{2}\/\d{2}/g, '').replace(/\s+/g, ' ').slice(0, 22).trim()
    if (k.length < 3) continue
    g[k] = g[k] || { k, meses: new Set(), vals: [], conta: l.conta, categoria: l.categoria }
    g[k].meses.add(l.competencia); g[k].vals.push(gasto(l))
  }
  return Object.values(g).filter((x) => x.meses.size >= 3).map((x) => { const med = x.vals.reduce((a, v) => a + v, 0) / x.vals.length; return { ...x, media: med, var: Math.max(...x.vals) / Math.min(...x.vals) } })
    .filter((x) => x.var < 1.6 && x.vals.length <= x.meses.size * 2).sort((a, b) => b.media - a.media).slice(0, 12)
}

// ---------- Planejamento: próximos meses ----------
export function projecao(F, meses = 6, fator = 1, hoje = hojeISO()) {
  const fechados = F.comps.filter((c) => c < hoje.slice(0, 7)).slice(-6)
  const ehFixo = (l) => F.recorrentes.some((r) => ligadoA(r, l))
  // gasto do dia a dia: média dos seus gastos dos últimos 6 meses, sem parcelas, sem moradia e sem os fixos/assinaturas cadastrados
  const media = (filtro) => (fechados.length ? fechados.reduce((a, c) => a + F.L.filter((l) => l.competencia === c && natureza(l) === 'pessoal' && filtro(l)).reduce((s, l) => s + gasto(l), 0), 0) / fechados.length : 0)
  const dia = media((l) => !l.parcela && l.categoria !== 'Moradia' && !ehFixo(l))
  const moradia = media((l) => l.categoria === 'Moradia' && !ehFixo(l))
  const base = F.cartoes[0] ? faturaAberta(F.cartoes[0], hoje) : hoje.slice(0, 7)
  const fats = faturasCartao(F, hoje)
  const R = recorrentesMeses(F, hoje, 0, meses + 1)
  return Array.from({ length: meses }, (_, i) => {
    const comp = somaMes(base, i)
    const parcelas = F.L.filter((l) => l.competencia === comp && natureza(l) === 'pessoal' && l.parcela).reduce((s, l) => s + gasto(l), 0)
      + parcelasFuturas(F.L).filter((p) => p.comp === comp).reduce((s, p) => s + p.itens.filter((it) => natureza(it) === 'pessoal').reduce((a, it) => a + it.valor, 0), 0)
    const fixos = R.reduce((a, r) => { const m = r.meses.find((x) => x.comp === comp); return a + (m && m.estado !== 'cancelado' && m.estado !== 'antes' && (r.pessoa || EU) === EU ? m.valor : 0) }, 0)
    const jaLancado = F.L.filter((l) => l.competencia === comp && natureza(l) === 'pessoal' && !l.parcela && l.categoria !== 'Moradia' && !ehFixo(l)).reduce((s, l) => s + gasto(l), 0)
    const variaveis = Math.max(dia * fator, jaLancado)
    const sal = salarioPrevisto(F, comp)
    const sobra = sal - moradia - parcelas - fixos - variaveis
    const fatura = fats.filter((f) => f.comp === comp).reduce((a, f) => a + f.total, 0)
    return { comp, receita: sal, moradia, parcelas, fixos, variaveis, sobra, fatura }
  })
}

// ---------- Assinaturas e contas fixas ----------
// valor de uma assinatura num mês: vale o último preço com "desde" <= mês (o histórico antigo continua)
export function valorRecorrente(r, comp) {
  const h = [...(r.historico || [])].filter((x) => x && x.desde).sort((a, b) => a.desde.localeCompare(b.desde))
  let v = n(r.valor)
  for (const x of h) if (x.desde <= comp) v = n(x.valor)
  return v
}
export const ativoNoMes = (r, comp) => r.ativo !== false && (!r.inicio || comp >= r.inicio) && (!r.cancelado_em || comp < r.cancelado_em)
const normP = (t) => normDesc(t).replace(/[^A-Z0-9+ ]/g, ' ').replace(/\s+/g, ' ').trim()
// um lançamento é desta assinatura? (ligado pelo id ou pela palavra que aparece na fatura/extrato)
export function ligadoA(r, l) {
  if (l.recorrente_id) return l.recorrente_id === r.id
  if (!r.palavra) return false
  if (r.conta && l.conta !== r.conta) return false
  if (!['Despesa'].includes(l.tipo)) return false
  return normP(l.descricao).includes(normP(r.palavra))
}
// linha do tempo de cada recorrente: meses passados (cobrado de verdade) e futuros (previsto), mudanças de preço
export function recorrentesMeses(F, hoje = hojeISO(), antes = 6, depois = 6) {
  const cart = (conta) => F.cartoes.find((c) => c.conta === conta)
  return F.recorrentes.map((r) => {
    const c = cart(r.conta)
    const atual = c ? faturaAberta(c, hoje) : hoje.slice(0, 7)
    const reais = F.L.filter((l) => ligadoA(r, l))
    const porComp = {}; for (const l of reais) (porComp[l.competencia] = porComp[l.competencia] || []).push(l)
    // último mês cobrado de verdade: o valor dele passa a valer para os meses seguintes
    // (a não ser que você tenha mudado o valor depois disso, ou marcado "foi só desta vez")
    const ignorados = String(r.ignorar_aviso || '').split(',').filter(Boolean)
    const compsReais = Object.keys(porComp).filter((c) => !ignorados.includes(c)).sort()
    const ultComp = compsReais[compsReais.length - 1]
    const ultValor = ultComp ? porComp[ultComp].reduce((a, l) => a + l.valor, 0) : null
    const mudancaAte = (comp) => [...(r.historico || [])].map((h) => h.desde).filter((d) => d && d <= comp).sort().pop() || ''
    const previsto = (comp) => (ultComp && comp > ultComp && ultComp >= mudancaAte(comp) ? ultValor : valorRecorrente(r, comp))
    const meses = []
    for (let i = -antes; i < depois; i++) {
      const comp = somaMes(atual, i)
      const ls = porComp[comp] || []
      const cobrado = ls.reduce((a, l) => a + l.valor, 0)
      const esperado = previsto(comp)
      let estado
      if (r.inicio && comp < r.inicio) estado = 'antes'
      else if (ls.length) estado = 'cobrado'
      else if (!ativoNoMes(r, comp)) estado = 'cancelado'
      else if (comp < atual) estado = 'nao_cobrado'
      else estado = 'previsto'
      meses.push({ comp, estado, valor: ls.length ? cobrado : esperado, esperado, lancs: ls, futuro: comp >= atual })
    }
    // aviso: a última cobrança veio diferente do valor anterior (os próximos meses já usam o valor novo)
    const antes_ = ultComp ? valorRecorrente(r, ultComp) : null
    const mudou = ultComp && ultComp >= mudancaAte(ultComp) && Math.abs(ultValor - antes_) > 0.009 ? { comp: ultComp, de: antes_, para: ultValor } : null
    const ult = ultComp ? porComp[ultComp][0] : null
    const vAtual = (porComp[atual] || []).length ? porComp[atual].reduce((a, l) => a + l.valor, 0) : previsto(atual)
    return { ...r, atualComp: atual, valorAtual: vAtual, valorProximo: previsto(somaMes(atual, 1)), ativoAgora: ativoNoMes(r, atual), meses, mudou, ultima: ult, nReais: reais.length, cartao: !!c }
  })
}
// previsões que ainda não aconteceram, para somar nas faturas futuras / vencimentos
export function previsoesRecorrentes(F, hoje = hojeISO(), depois = 12) {
  const out = []
  const parc = parcelasFuturas(F.L)
  for (const r of recorrentesMeses(F, hoje, 0, depois)) for (const m of r.meses) if (m.estado === 'previsto' && !parc.some((p) => p.comp === m.comp && p.itens.some((it) => ligadoA(r, { ...it, tipo: 'Despesa' }))))
    out.push({ id: `${r.id}-${m.comp}`, recorrente_id: r.id, conta: r.conta || 'Itaú – conta', competencia: m.comp, valor: m.esperado, descricao: r.descricao, categoria: r.categoria, subcategoria: r.subcategoria, pessoa: r.pessoa || EU, tipo: 'Despesa', previstaRec: true, dia: r.dia })
  return out
}
// assinaturas conhecidas para sugerir
const MARCAS = [['NETFLIX', 'Netflix'], ['HBOMAX', 'HBO Max'], ['HBO', 'HBO Max'], ['DISNEY', 'Disney+'], ['MELIMAIS', 'Meli+'], ['MELI+', 'Meli+'], ['SPOTIFY', 'Spotify'], ['AMAZON PRIME', 'Amazon Prime'], ['PRIME VIDEO', 'Prime Video'], ['YOUTUBE', 'YouTube Premium'],
  ['GLOBOPLAY', 'Globoplay'], ['PARAMOUNT', 'Paramount+'], ['DEEZER', 'Deezer'], ['GOOGLE ONE', 'Google One'], ['ICLOUD', 'iCloud'], ['APPLE.COM/BILL', 'Apple'], ['OPENAI', 'ChatGPT'], ['CHATGPT', 'ChatGPT'], ['IFOOD CLUB', 'iFood Club'], ['UBER ONE', 'Uber One'], ['SMART FIT', 'Smart Fit'], ['CRUNCHYROLL', 'Crunchyroll'], ['MUBI', 'Mubi'], ['STARPLUS', 'Star+']]
export function sugestoesAssinaturas(F, hoje = hojeISO()) {
  const desde = somaMes(hoje.slice(0, 7), -4)
  const cad = recorrentesMeses(F, hoje, 0, 1)
  const out = {}
  for (const l of F.L) {
    if (l.tipo !== 'Despesa' || l.competencia < desde) continue
    if (cad.some((r) => ligadoA(r, l))) continue
    const d = normP(l.descricao).replace(/ /g, '')
    const m = MARCAS.find(([k]) => d.includes(k.replace(/ /g, '')))
    if (!m) continue
    const k = m[1] + '|' + l.conta
    const x = (out[k] = out[k] || { nome: m[1], palavra: m[0], conta: l.conta, pessoa: l.pessoa || EU, categoria: l.categoria, subcategoria: l.subcategoria, meses: new Set(), ultimo: null })
    x.meses.add(l.competencia); if (!x.ultimo || l.competencia >= x.ultimo.competencia) x.ultimo = l
  }
  return Object.values(out).map((x) => ({ ...x, valor: x.ultimo.valor, nMeses: x.meses.size, desde: [...x.meses].sort()[0] })).sort((a, b) => b.nMeses - a.nMeses || b.valor - a.valor)
}

// ---------- Contas bancárias: saldo ----------
// sinal de cada lançamento no saldo da conta (cartão não mexe na conta: só o pagamento da fatura)
export function sinalNaConta(l) {
  if (['Receita', 'Estorno', 'Recebimento de terceiro', 'Resgate'].includes(l.tipo)) return 1
  if (['Despesa', 'Pagamento de fatura', 'Investimento'].includes(l.tipo)) return -1
  if (l.tipo === 'Transferência') return /receb|entrada|credit|cr[eé]dito em/i.test(l.descricao || '') && !/no cr[eé]dito/i.test(l.descricao || '') ? 1 : -1
  return 0
}
export function saldosContas(F, hoje = hojeISO()) {
  return F.contas.filter((c) => c.ativo !== false).map((c) => {
    const movs = F.L.filter((l) => (l.conta === c.nome || l.conta_destino === c.nome) && l.data <= hoje)
    const efeito = (l) => (l.conta_destino === c.nome ? Math.abs(l.valor) : l.conta === c.nome ? (l.conta_destino ? -Math.abs(l.valor) : sinalNaConta(l) * Math.abs(l.valor)) : 0)
    const di = c.data_inicial ? String(c.data_inicial).slice(0, 10) : null
    const desde = movs.filter((l) => di && (l.data > di || (l.data === di && c.ultimo_id && String(l.id) > String(c.ultimo_id))))
    const saldo = c.saldo_inicial == null ? null : c.saldo_inicial + desde.reduce((a, l) => a + efeito(l), 0)
    const mes = hoje.slice(0, 7)
    const doMes = movs.filter((l) => l.data.slice(0, 7) === mes)
    return { ...c, saldo, movsDesde: desde.length, entrou: doMes.filter((l) => efeito(l) > 0).reduce((a, l) => a + efeito(l), 0), saiu: -doMes.filter((l) => efeito(l) < 0).reduce((a, l) => a + efeito(l), 0),
      ultimo: movs.map((l) => l.data).sort().pop(), ultimos: [...movs].sort((a, b) => b.data.localeCompare(a.data)).slice(0, 8).map((l) => ({ ...l, efeito: efeito(l) })) }
  })
}

// ---------- Categorias: meta de cada uma e custos fixos ----------
// Meta automática = média dos seus gastos na categoria nos últimos 3 meses fechados, menos 10%.
// Custos fixos (moradia recorrente + o que está ligado a um fixo/assinatura cadastrado) não têm corte de 10%:
// a meta é não passar da própria média. Você pode trocar qualquer meta (fica em fin_config "orcamentos").
export const SUBS_FIXAS = { Moradia: ['Financiamento', 'Condomínio', 'Energia', 'Gás', 'Internet e telefone'] }
export function ehFixo(F, l) {
  if ((SUBS_FIXAS[l.categoria] || []).includes(l.subcategoria)) return true
  return (F.recorrentes || []).some((r) => ligadoA(r, l))
}
// Resumo de um mês para os stories: mesmas regras do Início (só gastos seus; terceiros ficam fora)
export function resumoDoMes(F, comp) {
  const ls = (c) => F.L.filter((l) => l.competencia === c)
  const ant = somaMes(comp, -1), r = resumo(ls(comp)), a = resumo(ls(ant))
  const cats = Object.entries(r.porCat).filter(([k, v]) => v > 0 && k !== 'Cartão sem detalhamento').sort((x, y) => y[1] - x[1])
  const quedas = Object.entries(a.porCat).filter(([k]) => k !== 'Cartão sem detalhamento').map(([nome, de]) => ({ nome, de, para: Math.max(0, r.porCat[nome] || 0) })).filter((q) => q.de - q.para >= 1).sort((x, y) => (y.de - y.para) - (x.de - x.para))
  const fixos = (c) => ls(c).filter((l) => natureza(l) === 'pessoal' && ehFixo(F, l)).reduce((s, l) => s + gasto(l), 0)
  return { comp, gasto: r.despesa, antes: a.despesa, receita: r.receita, sobra: r.receita - r.despesa,
    top: cats[0] ? { nome: cats[0][0], v: cats[0][1], parte: r.despesa ? cats[0][1] / r.despesa : 0, antes: a.porCat[cats[0][0]] || 0 } : null,
    queda: quedas[0] || null, fixos: fixos(comp), fixosAntes: fixos(ant),
    fatura: ls(comp).filter((l) => ehCartao(l) && natureza(l) === 'pessoal').reduce((s, l) => s + gasto(l), 0), teto: tetoCartao(F, comp) || 0,
    serie: Array.from({ length: 6 }, (_, i) => somaMes(comp, i - 5)).map((c) => ({ c, v: resumo(ls(c)).despesa })) }
}
export function orcamentoCategorias(F, hoje = hojeISO(), opts = {}) {
  const corte = opts.corte ?? 0.10, nMeses = opts.meses ?? 3
  const atual = hoje.slice(0, 7)
  const comps = Array.from({ length: 12 }, (_, i) => somaMes(atual, i - 11))   // 12 meses até o atual
  const fechados = comps.filter((c) => c < atual).slice(-nMeses)
  const pess = F.L.filter((l) => natureza(l) === 'pessoal' && gasto(l) > 0)
  const porMes = (filtro) => comps.map((c) => Math.round(pess.filter((l) => l.competencia === c && filtro(l)).reduce((a, l) => a + gasto(l), 0) * 100) / 100)
  let salvos = {}; try { salvos = JSON.parse(F.config.orcamentos || '{}') || {} } catch (e) { salvos = {} }
  const arred = (v) => Math.round(v / 10) * 10
  const linha = (nome, filtro, fixo) => {
    const serie = porMes(filtro)
    const ult = serie.slice(comps.indexOf(fechados[0]), comps.indexOf(atual))
    const media = ult.length ? ult.reduce((a, v) => a + v, 0) / ult.length : 0
    const auto = arred(fixo ? media : media * (1 - corte))
    const meta = salvos[nome] != null ? Number(salvos[nome]) : auto
    const gastoAtual = serie[serie.length - 1]
    const ant = serie[serie.length - 2]
    return { nome, fixo, serie, comps, media: Math.round(media * 100) / 100, metaAuto: auto, meta, manual: salvos[nome] != null, gasto: gastoAtual, anterior: ant, pct: meta > 0 ? gastoAtual / meta : 0,
      subs: Object.entries(pess.filter((l) => l.competencia === atual && filtro(l)).reduce((m, l) => { const k = l.subcategoria || 'Sem subcategoria'; m[k] = (m[k] || 0) + gasto(l); return m }, {})).sort((a, b) => b[1] - a[1]) }
  }
  const cats = [...new Set(pess.filter((l) => comps.includes(l.competencia)).map((l) => l.categoria || 'Outros'))]
    .filter((c) => !['Cartão sem detalhamento', 'Investimento', 'Transferência entre contas', 'Pagamento de fatura'].includes(c))
  const lista = cats.map((c) => linha(c, (l) => (l.categoria || 'Outros') === c && !ehFixo(F, l), false)).filter((x) => x.serie.some((v) => v > 0))
  const fixos = linha('Custos fixos', (l) => ehFixo(F, l), true)
  return { atual, comps, fechados, fixos, categorias: lista.sort((a, b) => b.gasto - a.gasto || b.media - a.media), corte, nMeses }
}

// ---------- Linha do tempo do dinheiro: saldo previsto dia a dia ----------
// Parte do saldo de hoje das contas (o que você informou em Contas) e soma só o que já está no app:
// lançamentos futuros nas contas, vencimento das faturas, fixos que saem da conta e o salário previsto (Configuração).
// Recebimentos de terceiros aparecem como "a receber", mas NÃO entram no saldo (não inventar recebimentos).
const diasNoMes = (comp) => new Date(+comp.slice(0, 4), +comp.slice(5, 7), 0).getDate()
// dia do salário: um número (1–31; em mês mais curto vira o último dia) ou "ultimo_util" (padrão: último dia útil, seg a sex; feriados não entram)
export function diaDoSalario(comp, cfg) {
  const nd = diasNoMes(comp)
  if (cfg && cfg !== 'ultimo_util' && Number(cfg) >= 1) return Math.min(nd, Number(cfg))
  let d = nd
  while ([0, 6].includes(new Date(+comp.slice(0, 4), +comp.slice(5, 7) - 1, d).getDay())) d--
  return d
}
export function agendaMes(F, comp, hoje = hojeISO(), _cache) {
  const hojeComp = hoje.slice(0, 7)
  const nomes = new Set(F.contas.filter((c) => c.ativo !== false).map((c) => c.nome))
  const saldos = saldosContas(F, hoje).filter((c) => c.saldo != null)
  const temSaldo = saldos.length > 0
  let inicio
  if (comp <= hojeComp) inicio = saldos.reduce((a, c) => a + c.saldo, 0)
  else inicio = agendaMes(F, somaMes(comp, -1), hoje).saldoFinal
  const fats = _cache?.fats || faturasCartao(F, hoje)
  const prevs = (_cache?.prevs || previsoesRecorrentes(F, hoje)).filter((it) => !ehCartao(it) && it.competencia === comp)
  const nd = diasNoMes(comp)
  const D = Array.from({ length: nd }, (_, i) => ({ dia: i + 1, data: `${comp}-${pad(i + 1)}`, eventos: [] }))
  const em = (data) => D[+data.slice(8, 10) - 1]
  const futuro = (data) => data > hoje
  // 1) lançamentos nas suas contas (passados: só para consulta; futuros: mexem no saldo previsto)
  for (const l of F.L) {
    if (l.data.slice(0, 7) !== comp || ehCartao(l)) continue
    const daConta = nomes.has(l.conta), praConta = l.conta_destino && nomes.has(l.conta_destino)
    if (!daConta && !praConta) continue
    if (daConta && praConta) continue   // entre suas contas: não muda o total
    const v = praConta ? Math.abs(l.valor) : (l.conta_destino ? -Math.abs(l.valor) : sinalNaConta(l) * Math.abs(l.valor))
    if (!v) continue
    em(l.data).eventos.push({ t: l.descricao, v, tipo: v > 0 ? 'entra' : 'sai', conta: l.conta, real: true, conta_saldo: futuro(l.data) })
  }
  // 2) faturas que vencem neste mês e ainda não foram pagas
  for (const f of fats) {
    if (!f.vencimento || f.vencimento.slice(0, 7) !== comp || f.status === 'Paga' || f.total < 0.01) continue
    em(f.vencimento).eventos.push({ t: `Fatura ${f.cartao?.nome || f.conta} (${nomeMes(f.comp)})`, v: -Math.round(f.total * 100) / 100, tipo: 'sai', fatura: true, conta_saldo: futuro(f.vencimento), previsto: f.projetado > 0.009 })
    if (f.terceiros > 0.009) em(f.vencimento).eventos.push({ t: `De terceiros nesta fatura`, v: Math.round(f.terceiros * 100) / 100, tipo: 'receber', conta_saldo: false })
  }
  // 3) fixos e assinaturas que saem da conta (não do cartão)
  for (const it of prevs) {
    const dia = Math.min(nd, Math.max(1, Number(it.dia) || 10))
    const data = `${comp}-${pad(dia)}`
    D[dia - 1].eventos.push({ t: it.descricao, v: -Math.abs(it.valor), tipo: 'sai', previsto: true, semDia: !it.dia, conta_saldo: futuro(data) })
  }
  // 4) salário previsto (Configuração), se ainda não entrou neste mês
  const sal = salarioPrevisto(F, comp)
  const jaRecebeu = F.L.some((l) => l.data.slice(0, 7) === comp && l.tipo === 'Receita' && l.categoria === 'Salário' && l.subcategoria !== 'PJ')   // o que vem da PYSK (PJ) não é o salário do emprego
  if (sal > 0 && !jaRecebeu) {
    const dia = diaDoSalario(comp, F.config.salario_dia)
    const data = `${comp}-${pad(dia)}`
    if (futuro(data)) D[dia - 1].eventos.push({ t: 'Salário previsto', v: sal, tipo: 'entra', previsto: true, conta_saldo: true })
  }
  // saldo dia a dia (a partir de hoje)
  let saldo = inicio
  for (const d of D) {
    for (const e of d.eventos) if (e.conta_saldo) saldo += e.v
    d.saldo = comp < hojeComp || (comp === hojeComp && d.data < hoje) ? null : Math.round(saldo * 100) / 100
    d.entra = d.eventos.filter((e) => e.tipo === 'entra').reduce((a, e) => a + e.v, 0)
    d.sai = -d.eventos.filter((e) => e.tipo === 'sai').reduce((a, e) => a + e.v, 0)
    d.receber = d.eventos.filter((e) => e.tipo === 'receber').reduce((a, e) => a + e.v, 0)
  }
  const comSaldo = D.filter((d) => d.saldo != null)
  return { comp, dias: D, temSaldo, saldoInicial: Math.round(inicio * 100) / 100, saldoFinal: Math.round(saldo * 100) / 100,
    menor: comSaldo.length ? comSaldo.reduce((m, d) => (d.saldo < m.saldo ? d : m)) : null, primeiroDiaSemana: new Date(+comp.slice(0, 4), +comp.slice(5, 7) - 1, 1).getDay() }
}

// ---------- exportação para planilha (mesmos dados do app) ----------
export function tabelasPlanilha(F) {
  const terc = terceiros(F)
  const fats = faturasCartao(F)
  const cats = Object.entries(CATEGORIAS).flatMap(([c, subs]) => subs.map((s) => ({ categoria: c, subcategoria: s })))
  return {
    'Lançamentos': F.L.map((l) => ({ id: l.id, data_compra: l.data, competencia: l.competencia, vencimento: l.vencimento || '', conta: l.conta, tipo: l.tipo, natureza: natureza(l), categoria: l.categoria, subcategoria: l.subcategoria, descricao: l.descricao, valor: l.valor, pessoa: l.pessoa, parcela: l.parcela || '', grupo: l.grupo || '', status_terceiro: l.status_terceiro || '', competencia_manual: l.competencia_manual ? 'sim' : '', justificativa: l.justificativa || '', origem: l.origem || '', obs: l.obs || '' })),
    'Parcelas': F.L.filter((l) => l.parcela).map((l) => ({ id: l.id, grupo: l.grupo || '', parcela: l.parcela, competencia: l.competencia, conta: l.conta, descricao: l.descricao, valor: l.valor, pessoa: l.pessoa })),
    'Faturas': fats.map((f) => ({ id: `${f.conta}|${f.comp}`, cartao: f.conta, competencia: f.comp, fechamento: f.fechamento || '', vencimento: f.vencimento || '', total: Math.round(f.total * 100) / 100, seu: Math.round(f.seu * 100) / 100, terceiros: Math.round(f.terceiros * 100) / 100, parcelas_projetadas: Math.round(f.projetado * 100) / 100, status: f.status, pago_em: f.pagoEm || '' })),
    'Cartões': F.cartoes.map((c) => ({ id: c.id, nome: c.nome, conta: c.conta, fechamento: c.dia_fechamento, vencimento: c.dia_vencimento, compra_no_dia_do_fechamento: c.compra_no_fechamento === 'atual' ? 'fatura atual' : 'fatura seguinte', limite: c.limite, ativo: c.ativo ? 'sim' : 'não' })),
    'Terceiros': terc.map((p) => ({ pessoa: p.pessoa, comprado_total: p.comprado, historico_conciliado: p.historico, a_receber: p.aReceber, recebido_apos_corte: p.recebido, em_aberto: p.emAberto, status: p.status })),
    'Contas a receber': terc.flatMap((p) => p.itens.map((i) => ({ id: i.id, pessoa: p.pessoa, data_compra: i.data, competencia: i.competencia, descricao: i.descricao, valor: i.g, recebido: i.recebidoItem, em_aberto: i.abertoItem, status: i.status }))),
    'Recebimentos': terc.flatMap((p) => p.recebimentos.map((r) => ({ id: r.id, pessoa: p.pessoa, data_recebimento: r.data, conta: r.conta, valor: r.valor, historico: r.hist ? 'sim' : '', descricao: r.descricao }))),
    'Categorias': cats,
    'Pessoas': F.pessoasLista.map((p) => ({ pessoa: p, tipo: p === EU ? 'titular' : 'terceiro' })),
    'Metas': F.metas.map((m) => ({ id: m.id, nome: m.nome, tipo: m.tipo, valor: m.valor, inicio: m.inicio || '', prazo: m.prazo || '' })),
    'Patrimônio': F.patrimonio.map((p) => ({ id: p.id, data: p.data, nome: p.nome, tipo: p.tipo, valor: p.valor })),
    'Recorrentes': F.recorrentes.map((r) => ({ id: r.id, tipo: r.tipo || 'Conta fixa', descricao: r.descricao, como_aparece: r.palavra || '', valor_inicial: r.valor, valor_atual: valorRecorrente(r, hojeISO().slice(0, 7)), historico_precos: (r.historico || []).map((h) => `${h.desde}: ${h.valor}`).join(' | '), dia: r.dia, conta: r.conta, pessoa: r.pessoa || EU, categoria: r.categoria, inicio: r.inicio || '', cancelado_a_partir_de: r.cancelado_em || '' })),
    'Contas': saldosContas(F).map((c) => ({ id: c.id, conta: c.nome, tipo: c.tipo, saldo_informado: c.saldo_inicial, em: c.data_inicial, saldo_calculado_hoje: c.saldo == null ? '' : Math.round(c.saldo * 100) / 100 })),
    'Configurações': Object.entries(F.config).map(([chave, valor]) => ({ chave, valor })),
  }
}
