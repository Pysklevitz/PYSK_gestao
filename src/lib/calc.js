// =====================================================================
// Motor de cálculo — espelho das fórmulas da planilha PYSK_Gestao_Perfumaria.xlsx
// Cada função indica a aba/coluna equivalente. Alterar aqui = alterar lá.
// =====================================================================

const n = (v) => (v === null || v === undefined || v === '' || isNaN(Number(v)) ? 0 : Number(v))
export const round = (v, d = 2) => Math.round((n(v) + Number.EPSILON) * 10 ** d) / 10 ** d
export const monthIdx = (iso) => (iso ? Number(iso.slice(0, 4)) * 12 + Number(iso.slice(5, 7)) : 0)
export const today = () => new Date().toISOString().slice(0, 10)
export const addDays = (iso, d) => { const x = new Date(iso + 'T12:00:00'); x.setDate(x.getDate() + n(d)); return x.toISOString().slice(0, 10) }

export function params(db) {
  const p = {}
  for (const r of db.parametros || []) p[r.chave] = r.valor
  return {
    dens_base: n(p.dens_base) || 0.85, vol_padrao: n(p.vol_padrao) || 50, perda_padrao: n(p.perda_padrao),
    taxa_sim: n(p.taxa_sim), imposto_venda: n(p.imposto_venda), comissao: n(p.comissao), margem_alvo: n(p.margem_alvo),
    mo_unit: n(p.mo_unit), outros_var: n(p.outros_var), custo_valv: n(p.custo_valv), custo_tampa: n(p.custo_tampa),
    custo_etiq: n(p.custo_etiq), custo_emb: n(p.custo_emb), usar_acess_est: p.usar_acess_est !== false,
    deprec_rateio: !!p.deprec_rateio, prod_mensal_est: n(p.prod_mensal_est), custo_fixo_mensal: n(p.custo_fixo_mensal),
    saldo_inicial: n(p.saldo_inicial), dias_alerta: n(p.dias_alerta) || 7, meta_mensal: n(p.meta_mensal),
    borrifadas_dia: n(p.borrifadas_dia) || 6, ml_borrifada: n(p.ml_borrifada) || 0.1, dias_aviso_recompra: n(p.dias_aviso_recompra) || 15,
    caixa_reserva: p.caixa_reserva === undefined || p.caixa_reserva === null || p.caixa_reserva === '' ? 300 : n(p.caixa_reserva),
    preco_kit_1: n(p.preco_kit_1) || 129, preco_kit_2: n(p.preco_kit_2) || 119, preco_kit_3: n(p.preco_kit_3) || 109,
  }
}

// 03_COMPRAS — frete rateado (S), custo total (V), custo unitário real (W)
export function comprasCalc(db) {
  const nfs = Object.fromEntries((db.notas_fiscais || []).map((x) => [x.numero, x]))
  const somaNF = {}
  for (const c of db.compras) if (c.nf) somaNF[c.nf] = n(somaNF[c.nf]) + round(n(c.quantidade) * n(c.valor_unitario))
  return db.compras.map((c) => {
    const valor_total = round(n(c.quantidade) * n(c.valor_unitario))
    const frete = c.nf && nfs[c.nf] ? (somaNF[c.nf] ? (n(nfs[c.nf].frete) * valor_total) / somaNF[c.nf] : 0) : n(c.frete_manual)
    const custo_total = valor_total + frete + n(c.impostos_nao_recup)
    const qtd_est = n(c.quantidade) * n(c.conteudo || 1)
    return { ...c, valor_total, frete, custo_total, qtd_est, custo_unit: qtd_est ? custo_total / qtd_est : 0 }
  })
}

// 07B_MOVIMENTACOES — custo médio ponderado MÓVEL (linhas em ordem de seq)
export function razao(db, P, compras) {
  const ins = Object.fromEntries(db.insumos.map((i) => [i.codigo, i]))
  const cu = Object.fromEntries(compras.map((c) => [c.id, c.custo_unit]))
  const bal = {}
  const ENTRA = ['Entrada-Compra', 'Ajuste+', 'Saldo Inicial']
  return [...db.movimentos].sort((a, b) => n(a.seq) - n(b.seq)).map((m) => {
    const i = ins[m.codigo] || {}
    let q = n(m.quantidade)
    if (m.unidade === 'g' && i.unidade === 'mL') q = q / P.dens_base
    if (m.unidade === 'mL' && i.unidade === 'g') q = q * P.dens_base
    const sinal = ENTRA.includes(m.tipo) ? 1 : -1
    const b = bal[m.codigo] || { q: 0, v: 0 }
    let custo
    if (m.tipo === 'Entrada-Compra') custo = n(cu[m.documento])
    else if ((m.tipo === 'Ajuste+' || m.tipo === 'Saldo Inicial') && m.custo_informado != null) custo = n(m.custo_informado)
    else custo = b.q > 0 ? b.v / b.q : 0
    const valor = q * custo
    const nb = { q: b.q + sinal * q, v: b.v + sinal * valor }
    bal[m.codigo] = nb
    const classe = ['Frasco', 'Válvula', 'Tampa', 'Etiqueta', 'Embalagem'].includes(i.categoria) ? 'EMB' : 'MP'
    return { ...m, qtd_est: q, sinal, custo_unit: custo, valor, valor_ass: sinal * valor, saldo_q: nb.q, saldo_v: nb.v, classe, desc: i.descricao, un_est: i.unidade }
  })
}

