import React, { useState } from 'react'
import { Page, Card, Table, Modal, Field, Input, Select, Badge, useStore, LISTAS } from '../components/ui.jsx'
import { brl, pct, mx, num, int } from '../lib/format.js'

const VAZIO = { sku: '', nome: '', referencia: '', publico: 'Masculino', familia: '', concentracao: 'EDP', volume_ml: 50, ficha_id: '', preco_venda: 100, outros_custos: 0, status: 'Ativo', maturacao_dias: 21, observacoes: '' }

export default function Produtos() {
  const { M, db, add, upd } = useStore()
  const [form, setForm] = useState(null)
  const [q, setQ] = useState('')
  const rows = M.produtos.filter((p) => !q || (p.nome + p.sku + p.referencia).toLowerCase().includes(q.toLowerCase()))
  const pa = (sku) => M.pa.find((x) => x.sku === sku) || {}
  const salvar = async () => {
    const { sku, ...rest } = form
    const row = Object.fromEntries(Object.entries({ sku, ...rest }).filter(([k]) => k in VAZIO))
    const ok = db.produtos.some((p) => p.sku === sku) ? await upd('produtos', sku, row) : await add('produtos', row)
    if (ok) setForm(null)
  }
  const calc = form && M.produtosMap[form.sku]
  return (
    <Page title="Produtos" sub="Base mestre. Custo por frasco = ficha técnica ÷ rendimento × volume + embalagem (mesma fórmula da aba 02 da planilha)."
      actions={<button className="primary" onClick={() => setForm({ ...VAZIO })}>+ Novo produto</button>}>
      <div className="filters"><Field label="Buscar"><Input value={q} onChange={setQ} placeholder="Nome, SKU ou referência" /></Field></div>
      <Card>
        <Table keyField="sku" rows={rows} onRow={(p) => setForm(Object.fromEntries(Object.keys(VAZIO).map((k) => [k, p[k]])))} cols={[
          { h: 'Produto', r: (p) => <><b>{p.nome}</b><div className="muted">{p.sku}</div></> }, { h: 'Referência', k: 'referencia' },
          { h: 'Conc.', k: 'concentracao' }, { h: 'Vol.', r: (p) => p.volume_ml + ' mL', n: 1 }, { h: 'Custo', r: (p) => brl(p.custo), n: 1 },
          { h: 'Preço', r: (p) => brl(p.preco_venda), n: 1 }, { h: 'MC %', r: (p) => pct(p.mc_pct), n: 1 }, { h: 'Markup', r: (p) => mx(p.markup), n: 1 },
          { h: 'Estoque', r: (p) => int(pa(p.sku).disponivel), n: 1 }, { h: 'Maceração', r: (p) => int(pa(p.sku).em_processo), n: 1 }, { h: 'Status', r: (p) => <Badge>{p.status}</Badge> },
        ]} />
      </Card>
      {form && <Modal title={calc ? form.nome : 'Novo produto'} onClose={() => setForm(null)} wide>
        <div className="form">
          <Field label="SKU"><Input value={form.sku} disabled={!!calc} onChange={(v) => setForm({ ...form, sku: v.toUpperCase() })} /></Field>
          <Field label="Nome comercial" span={2}><Input value={form.nome} onChange={(v) => setForm({ ...form, nome: v })} /></Field>
          <Field label="Fragrância de referência"><Input value={form.referencia} onChange={(v) => setForm({ ...form, referencia: v })} /></Field>
          <Field label="Público"><Select value={form.publico} onChange={(v) => setForm({ ...form, publico: v })} options={LISTAS.publico} /></Field>
          <Field label="Família olfativa"><Input value={form.familia} onChange={(v) => setForm({ ...form, familia: v })} /></Field>
          <Field label="Concentração"><Select value={form.concentracao} onChange={(v) => setForm({ ...form, concentracao: v })} options={LISTAS.conc} /></Field>
          <Field label="Volume (mL)"><Input type="number" value={form.volume_ml} onChange={(v) => setForm({ ...form, volume_ml: v })} /></Field>
          <Field label="Ficha técnica (custo padrão)" span={2}><Select value={form.ficha_id} onChange={(v) => setForm({ ...form, ficha_id: v })} placeholder="—" options={db.fichas.map((f) => ({ v: f.id, l: `${f.id} · ${f.essencia_g}/${f.galaxolide_g}/${f.base_g} g` }))} /></Field>
          <Field label="Preço praticado (R$)"><Input type="number" step="0.01" value={form.preco_venda} onChange={(v) => setForm({ ...form, preco_venda: v })} /></Field>
          <Field label="Outros custos (R$)"><Input type="number" step="0.01" value={form.outros_custos} onChange={(v) => setForm({ ...form, outros_custos: v })} /></Field>
          <Field label="Status"><Select value={form.status} onChange={(v) => setForm({ ...form, status: v })} options={LISTAS.stProduto} /></Field>
          <Field label="Maturação (dias)"><Input type="number" value={form.maturacao_dias} onChange={(v) => setForm({ ...form, maturacao_dias: v })} /></Field>
          <Field label="Observações" span={2}><Input value={form.observacoes} onChange={(v) => setForm({ ...form, observacoes: v })} /></Field>
        </div>
        {calc && <div className="grid g2 mt">
          <div className="result">
            <span>Essência ({num(calc.q_ess)} g)</span><span className="v">{brl(calc.c_ess)}</span>
            <span>Galaxolide ({num(calc.q_gal)} g)</span><span className="v">{brl(calc.c_gal)}</span>
            <span>Base ({num(calc.q_base)} g)</span><span className="v">{brl(calc.c_base)}</span>
            <span>Frasco</span><span className="v">{brl(calc.c_frasco)}</span>
            <span>Válvula · tampa · etiqueta · caixa</span><span className="v">{brl(calc.c_valv + calc.c_tampa + calc.c_etiq + calc.c_emb)}</span>
            <span>Outros / mão de obra</span><span className="v">{brl(calc.c_outros + M.P.mo_unit + M.P.outros_var)}</span>
            <span className="hl">Custo total unitário</span><span className="v hl">{brl(calc.custo)}</span>
          </div>
          <div className="result">
            <span>Preço sugerido (margem alvo {pct(M.P.margem_alvo, 0)})</span><span className="v">{brl(calc.sugerido)}</span>
            <span>Margem de contribuição</span><span className="v">{brl(calc.mc)} ({pct(calc.mc_pct)})</span>
            <span>Margem líquida estimada</span><span className="v">{pct(calc.margem_liq)}</span>
            <span>Markup (preço ÷ custo)</span><span className="v">{mx(calc.markup)}</span>
            <span>Status da ficha</span><span className="v">{calc.ficha_status}</span>
          </div>
        </div>}
        <div className="modal-foot"><button className="primary" disabled={!form.sku || !form.nome} onClick={salvar}>Salvar</button></div>
      </Modal>}
    </Page>
  )
}
