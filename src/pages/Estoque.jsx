import React, { useState } from 'react'
import Vitrine from './Vitrine.jsx'
import { Page, Card, Table, Modal, Field, Input, Select, Badge, Tabs, useStore, LISTAS } from '../components/ui.jsx'
import { today } from '../lib/calc.js'
import { proximoId } from '../lib/db.js'
import { brl, num, int, dt } from '../lib/format.js'

export default function Estoque() {
  const { M, db, add } = useStore()
  const [bx, setBx] = useState(null)
  const [tab, setTab] = useState('Vitrine')
  const [mov, setMov] = useState(null)
  const [fc, setFc] = useState('')
  const repor = M.est.filter((e) => e.alerta !== 'OK')
  const salvarMov = async () => {
    const ok = await add('movimentos', { ...mov, quantidade: Number(mov.quantidade), custo_informado: mov.custo_informado === '' ? null : mov.custo_informado }, 'Movimentação registrada.')
    if (ok) setMov(null)
  }
  return (
    <Page title="Estoque" sub="Saldos calculados só a partir das movimentações (rastreáveis por compra e OP). Custo médio ponderado móvel."
      actions={<button className="primary" onClick={() => setMov({ data: today(), tipo: 'Perda', codigo: '', documento: '', quantidade: '', unidade: 'g', custo_informado: '', lote: '', observacao: '' })}>+ Movimentação</button>}>
      <div className="kpis">
        <div className="kpi"><span className="kpi-l">Valor em insumos</span><strong className="kpi-v">{brl(M.est.reduce((a, x) => a + x.valor, 0))}</strong></div>
        <div className="kpi"><span className="kpi-l">Produtos acabados</span><strong className="kpi-v">{int(M.pa.reduce((a, x) => a + x.disponivel, 0))} fr.</strong><span className="kpi-s">{brl(M.pa.reduce((a, x) => a + x.valor, 0))}</span></div>
        <div className="kpi"><span className="kpi-l">Em maceração</span><strong className="kpi-v">{int(M.pa.reduce((a, x) => a + x.em_processo, 0))} fr.</strong><span className="kpi-s">{brl(M.pa.reduce((a, x) => a + x.custo_processo, 0))}</span></div>
        <div className="kpi"><span className="kpi-l">Alertas de reposição</span><strong className="kpi-v">{repor.length}</strong></div>
      </div>
      <Tabs tabs={['Vitrine', 'Insumos', 'Produtos acabados', 'Movimentações', 'Reposição']} value={tab} onChange={setTab} />
      {tab === 'Vitrine' && <Vitrine M={M} />}
      {tab === 'Insumos' && <Card><Table keyField="codigo" rows={M.est} cols={[
        { h: 'Insumo', r: (e) => <><b>{e.descricao}</b><div className="muted">{e.codigo}</div></> }, { h: 'Un.', k: 'unidade' },
        { h: 'Entradas', r: (e) => num(e.entradas), n: 1 }, { h: 'Consumo', r: (e) => num(e.consumo), n: 1 }, { h: 'Perdas/aj.', r: (e) => num(e.ajustes - e.perdas), n: 1 },
        { h: 'Saldo', r: (e) => <b>{num(e.saldo)}</b>, n: 1 }, { h: 'Custo médio', r: (e) => brl(e.cmed), n: 1 }, { h: 'Últ. compra', r: (e) => brl(e.ultima), n: 1 },
        { h: 'Valor', r: (e) => brl(e.valor), n: 1 }, { h: 'Mínimo', r: (e) => num(e.estoque_minimo, 0), n: 1 }, { h: 'Alerta', r: (e) => <Badge>{e.alerta}</Badge> },
      ]} foot={['Total', '', '', '', '', '', '', '', brl(M.est.reduce((a, x) => a + x.valor, 0)), '', '']} /><p className="note">Base: estoque em mL; consumo informado em g e convertido pela densidade ({num(M.P.dens_base, 3)} g/mL — confirme em Configurações).</p></Card>}
      {tab === 'Produtos acabados' && <Card><Table keyField="sku" rows={M.pa} cols={[
        { h: 'Produto', r: (p) => <><b>{p.nome}</b><div className="muted">{p.sku}</div></> }, { h: 'Produzido', k: 'produzido', n: 1 }, { h: 'Vendido', k: 'vendido', n: 1 },
        { h: 'Uso próprio / brinde', k: 'baixas', n: 1 }, { h: 'Disponível', r: (p) => <b>{p.disponivel}</b>, n: 1 }, { h: 'Custo médio', r: (p) => brl(p.cmed), n: 1 }, { h: 'Valor', r: (p) => brl(p.valor), n: 1 },
        { h: 'Em maceração', k: 'em_processo', n: 1 }, { h: 'Custo em processo', r: (p) => brl(p.custo_processo), n: 1 }, { h: 'Situação', r: (p) => <Badge>{p.alerta}</Badge> },
      ]} />
        <div className="actions mt"><button className="secondary" onClick={() => setBx({ data: today(), sku: '', quantidade: 1, motivo: 'Uso próprio', lote: '', observacao: '' })}>+ Baixa (uso próprio, brinde, amostra, quebra)</button></div>
        {M.baixas.length > 0 && <><h4 className="mt">Baixas registradas</h4><Table keyField="id" rows={M.baixas} cols={[
          { h: 'ID', k: 'id' }, { h: 'Data', r: (b) => dt(b.data) }, { h: 'Produto', r: (b) => M.produtosMap[b.sku]?.nome }, { h: 'Qtd', k: 'quantidade', n: 1 },
          { h: 'Motivo', r: (b) => <Badge tone="gold">{b.motivo}</Badge> }, { h: 'Custo (despesa)', r: (b) => brl(b.custo), n: 1 }, { h: 'Observação', k: 'observacao' },
        ]} /><p className="note">O custo das baixas entra como despesa operacional ("consumo próprio/brindes") no lucro líquido — não é venda.</p></>}
      </Card>}
      {tab === 'Movimentações' && <Card right={<Select value={fc} onChange={(v) => setFc(v || '')} placeholder="Todos os itens" options={M.est.map((e) => ({ v: e.codigo, l: e.descricao }))} />}>
        <Table keyField="seq" rows={[...M.ledger].reverse().filter((m) => !fc || m.codigo === fc)} cols={[
          { h: '#', k: 'seq', n: 1 }, { h: 'Data', r: (m) => dt(m.data) }, { h: 'Tipo', r: (m) => <Badge tone={m.sinal > 0 ? 'ok' : 'gold'}>{m.tipo}</Badge> }, { h: 'Item', r: (m) => m.desc },
          { h: 'Documento', k: 'documento' }, { h: 'Qtd', r: (m) => `${num(m.quantidade)} ${m.unidade}`, n: 1 }, { h: 'Custo unit.', r: (m) => brl(m.custo_unit), n: 1 },
          { h: 'Valor', r: (m) => brl(m.valor_ass), n: 1 }, { h: 'Saldo após', r: (m) => `${num(m.saldo_q)} ${m.un_est}`, n: 1 }, { h: 'Lote', k: 'lote' },
        ]} /></Card>}
      {tab === 'Reposição' && <Card title="Necessidade de reposição">
        {repor.map((e) => <div key={e.codigo} className={'alert ' + (e.alerta === 'SEM SALDO' ? 'bad' : 'warn')}><span><b>{e.descricao}</b> — saldo {num(e.saldo)} {e.unidade}, mínimo {num(e.estoque_minimo, 0)}</span><span>Repor {num(e.reposicao)} {e.unidade}</span></div>)}
      </Card>}
      {bx && <Modal title="Baixa de produto acabado" onClose={() => setBx(null)}>
        <div className="form">
          <Field label="Produto" span={2}><Select value={bx.sku} placeholder="Selecione…" onChange={(v) => setBx({ ...bx, sku: v })} options={M.pa.filter((x) => x.disponivel > 0).map((x) => ({ v: x.sku, l: `${x.nome} (${x.disponivel} disp.)` }))} /></Field>
          <Field label="Quantidade"><Input type="number" min={1} value={bx.quantidade} onChange={(v) => setBx({ ...bx, quantidade: v })} /></Field>
          <Field label="Data"><Input type="date" value={bx.data} onChange={(v) => setBx({ ...bx, data: v || null })} /></Field>
          <Field label="Motivo" span={2}><Select value={bx.motivo} onChange={(v) => setBx({ ...bx, motivo: v })} options={['Uso próprio', 'Brinde', 'Amostra', 'Quebra/perda', 'Outro']} /></Field>
          <Field label="Lote"><Input value={bx.lote} onChange={(v) => setBx({ ...bx, lote: v.toUpperCase() })} /></Field>
          <Field label="Observação" span={4}><Input value={bx.observacao} onChange={(v) => setBx({ ...bx, observacao: v })} /></Field>
        </div>
        <div className="modal-foot"><button className="primary" disabled={!bx.sku || !bx.quantidade} onClick={async () => {
          if (Number(bx.quantidade) > (M.pa.find((x) => x.sku === bx.sku)?.disponivel || 0)) return
          if (await add('baixas_pa', { ...bx, id: proximoId(db.baixas_pa || [], 'id', 'B'), quantidade: Number(bx.quantidade), lote: bx.lote || null }, 'Baixa registrada.')) setBx(null)
        }}>Registrar baixa</button></div>
      </Modal>}
      {mov && <Modal title="Nova movimentação de estoque" onClose={() => setMov(null)}>
        <div className="form">
          <Field label="Tipo"><Select value={mov.tipo} onChange={(v) => setMov({ ...mov, tipo: v })} options={LISTAS.tipoMov.filter((t) => t !== 'Consumo-Produção')} /></Field>
          <Field label="Data"><Input type="date" value={mov.data} onChange={(v) => setMov({ ...mov, data: v })} /></Field>
          <Field label="Item" span={2}><Select value={mov.codigo} placeholder="Selecione…" onChange={(v) => setMov({ ...mov, codigo: v, unidade: M.est.find((e) => e.codigo === v)?.unidade || 'g' })} options={M.est.map((e) => ({ v: e.codigo, l: `${e.descricao} (saldo ${num(e.saldo)} ${e.unidade})` }))} /></Field>
          <Field label="Quantidade"><Input type="number" step="0.01" value={mov.quantidade} onChange={(v) => setMov({ ...mov, quantidade: v })} /></Field>
          <Field label="Unidade"><Select value={mov.unidade} onChange={(v) => setMov({ ...mov, unidade: v })} options={LISTAS.unid} /></Field>
          <Field label="Documento" hint={mov.tipo === 'Entrada-Compra' ? 'ID da compra (ex.: C026)' : 'Opcional'}><Input value={mov.documento} onChange={(v) => setMov({ ...mov, documento: v })} /></Field>
          {['Ajuste+', 'Saldo Inicial'].includes(mov.tipo) && <Field label="Custo unitário (R$)"><Input type="number" step="0.0001" value={mov.custo_informado} onChange={(v) => setMov({ ...mov, custo_informado: v })} /></Field>}
          <Field label="Observação" span={4}><Input value={mov.observacao} onChange={(v) => setMov({ ...mov, observacao: v })} /></Field>
        </div>
        <p className="note">Entradas de compra são criadas automaticamente ao lançar a compra (Compras e financeiro). Consumo de produção é lançado pela tela Produção.</p>
        <div className="modal-foot"><button className="primary" disabled={!mov.codigo || !mov.quantidade} onClick={salvarMov}>Registrar</button></div>
      </Modal>}
    </Page>
  )
}