// 07_ESTOQUE (insumos) — colunas F..R
export function estoqueInsumos(db, ledger, compras) {
  return db.insumos.map((i) => {
    const ms = ledger.filter((m) => m.codigo === i.codigo)
    const s = (t) => ms.filter((m) => m.tipo === t).reduce((a, m) => a + m.qtd_est, 0)
    const saldo = round(s('Saldo Inicial') + s('Entrada-Compra') - s('Consumo-Produção') - s('Perda') + s('Ajuste+') - s('Ajuste-'), 4)
    const valor = round(ms.reduce((a, m) => a + m.valor_ass, 0))
    const cs = compras.filter((c) => c.codigo === i.codigo).sort((a, b) => n(b.seq) - n(a.seq))
    const ultima = cs.length ? cs[0].custo_unit : 0
    const cmed = saldo > 0 ? valor / saldo : 0
    return {
      ...i, inicial: s('Saldo Inicial'), entradas: s('Entrada-Compra'), consumo: s('Consumo-Produção'), perdas: s('Perda'),
      ajustes: s('Ajuste+') - s('Ajuste-'), saldo, valor, cmed, ultima, custo_ficha: ultima > 0 ? ultima : cmed,
      reposicao: Math.max(0, n(i.estoque_minimo) - saldo),
      alerta: saldo <= 0 ? 'SEM SALDO' : saldo < n(i.estoque_minimo) ? 'ESTOQUE BAIXO' : 'OK',
    }
  })
}

// 05_FICHAS_TECNICAS — colunas J..AC
export function fichaCalc(f, P, est) {
  const e = Object.fromEntries(est.map((x) => [x.codigo, x]))
  const ce = n(e[f.cod_essencia]?.custo_ficha), cg = n(e['GALAX-50']?.custo_ficha), cb = n(e['BASE-BIG']?.custo_ficha)
  const massa = n(f.essencia_g) + n(f.galaxolide_g) + n(f.base_g)
  const c_ess = n(f.essencia_g) * ce, c_gal = n(f.galaxolide_g) * cg, c_base = (n(f.base_g) / P.dens_base) * cb
  const total = c_ess + c_gal + c_base
  const rend = n(f.rendimento_ml)
  const rliq = rend * (1 - P.perda_padrao)
  const frascos = Math.floor(rliq / P.vol_padrao + 1e-9)
  const lotes = Math.floor(Math.max(0, Math.min(
    n(e[f.cod_essencia]?.saldo) / n(f.essencia_g || 1), n(e['GALAX-50']?.saldo) / n(f.galaxolide_g || 1), (n(e['BASE-BIG']?.saldo) * P.dens_base) / n(f.base_g || 1))))
  return {
    ...f, massa, conf_massa: f.massa_manual_g ? Math.abs(massa - n(f.massa_manual_g)) <= 0.011 : true,
    pct_mm: massa ? n(f.essencia_g) / massa : 0, pct_pv: rend ? n(f.essencia_g) / rend : 0, galax_ativo: massa ? (n(f.galaxolide_g) * 0.5) / massa : 0,
    c_ess, c_gal, c_base, total, por_g: massa ? total / massa : 0, por_ml: rend ? total / rend : 0, por_frasco: rend ? (total / rend) * P.vol_padrao : 0,
    rliq, frascos, por_frasco_prod: frascos ? total / frascos : 0, lotes_possiveis: lotes, frascos_possiveis: lotes * frascos,
  }
}

export function rateioUnit(P, deprecMensal) {
  const fixo = P.prod_mensal_est > 0 ? P.custo_fixo_mensal / P.prod_mensal_est : 0
  const dep = P.deprec_rateio && P.prod_mensal_est > 0 ? deprecMensal / P.prod_mensal_est : 0
  return { fixo, dep, total: fixo + dep }
}

// 02_PRODUTOS — colunas I..AA
export function produtoCalc(p, fichasMap, P, est, rateio) {
  const f = fichasMap[p.ficha_id]
  const vol = n(p.volume_ml) || P.vol_padrao
  const k = f && f.rendimento_ml ? vol / n(f.rendimento_ml) : 0
  const frs = est.find((x) => x.codigo === 'FRS-' + vol)
  const c = {
    q_ess: f ? n(f.essencia_g) * k : 0, q_gal: f ? n(f.galaxolide_g) * k : 0, q_base: f ? n(f.base_g) * k : 0,
    c_ess: f ? f.c_ess * k : 0, c_gal: f ? f.c_gal * k : 0, c_base: f ? f.c_base * k : 0,
    c_frasco: n(frs?.custo_ficha), c_valv: P.custo_valv, c_tampa: P.custo_tampa, c_etiq: P.custo_etiq, c_emb: P.custo_emb, c_outros: n(p.outros_custos),
  }
  c.formula = c.c_ess + c.c_gal + c.c_base
  c.embalagem = c.c_frasco + c.c_valv + c.c_tampa + c.c_etiq + c.c_emb
  c.custo = c.formula + c.embalagem + c.c_outros + P.mo_unit + P.outros_var
  const preco = n(p.preco_venda)
  const desp = P.taxa_sim + P.imposto_venda + P.comissao
  c.sugerido = 1 - desp - P.margem_alvo > 0 ? (c.custo + rateio.total) / (1 - desp - P.margem_alvo) : 0
  c.mc = preco - c.custo - preco * desp
  c.mc_pct = preco ? c.mc / preco : 0
  c.margem_liq = preco ? (c.mc - rateio.total) / preco : 0
  c.markup = c.custo ? preco / c.custo : 0
  c.ficha_status = f?.status || ''
  return { ...p, ...c }
}

