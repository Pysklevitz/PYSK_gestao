import React, { useState } from 'react'
import { Page, Card, Field, Input, Select, Table, useStore } from '../components/ui.jsx'
import { precoCalc, precoParaMargem } from '../lib/calc.js'
import { brl, pct, mx, int } from '../lib/format.js'
import { Deslizador } from '../components/gestos.jsx'

export default function Simulador() {
  const { M } = useStore()
  const [s, setS] = useState({ sku: 'PYSK-VIPBLACK-50', preco: 89.9, qtd: 50, desconto: 0, taxa: M.P.taxa_sim, imposto: M.P.imposto_venda, comissao: M.P.comissao, frete: 0, outros: 0, ajuste: 0, rateio: true, margemCustom: 0.45 })
  const p = M.produtosMap[s.sku]
  const custo = (p?.custo || 0) * (1 + Number(s.ajuste || 0))
  const r = precoCalc({ custo, preco: Number(s.preco), desconto: Number(s.desconto), taxa: Number(s.taxa), imposto: Number(s.imposto), comissao: Number(s.comissao), rateio: s.rateio ? M.rateio.total : 0 })
  const q = Number(s.qtd || 0)
  const lucroTotal = r.lucro * q - Number(s.frete || 0) - Number(s.outros || 0)
  const receita = r.liq * q
  const custosTot = (custo + r.taxas + r.impostos + r.comissao + r.rateio) * q + Number(s.frete || 0) + Number(s.outros || 0)
  const pa = M.pa.find((x) => x.sku === s.sku) || {}
  const restante = (pa.disponivel || 0) + (pa.em_processo || 0) - q
  const pct_ = (k) => <Input type="number" step="0.5" value={Math.round(Number(s[k]) * 10000) / 100} onChange={(v) => setS({ ...s, [k]: (v || 0) / 100 })} />
  const margens = [0.3, 0.4, 0.5, Number(s.margemCustom)]
  // Controles de arrastar: o preço muda a margem e a margem muda o preço (mesmas fórmulas de baixo)
  const taxas = Number(s.taxa) + Number(s.imposto) + Number(s.comissao), desc = Number(s.desconto)
  const margemMax = Math.max(10, Math.min(80, Math.floor((1 - taxas) * 100) - 5))
  const precoMin = Math.max(1, Math.floor(r.preco_min * 0.7)), precoMax = Math.max(Math.ceil(Math.max(r.preco_min * 3, Number(p?.preco_venda || 0) * 1.8, 150) / 10) * 10, Math.ceil(Number(s.preco) || 0))
  const pelaMargem = (m) => { const v = precoParaMargem({ custo, rateio: r.rateio, taxa: Number(s.taxa), imposto: Number(s.imposto), comissao: Number(s.comissao), margem: m / 100 }) / (1 - desc || 1); if (v > 0) setS({ ...s, preco: Math.round(v * 100) / 100 }) }
  const precosCen = [Number(s.preco), Number(p?.preco_venda || 100), 119.9]
  return (
    <Page title="Simulador de preços e vendas" sub="Markup = preço ÷ custo. Margem = lucro ÷ receita. Mesmas fórmulas das abas 08 e 09 da planilha.">
      <section className={'card sim-arrasta' + (r.lucro < 0 ? ' neg' : '')}>
        <div className="sim-topo"><div><span>Sobra por frasco</span><b>{brl(r.lucro)}</b></div><div><span>Vendendo {int(q)}</span><b>{brl(lucroTotal)}</b></div><p>{r.lucro < 0 ? `Abaixo do preço mínimo (${brl(r.preco_min)}): cada venda dá prejuízo.` : `${p?.nome || 'Produto'}: custo de ${brl(custo)}, preço mínimo de ${brl(r.preco_min)}.`}</p></div>
        <Deslizador rotulo="Preço de venda" valor={s.preco} min={precoMin} max={precoMax} passo={1} mostra={brl(Number(s.preco) || 0)} onChange={(v) => setS({ ...s, preco: v })} />
        <Deslizador rotulo="Margem líquida" valor={Math.round(r.margem_liq * 100)} min={0} max={margemMax} passo={1} mostra={pct(r.margem_liq, 0)} onChange={pelaMargem} />
      </section>
      <div className="grid g3">
        <Card title="Premissas">
          <div className="form" style={{ gridTemplateColumns: '1fr 1fr' }}>
            <Field label="Produto" span={2}><Select value={s.sku} onChange={(v) => setS({ ...s, sku: v })} options={M.produtos.map((x) => ({ v: x.sku, l: x.nome }))} /></Field>
            <Field label="Preço de venda (R$)"><Input type="number" step="0.01" value={s.preco} onChange={(v) => setS({ ...s, preco: v })} /></Field>
            <Field label="Quantidade"><Input type="number" value={s.qtd} onChange={(v) => setS({ ...s, qtd: v })} /></Field>
            <Field label="Desconto (%)">{pct_('desconto')}</Field>
            <Field label="Taxa de pagamento (%)">{pct_('taxa')}</Field>
            <Field label="Impostos (%)">{pct_('imposto')}</Field>
            <Field label="Comissão (%)">{pct_('comissao')}</Field>
            <Field label="Frete pago (R$ total)"><Input type="number" value={s.frete} onChange={(v) => setS({ ...s, frete: v })} /></Field>
            <Field label="Outros custos (R$ total)"><Input type="number" value={s.outros} onChange={(v) => setS({ ...s, outros: v })} /></Field>
            <Field label="Ajuste no custo (%)" hint="Cenário: essência mais cara etc.">{pct_('ajuste')}</Field>
            <Field label="Incluir rateios fixos"><Select value={s.rateio ? 'SIM' : 'NÃO'} onChange={(v) => setS({ ...s, rateio: v === 'SIM' })} options={['SIM', 'NÃO']} /></Field>
          </div>
        </Card>
        <Card title="Por unidade">
          <div className="result">
            <span>Preço de venda</span><span className="v">{brl(r.preco)}</span>
            <span>(−) Desconto</span><span className="v">{brl(r.desconto_rs)}</span>
            <span>Preço líquido</span><span className="v">{brl(r.liq)}</span>
            <span>Custo do produto</span><span className="v">{brl(r.custo)}</span>
            <span>Taxas</span><span className="v">{brl(r.taxas)}</span>
            <span>Impostos</span><span className="v">{brl(r.impostos)}</span>
            <span>Comissão</span><span className="v">{brl(r.comissao)}</span>
            <span>Rateios</span><span className="v">{brl(r.rateio)}</span>
            <span>Lucro bruto</span><span className="v">{brl(r.lucro_bruto)}</span>
            <span>Margem de contribuição</span><span className="v">{brl(r.mc)} · {pct(r.mc_pct)}</span>
            <span className="hl">Valor que sobra por unidade</span><span className="v hl">{brl(r.lucro)}</span>
            <span>Margem bruta</span><span className="v">{pct(r.margem_bruta)}</span>
            <span>Margem líquida</span><span className="v">{pct(r.margem_liq)}</span>
            <span>Markup</span><span className="v">{mx(r.markup)}</span>
            <span>Preço mínimo (lucro zero)</span><span className="v">{brl(r.preco_min)}</span>
          </div>
        </Card>
        <Card title="Total da simulação">
          <div className="answer">Se vender <b>{int(q)}</b> × {p?.nome} a <b>{brl(r.preco)}</b>, o lucro estimado é <b>{brl(lucroTotal)}</b>.</div>
          <div className="result mt">
            <span>Faturamento bruto</span><span className="v">{brl(r.preco * q)}</span>
            <span>Receita líquida</span><span className="v">{brl(receita)}</span>
            <span>Custo total dos produtos</span><span className="v">{brl(custo * q)}</span>
            <span>Taxas + impostos + comissões</span><span className="v">{brl((r.taxas + r.impostos + r.comissao) * q)}</span>
            <span>Lucro por unidade</span><span className="v">{brl(q ? lucroTotal / q : 0)}</span>
            <span>Margem</span><span className="v">{pct(receita ? lucroTotal / receita : 0)}</span>
            <span>ROI</span><span className="v">{pct(custosTot ? lucroTotal / custosTot : 0)}</span>
            <span>Estoque restante (inclui maceração)</span><span className="v" style={{ color: restante < 0 ? '#a12b2b' : '' }}>{int(restante)} frascos</span>
          </div>
        </Card>
      </div>
      <div className="grid g2">
        <Card title="Cálculo reverso — preço para a margem desejada">
          <Table rows={margens.map((m, i) => ({ m, i, preco: precoParaMargem({ custo, rateio: r.rateio, taxa: Number(s.taxa), imposto: Number(s.imposto), comissao: Number(s.comissao), margem: m }) }))} cols={[
            { h: 'Margem líquida', r: (x) => (x.i === 3 ? <Input type="number" step="1" value={Math.round(s.margemCustom * 100)} onChange={(v) => setS({ ...s, margemCustom: (v || 0) / 100 })} /> : pct(x.m, 0)) },
            { h: 'Preço necessário', r: (x) => brl(x.preco), n: 1 }, { h: 'Markup equivalente', r: (x) => mx(custo ? x.preco / custo : 0), n: 1 }, { h: 'Lucro/unid.', r: (x) => brl(x.preco * x.m), n: 1 },
            { h: 'Preço de tabela c/ desconto', r: (x) => brl(x.preco / (1 - Number(s.desconto))), n: 1 },
          ]} />
          <p className="note">Preço = (custo + rateios) ÷ (1 − taxa − impostos − comissão − margem). Última linha: digite qualquer margem.</p>
        </Card>
        <Card title="Cenários de volume × preço (lucro total)">
          <Table rows={[1, 5, 10, 20, 50, 100].map((qq) => ({ qq }))} cols={[{ h: 'Qtd', k: 'qq', n: 1 }, ...precosCen.map((pv) => ({
            h: brl(pv), n: 1, r: (x) => { const c = precoCalc({ custo, preco: pv, desconto: Number(s.desconto), taxa: Number(s.taxa), imposto: Number(s.imposto), comissao: Number(s.comissao), rateio: s.rateio ? M.rateio.total : 0 }); return <>{brl(c.lucro * x.qq)}<div className="muted">{pct(c.margem_liq)}</div></> },
          }))]} />
        </Card>
      </div>
    </Page>
  )
}
