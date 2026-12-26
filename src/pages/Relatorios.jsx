import React, { useState } from 'react'
import { Page, Card, Field, Input, useStore, confirmar } from '../components/ui.jsx'
import { kpis, fluxoMensal, today } from '../lib/calc.js'
import { MODO, importarLocal, resetLocal, TABELAS } from '../lib/db.js'
import { brl, pct, num, dt } from '../lib/format.js'

const r2 = (v) => Math.round((Number(v) || 0) * 100) / 100

export default function Relatorios() {
  const { M, db, notify } = useStore()
  const [p, setP] = useState({ ini: '2026-09-01', fim: today() })
  const vendas = () => M.vendas.filter((v) => v.data >= p.ini && v.data <= p.fim)
  const planilhas = () => ({
    Vendas: vendas().map((v) => ({ ID: v.id, Pedido: v.pedido, Data: v.data, Cliente: M.clientes.find((c) => c.id === v.cliente_id)?.nome, Canal: v.canal, SKU: v.sku, Produto: M.produtosMap[v.sku]?.nome, Qtd: v.quantidade, 'Preço unit.': v.preco_unitario, Desconto: v.desconto, 'Valor total': r2(v.total), 'Forma pagto': v.forma_pagamento, Parcelas: v.parcelas, Taxa: r2(v.taxa), Frete: v.frete_vendedor, Recebido: r2(v.recebido), CPV: r2(v.cpv), Lucro: r2(v.lucro), Margem: r2(v.margem), 'Status pagto': v.status_pagamento, 'Status pedido': v.status_pedido, Lote: v.lote })),
    Estoque_Insumos: M.est.map((e) => ({ Código: e.codigo, Insumo: e.descricao, Unid: e.unidade, Entradas: r2(e.entradas), Consumo: r2(e.consumo), Saldo: r2(e.saldo), 'Custo médio': e.cmed, Valor: r2(e.valor), Mínimo: e.estoque_minimo, Alerta: e.alerta })),
    Estoque_Produtos: M.pa.map((x) => ({ SKU: x.sku, Produto: x.nome, Produzido: x.produzido, Vendido: x.vendido, 'Uso próprio/brinde': x.baixas, Disponível: x.disponivel, 'Custo médio': r2(x.cmed), 'Em maceração': x.em_processo })),
    Produtos: M.produtos.map((x) => ({ SKU: x.sku, Nome: x.nome, Concentração: x.concentracao, Volume: x.volume_ml, Custo: r2(x.custo), Preço: x.preco_venda, 'MC %': r2(x.mc_pct), Markup: r2(x.markup), Status: x.status })),
    Producao: M.ops.map((o) => ({ OP: o.id, Lote: o.lote, SKU: o.sku, Ficha: o.ficha_id, Escala: o.escala, 'Rend. mL': r2(o.rend), Planejada: o.planejada, Aprovada: o.qtd_aprovada, 'Custo total': r2(o.total), Status: o.status, 'Início maceração': o.inicio_maceracao })),
    Fluxo_DRE: fluxoMensal(M).map((m) => ({ Mês: m.label, 'Saldo inicial': r2(m.saldo_ini), Recebimentos: r2(m.receb), 'Pagto compras': r2(m.compras), Investimentos: r2(m.invest), Despesas: r2(m.desp + m.fin + m.frete), 'Saldo final': r2(m.saldo_fim), 'Fat. líquido': r2(m.fl), CPV: r2(m.cpv), 'Lucro bruto': r2(m.lb), 'Lucro líquido': r2(m.ll) })),
    Contas_Pagar: M.contas.map((c) => ({ ID: c.id, Credor: c.credor, Descrição: c.descricao, Categoria: c.categoria, Vencimento: c.vencimento, Valor: c.valor, Pagamento: c.data_pagamento, Status: c.status })),
    Baixas_PA: M.baixas.map((b) => ({ ID: b.id, Data: b.data, SKU: b.sku, Qtd: b.quantidade, Motivo: b.motivo, Custo: r2(b.custo), Lote: b.lote, Obs: b.observacao })),
    Movimentacoes: M.ledger.map((m) => ({ Seq: m.seq, Data: m.data, Tipo: m.tipo, Código: m.codigo, Documento: m.documento, Qtd: m.quantidade, Unid: m.unidade, 'Custo unit.': m.custo_unit, Valor: r2(m.valor_ass), Lote: m.lote })),
  })
  const excel = async () => {
    const XLSX = await import('xlsx')
    const wb = XLSX.utils.book_new()
    for (const [n, rows] of Object.entries(planilhas())) XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), n)
    XLSX.writeFile(wb, `PYSK_relatorio_${today()}.xlsx`)
  }
  const pdf = async (tipo) => {
    const [{ jsPDF }, { default: autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')])
    const doc = new jsPDF({ orientation: 'landscape' })
    doc.setFont('times', 'bold'); doc.setFontSize(20); doc.setTextColor(184, 150, 46); doc.text('PYSK · Maison Pysklevitz', 14, 16)
    doc.setFont('helvetica', 'normal'); doc.setFontSize(10); doc.setTextColor(60); doc.text(`${tipo} — período ${dt(p.ini)} a ${dt(p.fim)} — emitido em ${dt(today())}`, 14, 23)
    const head = { fillColor: [31, 31, 31], textColor: [217, 197, 143], fontSize: 8 }
    if (tipo === 'Resumo executivo') {
      const K = kpis(M, p)
      autoTable(doc, { startY: 30, headStyles: head, styles: { fontSize: 9 }, head: [['Indicador', 'Valor']], body: [
        ['Faturamento bruto', brl(K.bruto)], ['Descontos', brl(K.descontos)], ['Faturamento líquido', brl(K.fl)], ['CPV', brl(K.cpv)], ['Lucro bruto', brl(K.lb)],
        ['Despesas operacionais', brl(K.dop)], ['Lucro líquido', brl(K.ll)], ['Margem bruta', pct(K.margem_bruta)], ['Margem líquida', pct(K.margem_liq)], ['Markup médio', num(K.markup) + 'x'],
        ['Ticket médio', brl(K.ticket)], ['Pedidos', String(K.pedidos)], ['Investimento total', brl(K.investimento)], ['Valor do estoque', brl(K.estoque)], ['Contas a receber', brl(K.receber)],
        ['Contas a pagar', brl(K.pagar)], ['ROI', pct(K.roi)]] })
    } else {
      const rows = planilhas()[{ Vendas: 'Vendas', 'Estoque de insumos': 'Estoque_Insumos', 'Fluxo de caixa e DRE': 'Fluxo_DRE', Produção: 'Producao' }[tipo]]
      if (!rows.length) return notify('Sem dados no período.', 'erro')
      const cols = Object.keys(rows[0]).slice(0, 14)
      autoTable(doc, { startY: 30, headStyles: head, styles: { fontSize: 7 }, head: [cols], body: rows.map((r) => cols.map((c) => (typeof r[c] === 'number' ? r[c].toLocaleString('pt-BR') : r[c] ?? ''))) })
    }
    doc.save(`PYSK_${tipo.replace(/\s/g, '_')}_${today()}.pdf`)
  }
  const backup = () => {
    const blob = new Blob([JSON.stringify(db, null, 1)], { type: 'application/json' })
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `PYSK_backup_${today()}.json`; a.click()
  }
  const restaurar = (e) => {
    const f = e.target.files[0]; if (!f) return
    f.text().then((t) => { const j = JSON.parse(t); if (!Object.keys(TABELAS).every((k) => k in j)) return notify('Arquivo inválido.', 'erro'); importarLocal(j); location.reload() })
  }
  return (
    <Page title="Relatórios" sub="Exportação em Excel e PDF, backup e restauração.">
      <div className="filters">
        <Field label="De"><Input type="date" value={p.ini} onChange={(v) => setP({ ...p, ini: v })} /></Field>
        <Field label="Até"><Input type="date" value={p.fim} onChange={(v) => setP({ ...p, fim: v })} /></Field>
      </div>
      <div className="grid g2">
        <Card title="Excel">
          <p>Gera um arquivo com vendas, estoques, produtos, produção, fluxo/DRE, contas a pagar e movimentações — com os mesmos valores calculados da planilha oficial.</p>
          <button className="primary" onClick={excel}>Exportar Excel</button>
        </Card>
        <Card title="PDF">
          <div className="actions">{['Resumo executivo', 'Vendas', 'Estoque de insumos', 'Produção', 'Fluxo de caixa e DRE'].map((t) => <button key={t} className="secondary" onClick={() => pdf(t)}>{t}</button>)}</div>
        </Card>
        <Card title="Backup">
          <p>{MODO === 'supabase' ? 'O Supabase faz backup diário automático (plano pago) — este arquivo é uma cópia extra que você guarda.' : 'Modo local: os dados ficam só neste navegador. Faça backup com frequência.'}</p>
          <div className="actions"><button className="primary" onClick={backup}>Baixar backup (JSON)</button>
            {MODO === 'local' && <label className="secondary" style={{ padding: '9px 16px', border: '1px solid #b8962e', borderRadius: 8, cursor: 'pointer', fontWeight: 600 }}>Restaurar<input type="file" accept=".json" hidden onChange={restaurar} /></label>}
            {MODO === 'local' && <button className="danger" onClick={async () => { if (await confirmar('Voltar aos dados iniciais (NFs + V4)? Os lançamentos locais serão apagados.', { perigo: true, ok: 'Restaurar' })) { resetLocal(); location.reload() } }}>Restaurar dados iniciais</button>}
          </div>
        </Card>
      </div>
    </Page>
  )
}