// 06_ORDENS_PRODUCAO — colunas H..AB
export function opCalc(o, fichasMap, produtosMap, ledger, P) {
  const f = fichasMap[o.ficha_id]
  const pr = produtosMap[o.sku]
  const esc = n(o.escala) || 0
  const rend = f ? n(f.rendimento_ml) * esc : 0
  const vol = n(pr?.volume_ml) || P.vol_padrao
  const planejada = Math.floor((rend * (1 - P.perda_padrao)) / vol + 1e-6)
  const ms = ledger.filter((m) => m.documento === o.id && m.tipo === 'Consumo-Produção')
  const consumo_g = ms.filter((m) => m.unidade === 'g').reduce((a, m) => a + n(m.quantidade), 0)
  const teorica = f ? (n(f.essencia_g) + n(f.galaxolide_g) + n(f.base_g)) * esc : 0
  const c_ins = ms.filter((m) => m.classe === 'MP').reduce((a, m) => a + m.valor, 0)
  const c_emb = ms.filter((m) => m.classe === 'EMB').reduce((a, m) => a + m.valor, 0)
  const aprov = o.qtd_aprovada == null || o.qtd_aprovada === '' ? null : n(o.qtd_aprovada)
  const c_acess = P.usar_acess_est ? n(aprov) * (P.custo_valv + P.custo_tampa + P.custo_etiq + P.custo_emb) : 0
  const total = c_ins + c_emb + c_acess
  // Envase parcial: cada frasco leva só a sua parte do vidro (insumos ÷ frascos previstos); o restante fica em processo
  const base_un = Math.max(planejada, aprov || 0) || 1
  const unit_ins = c_ins / base_un
  const restante = Math.max(0, planejada - (aprov || 0))
  const total_aprov = aprov > 0 ? unit_ins * aprov + c_emb + c_acess : 0
  const custo_restante = restante > 0 ? unit_ins * restante : (aprov ? 0 : c_ins)
  const mat = n(pr?.maturacao_dias) || 21
  const previsao = o.inicio_maceracao ? addDays(o.inicio_maceracao, mat) : null
  let alerta = ''
  if (!['Finalizada', 'Disponível para venda'].includes(o.status) && !o.inicio_maceracao) alerta = 'Informe o início da maceração'
  else if (o.status === 'Em maceração' && previsao && previsao <= today()) alerta = 'Maturação concluída — avaliar'
  else if (o.status === 'Finalizada' && aprov === null) alerta = 'Informe a qtd aprovada'
  return {
    ...o, produto: pr?.nome, rend, vol, planejada, consumo_g, teorica, desvio: round(consumo_g - teorica, 2),
    descartada: o.qtd_produzida != null && o.qtd_produzida !== '' ? n(o.qtd_produzida) - n(aprov) : null,
    perdas_ml: aprov === null ? null : rend - aprov * vol, c_ins, c_emb, c_acess, total,
    unit: aprov > 0 ? total_aprov / aprov : null, total_aprov, restante, custo_restante, mat, previsao, alerta, linhas: ms,
  }
}

// Gera as linhas de consumo de uma OP a partir da ficha (Módulo/escala) — usado no app
export function consumoTeorico(f, escala) {
  const k = n(escala) || 1
  return [
    { codigo: f.cod_essencia, quantidade: round(n(f.essencia_g) * k, 2), unidade: 'g' },
    { codigo: 'GALAX-50', quantidade: round(n(f.galaxolide_g) * k, 2), unidade: 'g' },
    { codigo: 'BASE-BIG', quantidade: round(n(f.base_g) * k, 2), unidade: 'g' },
  ].filter((x) => x.quantidade > 0)
}

// 07_ESTOQUE (produtos acabados) — colunas V..AF
export function estoquePA(produtos, ops, vendas, baixas = []) {
  return produtos.map((p) => {
    const os = ops.filter((o) => o.sku === p.sku)
    const produzido = os.reduce((a, o) => a + n(o.qtd_aprovada), 0)
    const vendido = vendas.filter((v) => v.sku === p.sku && v.status_pedido !== 'Cancelado').reduce((a, v) => a + n(v.quantidade), 0)
    const custo_aprov = os.filter((o) => n(o.qtd_aprovada) > 0).reduce((a, o) => a + o.total_aprov, 0)
    const cmed = produzido ? custo_aprov / produzido : 0
    const abertas = os.filter((o) => o.status !== 'Finalizada')
    const baixa = baixas.filter((b) => b.sku === p.sku).reduce((a, b) => a + n(b.quantidade), 0)
    const disp = produzido - vendido - baixa
    return {
      sku: p.sku, nome: p.nome, produzido, vendido, baixas: baixa, disponivel: disp, cmed, valor: Math.max(0, disp) * cmed,
      em_processo: abertas.reduce((a, o) => a + o.restante, 0), custo_processo: abertas.reduce((a, o) => a + o.custo_restante, 0),
      alerta: disp < 0 ? 'SALDO NEGATIVO' : disp === 0 ? 'SEM SALDO' : 'OK',
    }
  })
}

// 10_VENDAS — colunas M..AK
export function vendaCalc(v, P, formas, ops, pa) {
  const fp = formas.find((f) => f.nome === v.forma_pagamento) || {}
  const bruto = n(v.quantidade) * n(v.preco_unitario)
  const total = bruto - n(v.desconto)
  const taxa_pct = v.taxa_override != null && v.taxa_override !== '' ? n(v.taxa_override) : n(fp.taxa)
  const taxa = total * taxa_pct
  const imposto = total * P.imposto_venda
  const comissao = total * P.comissao
  const recebido = total - taxa
  let cunit
  if (v.lote) {
    const os = ops.filter((o) => o.sku === v.sku && o.lote === v.lote && n(o.qtd_aprovada) > 0)
    const q = os.reduce((a, o) => a + n(o.qtd_aprovada), 0)
    cunit = q ? os.reduce((a, o) => a + o.total_aprov, 0) / q : 0
  } else cunit = n(pa.find((x) => x.sku === v.sku)?.cmed)
  const cpv = n(v.quantidade) * cunit
  const lucro = total - taxa - imposto - comissao - n(v.frete_vendedor) - cpv
  const prevista = v.data ? addDays(v.data, n(fp.prazo_dias)) : null
  const cancel = v.status_pedido === 'Cancelado'
  const parcelas = Math.max(1, n(v.parcelas))
  const idxCaixa = cancel ? 0 : monthIdx(v.data_recebimento || prevista)
  return {
    ...v, bruto, total, taxa_pct, taxa, imposto, comissao, recebido, cpv, lucro, margem: total ? lucro / total : 0, prevista,
    saldo_receber: cancel || ['Recebido', 'Cancelado'].includes(v.status_pagamento) ? 0 : recebido,
    idxCaixa, parcelas, por_parcela: cancel ? 0 : recebido / parcelas, idxComp: monthIdx(v.data), cancel,
  }
}

// 11 — status de contas a pagar
export function contaStatus(c, P) {
  if (c.data_pagamento) return 'Pago'
  if (!c.vencimento) return 'Sem vencimento'
  const t = today()
  if (c.vencimento < t) return 'Vencido'
  const dias = (new Date(c.vencimento) - new Date(t)) / 86400000
  return dias <= P.dias_alerta ? 'Vence em breve' : 'A vencer'
}

// 04_INVESTIMENTOS
export function ativosCalc(db, compras) {
  const t = today()
  return (db.ativos || []).map((a) => {
    const c = compras.find((x) => x.id === a.compra_id) || {}
    const valor = n(c.custo_total)
    const ativo = !['Baixado', 'Vendido'].includes(a.status)
    const mensal = ativo && n(a.vida_util_meses) ? valor / n(a.vida_util_meses) : 0
    const meses = c.data ? Math.max(0, monthIdx(t) - monthIdx(c.data)) : null
    const acum = meses == null ? 0 : Math.min(valor, mensal * meses)
    return { ...a, descricao: c.descricao, quantidade: c.qtd_est, data: c.data, valor, unit: c.qtd_est ? valor / c.qtd_est : 0, mensal, meses, acum, contabil: valor - acum, idx: monthIdx(c.data) }
  })
}

// 08 / 09 — calculadora de preço (mesmas fórmulas de X17:X33)
export function precoCalc({ custo, preco, desconto = 0, taxa = 0, imposto = 0, comissao = 0, rateio = 0 }) {
  const liq = preco * (1 - desconto)
  const t = liq * taxa, i = liq * imposto, c = liq * comissao
  const lucro_bruto = liq - i - custo
  const mc = liq - custo - t - i - c
  const lucro = mc - rateio
  return {
    preco, desconto_rs: preco * desconto, liq, custo, taxas: t, impostos: i, comissao: c, rateio, lucro_bruto, mc,
    mc_pct: liq ? mc / liq : 0, lucro, margem_bruta: liq ? lucro_bruto / liq : 0, margem_liq: liq ? lucro / liq : 0,
    markup: custo ? preco / custo : 0, preco_min: (1 - desconto) * (1 - taxa - imposto - comissao) > 0 ? (custo + rateio) / ((1 - desconto) * (1 - taxa - imposto - comissao)) : 0,
  }
}
export function precoParaMargem({ custo, rateio = 0, taxa = 0, imposto = 0, comissao = 0, margem }) {
  const d = 1 - taxa - imposto - comissao - margem
  return d > 0 ? (custo + rateio) / d : 0
}

// Monta todo o modelo de uma vez (usado por todas as telas)
export function modelo(db) {
  const P = params(db)
  const compras = comprasCalc(db)
  const ledger = razao(db, P, compras)
  const est = estoqueInsumos(db, ledger, compras)
  const fichas = (db.fichas || []).map((f) => fichaCalc(f, P, est))
  const fichasMap = Object.fromEntries(fichas.map((f) => [f.id, f]))
  const ativos = ativosCalc(db, compras)
  const deprecMensal = ativos.reduce((a, x) => a + x.mensal, 0)
  const rateio = rateioUnit(P, deprecMensal)
  const produtos = db.produtos.map((p) => produtoCalc(p, fichasMap, P, est, rateio))
  const produtosMap = Object.fromEntries(produtos.map((p) => [p.sku, p]))
  const ops = db.ordens_producao.map((o) => opCalc(o, fichasMap, produtosMap, ledger, P))
  const pa = estoquePA(produtos, ops, db.vendas, db.baixas_pa || [])
  // Baixas de produto acabado (uso próprio, brinde…): custo vira despesa operacional
  const baixas = (db.baixas_pa || []).map((b) => {
    let cu
    if (b.lote) { const os = ops.filter((o) => o.sku === b.sku && o.lote === b.lote && n(o.qtd_aprovada) > 0); const q = os.reduce((a, o) => a + n(o.qtd_aprovada), 0); cu = q ? os.reduce((a, o) => a + o.total_aprov, 0) / q : 0 }
    else cu = n(pa.find((x) => x.sku === b.sku)?.cmed)
    return { ...b, custo_unit: cu, custo: cu * n(b.quantidade), idx: monthIdx(b.data) }
  })
  const vendas = db.vendas.map((v) => vendaCalc(v, P, db.formas_pagamento || [], ops, pa))
  const contas = (db.contas_pagar || []).map((c) => ({ ...c, status: contaStatus(c, P), saldo: c.data_pagamento ? 0 : n(c.valor), idx: c.data_pagamento ? monthIdx(c.data_pagamento) : monthIdx(c.vencimento) }))
  return { P, compras, ledger, est, fichas, fichasMap, ativos, deprecMensal, rateio, produtos, produtosMap, ops, pa, vendas, contas, baixas, clientes: db.clientes || [], fornecedores: db.fornecedores || [], fins: db.fim_perfume || [], caixaMov: db.caixa_movimentos || [] }
}

// 01_DASHBOARD + 12_FLUXO_CAIXA (DRE)
export function kpis(M, { ini = '0000-01-01', fim = '9999-12-31', sku = '', publico = '', status = '' } = {}) {
  const vs = M.vendas.filter((v) => v.data >= ini && v.data <= fim && (!sku || v.sku === sku) &&
    (!publico || M.produtosMap[v.sku]?.publico === publico) && (status ? v.status_pedido === status : !v.cancel))
  const s = (k) => vs.reduce((a, v) => a + n(v[k]), 0)
  const inv = M.compras.reduce((a, c) => a + c.custo_total, 0)
  const equip = M.compras.filter((c) => c.tipo === 'Equipamento').reduce((a, c) => a + c.custo_total, 0)
  const fl = s('total'), cpv = s('cpv'), imp = s('imposto')
  const lb = fl - imp - cpv
  const fimDep = Math.min(monthIdx(fim > today() ? today() : fim), monthIdx(today()))
  const iniIdx = monthIdx(ini === '0000-01-01' ? '2000-01-01' : ini)
  let dep = 0
  for (const a of M.ativos) for (let m = Math.max(a.idx, iniIdx); a.idx && m <= fimDep; m++) if (m < a.idx + n(a.vida_util_meses)) dep += a.mensal
  const despFix = M.contas.filter((c) => c.categoria === 'Despesa operacional' && c.competencia >= ini && c.competencia <= fim).reduce((a, c) => a + n(c.valor), 0)
  const despFin = M.contas.filter((c) => c.categoria === 'Despesa financeira' && c.competencia >= ini && c.competencia <= fim).reduce((a, c) => a + n(c.valor), 0)
  const consumoProprio = M.baixas.filter((b) => (!sku || b.sku === sku) && (!b.data || (b.data >= ini && b.data <= fim))).reduce((a, b) => a + b.custo, 0)
  const dop = s('taxa') + s('comissao') + s('frete_vendedor') + despFix + dep + consumoProprio
  const ll = lb - dop - despFin
  const pedidos = new Set(vs.map((v) => v.pedido || v.id)).size   // pedidos distintos (um pedido pode ter vários perfumes)
  const mcPct = fl ? (fl - imp - cpv - s('taxa') - s('comissao') - s('frete_vendedor')) / fl : 0
  const insumos = M.est.reduce((a, x) => a + x.valor, 0)
  const paVal = M.pa.reduce((a, x) => a + x.valor, 0)
  const proc = M.pa.reduce((a, x) => a + x.custo_processo, 0)
  return {
    investimento: inv, equipamentos: equip, materias: inv - equip, estoque: insumos + paVal + proc, estoque_insumos: insumos, estoque_processo: proc,
    produzidos: M.pa.reduce((a, x) => a + x.produzido, 0), vendidos: s('quantidade'), disponivel: M.pa.reduce((a, x) => a + x.disponivel, 0),
    em_processo: M.pa.reduce((a, x) => a + x.em_processo, 0), bruto: s('bruto'), descontos: s('desconto'), fl, cpv, lb, dop, ll,
    margem_bruta: fl ? lb / fl : 0, margem_liq: fl ? ll / fl : 0, markup: cpv ? fl / cpv : 0, ticket: pedidos ? fl / pedidos : 0, pedidos,
    receber: M.vendas.reduce((a, v) => a + v.saldo_receber, 0), pagar: M.contas.reduce((a, c) => a + c.saldo, 0),
    consumo_proprio: consumoProprio, baixas_qtd: M.baixas.reduce((a, b) => a + n(b.quantidade), 0),
    pe: mcPct > 0 ? (M.P.custo_fixo_mensal + M.deprecMensal) / mcPct : 0, roi: inv ? ll / inv : 0, vendasFiltradas: vs,
  }
}

export function fluxoMensal(M, inicioISO = '2026-09-01', meses = 16) {
  const out = []
  let saldo = M.P.saldo_inicial
  let acum = 0
  for (let k = 0; k < meses; k++) {
    const d = new Date(inicioISO + 'T12:00:00'); d.setMonth(d.getMonth() + k)
    const idx = d.getFullYear() * 12 + d.getMonth() + 1
    const receb = M.vendas.reduce((a, v) => a + (v.idxCaixa > 0 && v.idxCaixa <= idx && v.idxCaixa + v.parcelas > idx ? v.por_parcela : 0), 0)
    const pag = (cats) => M.contas.filter((c) => c.idx === idx && cats.includes(c.categoria)).reduce((a, c) => a + n(c.valor), 0)
    const compras = pag(['Matéria-prima', 'Embalagem']), invest = pag(['Equipamento']), desp = pag(['Despesa operacional']), fin = pag(['Despesa financeira'])
    const vm = M.vendas.filter((v) => v.idxComp === idx && !v.cancel)
    const frete = vm.reduce((a, v) => a + n(v.frete_vendedor), 0)
    const saidas = compras + invest + desp + fin + frete
    const mes = receb - saidas
    const ini = saldo; saldo += mes; acum += mes
    const sv = (k2) => vm.reduce((a, v) => a + n(v[k2]), 0)
    let dep = 0
    for (const a of M.ativos) if (a.idx && a.idx <= idx && a.idx + n(a.vida_util_meses) > idx) dep += a.mensal
    const despComp = M.contas.filter((c) => c.categoria === 'Despesa operacional' && monthIdx(c.competencia) === idx).reduce((a, c) => a + n(c.valor), 0)
    const finComp = M.contas.filter((c) => c.categoria === 'Despesa financeira' && monthIdx(c.competencia) === idx).reduce((a, c) => a + n(c.valor), 0)
    const fl = sv('total'), lb = fl - sv('imposto') - sv('cpv')
    const cprop = M.baixas.filter((b) => b.idx === idx).reduce((a, b) => a + b.custo, 0)
    const ll = lb - sv('taxa') - sv('comissao') - sv('frete_vendedor') - despComp - dep - finComp - cprop
    out.push({ idx, label: `${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getFullYear()).slice(2)}`, saldo_ini: ini, receb, compras, invest, desp, fin, frete, saidas, mes, saldo_fim: saldo, acum,
      rb: sv('bruto'), descontos: sv('desconto'), fl, impostos: sv('imposto'), cpv: sv('cpv'), lb, taxas: sv('taxa'), comissoes: sv('comissao'), dep, desp_comp: despComp, consumo_proprio: cprop, ll })
  }
  return out
}

// Recompra: estimativa de quantos dias de perfume cada cliente ainda tem
// Regra: consumo diário = borrifadas/dia × mL por borrifada. Compras somam ao "estoque" do cliente;
// o consumo corre continuamente desde a primeira compra (cliente reveza entre os frascos).
// Recompra: simula, dia a dia, o consumo de cada frasco do cliente.
// O cliente usa mlDia por dia, dividido igualmente entre os frascos que estão em uso naquele dia (revezamento).
// Frascos marcados como "acabou" param na data informada; o histórico real x previsto ajusta o ritmo do cliente.
export function recompra(M, hoje = today()) {
  const P = M.P
  const mlBase = P.borrifadas_dia * P.ml_borrifada
  const dias = (a, b) => Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 86400000)
  const fins = M.fins || []
  const porCliente = {}
  for (const v of M.vendas) {
    if (v.cancel || !v.data || !v.cliente_id) continue
    ;(porCliente[v.cliente_id] = porCliente[v.cliente_id] || []).push(v)
  }
  const nomeP = (sku) => M.produtosMap[sku]?.nome || sku
  return Object.entries(porCliente).map(([cid, vs]) => {
    const cli = M.clientes.find((c) => c.id === cid) || { id: cid, nome: cid }
    vs.sort((a, b) => a.data.localeCompare(b.data) || String(a.id).localeCompare(String(b.id)))
    // histórico real x previsto deste cliente
    const hist = fins.filter((f) => f.cliente_id === cid && n(f.dias_reais) > 0 && n(f.dias_projetados) > 0)
    const somaProj = hist.reduce((a, f) => a + n(f.dias_projetados), 0), somaReal = hist.reduce((a, f) => a + n(f.dias_reais), 0)
    const fator = hist.length ? somaProj / somaReal : 1              // >1 = usa mais rápido que o previsto
    const mlDia = mlBase * fator
    // um registro por frasco
    const un = []
    for (const v of vs) {
      const fv = fins.filter((f) => f.venda_id === v.id).sort((a, b) => String(a.data_fim).localeCompare(String(b.data_fim)))
      const ml = n(M.produtosMap[v.sku]?.volume_ml) || P.vol_padrao
      for (let k = 0; k < Math.max(1, n(v.quantidade)); k++) {
        const f = fv[k] || null
        un.push({ key: `${v.id}#${k}`, venda: v, venda_id: v.id, pedido: v.pedido, sku: v.sku, nome: nomeP(v.sku), data: v.data, ml, rest: ml,
          preco: n(v.quantidade) ? v.total / n(v.quantidade) : v.total, fim_real: f ? f.data_fim : null, registro: f, fimEst: null, restHoje: null })
      }
    }
    // simulação
    const inicio = un[0].data
    const limite = addDays(hoje > un[un.length - 1].data ? hoje : un[un.length - 1].data, 3000)
    let d = inicio
    for (let g = 0; g < 6000 && d <= limite; g++) {
      if (d === hoje) un.forEach((u) => { u.restHoje = u.data > hoje ? null : u.fim_real && u.fim_real <= hoje ? 0 : Math.max(0, u.rest) })
      const ativos = un.filter((u) => u.data <= d && (u.fim_real ? d < u.fim_real : u.rest > 0))
      const pend = un.some((u) => !u.fim_real && (u.rest > 0 || u.data > d))
      if (!pend && d >= hoje) break
      if (ativos.length) {
        const parte = mlDia / ativos.length
        for (const u of ativos) { u.rest -= parte; if (!u.fim_real && u.rest <= 1e-9 && !u.fimEst) u.fimEst = addDays(d, 1) }
      }
      d = addDays(d, 1)
    }
    if (inicio > hoje) un.forEach((u) => { u.restHoje = null })
    for (const u of un) {
      if (u.restHoje == null) u.restHoje = u.data <= hoje ? 0 : u.ml
      u.fim = u.fim_real || u.fimEst || limite
      u.diasPrevistos = u.registro ? n(u.registro.dias_projetados) : dias(u.data, u.fimEst || limite)
      u.diasReais = u.fim_real ? dias(u.data, u.fim_real) : null
      u.diasSozinho = mlDia > 0 ? Math.ceil(u.ml / mlDia) : 0              // se usar só este frasco
      u.fimSozinho = addDays(u.data, u.diasSozinho)
      u.diasRestantes = u.fim_real ? null : dias(hoje, u.fim)
      u.status = u.fim_real ? 'Acabou (informado)' : u.diasRestantes <= 0 ? 'Já deve ter acabado' : u.diasRestantes <= P.dias_aviso_recompra ? 'Acaba em breve' : u.diasRestantes <= P.dias_aviso_recompra * 2 ? 'Atenção' : 'Com perfume'
    }
    const abertos = un.filter((u) => !u.fim_real)
    let diasRestantes, fim, proximos, status, todosFim = null
    if (abertos.length) {
      const menor = Math.min(...abertos.map((u) => u.diasRestantes))
      proximos = abertos.filter((u) => u.diasRestantes === menor)
      diasRestantes = menor; fim = proximos[0].fim
      todosFim = abertos.map((u) => u.fim).sort().pop()
      status = proximos[0].status
    } else {
      fim = un.map((u) => u.fim_real).sort().pop()
      diasRestantes = dias(hoje, fim); proximos = un.filter((u) => u.fim_real === fim)
      status = 'Avisou que acabou'
    }
    const ultimaData = vs[vs.length - 1].data
    const ultimos = [...new Set(proximos.map((u) => u.nome))]
    return { cliente: cli, ultimaCompra: ultimaData, frascos: un.length, mlTotal: un.reduce((a, u) => a + u.ml, 0),
      restante: abertos.reduce((a, u) => a + u.restHoje, 0), diasRestantes, fim, todosFim, ultimos, todos: [...new Set(un.map((u) => u.nome))], status,
      unidades: un, fator, historico: hist.length, mlDia,
      pedidos: new Set(vs.map((v) => v.pedido || v.id)).size, total: vs.reduce((a, v) => a + v.total, 0), generico: cid === 'CLI-0001' }
  }).sort((a, b) => a.diasRestantes - b.diasRestantes)
}


// ---------- Caixa da empresa ----------
// Começa no último "Saldo inicial" informado. Depois dele entram, sozinhos:
//  + vendas recebidas (valor líquido de taxa; parceladas entram parcela a parcela, uma por mês)
//  − contas pagas (compras, despesas) pela data de pagamento   − frete pago pelo vendedor
// e os lançamentos manuais: aporte do sócio, retirada (salário), entradas/saídas avulsas e ajustes.
export const CAIXA_TIPOS = {
  'Saldo inicial': 1, 'Aporte do sócio': 1, 'Entrada avulsa': 1, 'Ajuste (+)': 1,
  'Retirada (salário)': -1, 'Saída avulsa': -1, 'Ajuste (−)': -1,
}
const addMeses = (iso, k) => { const d = new Date(iso + 'T12:00:00'); d.setMonth(d.getMonth() + k); return d.toISOString().slice(0, 10) }
export function caixa(M, hoje = today()) {
  const mov = M.caixaMov || []
  const inicial = [...mov].filter((m) => m.tipo === 'Saldo inicial').sort((a, b) => String(b.data).localeCompare(String(a.data)) || String(b.id).localeCompare(String(a.id)))[0]
  if (!inicial) return { iniciado: false, linhas: [], saldo: 0 }
  const ini = inicial.data
  const L = []
  for (const m of mov) {
    if (m.data < ini || (m.tipo === 'Saldo inicial' && m.id !== inicial.id)) continue
    L.push({ id: m.id, data: m.data, tipo: m.tipo, desc: m.descricao || '', valor: (CAIXA_TIPOS[m.tipo] || 1) * n(m.valor), manual: true, ordem: m.tipo === 'Saldo inicial' ? 0 : 2 })
  }
  const nomeCli = (id) => M.clientes.find((c) => c.id === id)?.nome || ''
  for (const v of M.vendas) {
    if (v.cancel) continue
    if (n(v.frete_vendedor) > 0 && v.data >= ini && v.data <= hoje) L.push({ id: 'F-' + v.id, data: v.data, tipo: 'Frete de venda', desc: `${v.pedido || v.id} · ${nomeCli(v.cliente_id)}`, valor: -n(v.frete_vendedor), ordem: 1 })
    if (v.status_pagamento !== 'Recebido') continue
    const base = v.data_recebimento || v.data
    if (!base) continue
    const np = Math.max(1, n(v.parcelas))
    for (let k = 0; k < np; k++) {
      const d = addMeses(base, k)
      if (d < ini || d > hoje) continue
      L.push({ id: `V-${v.id}-${k}`, data: d, tipo: 'Venda recebida', desc: `${v.pedido || v.id} · ${M.produtosMap[v.sku]?.nome || v.sku}${nomeCli(v.cliente_id) ? ' · ' + nomeCli(v.cliente_id) : ''}${np > 1 ? ` · parcela ${k + 1}/${np}` : ''}`, valor: v.recebido / np, ordem: 1 })
    }
  }
  for (const c of M.contas) {
    if (!c.data_pagamento || c.data_pagamento < ini || c.data_pagamento > hoje) continue
    L.push({ id: 'C-' + c.id, data: c.data_pagamento, tipo: c.categoria === 'Equipamento' ? 'Compra de equipamento' : c.categoria === 'Despesa operacional' || c.categoria === 'Despesa financeira' ? 'Despesa paga' : 'Compra de material', desc: `${c.credor || ''}${c.descricao ? ' · ' + c.descricao : ''}${c.parcela && c.parcela !== '1/1' ? ' · ' + c.parcela : ''}`, valor: -n(c.valor), ordem: 1 })
  }
  L.sort((a, b) => a.data.localeCompare(b.data) || a.ordem - b.ordem || String(a.id).localeCompare(String(b.id)))
  let s = 0
  for (const l of L) { s += l.valor; l.saldo = s }
  const saldo = s
  const mes = hoje.slice(0, 7)
  const doMes = L.filter((l) => l.data.startsWith(mes) && l.tipo !== 'Saldo inicial')
  const soma = (f) => doMes.filter(f).reduce((a, l) => a + l.valor, 0)
  const em30 = addDays(hoje, 30)
  const aPagar = M.contas.filter((c) => !c.data_pagamento && (!c.vencimento || c.vencimento <= em30))
  const comprometido = aPagar.reduce((a, c) => a + n(c.valor), 0)
  const aReceber = M.vendas.reduce((a, v) => a + v.saldo_receber, 0)
  const reserva = M.P.caixa_reserva
  const lucroMes = M.vendas.filter((v) => !v.cancel && v.data?.startsWith(mes)).reduce((a, v) => a + v.lucro, 0)
  const retiradoMes = -soma((l) => l.tipo === 'Retirada (salário)')
  return {
    iniciado: true, inicio: ini, saldoInicial: n(inicial.valor), linhas: L.reverse(), saldo,
    entradasMes: soma((l) => l.valor > 0), saidasMes: -soma((l) => l.valor < 0 && l.tipo !== 'Retirada (salário)'), retiradoMes,
    comprometido, aPagar, aReceber, reserva, lucroMes,
    disponivel: Math.max(0, saldo - comprometido - reserva),
  }
}
