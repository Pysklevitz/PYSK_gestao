import React, { useState } from 'react'
import { Page, Card, Table, Modal, Field, Input, Badge, Tabs, useStore, confirmar } from '../components/ui.jsx'
import { recompra } from '../lib/calc.js'
import { proximoId } from '../lib/db.js'
import { today } from '../lib/calc.js'
import { brl, dt, int } from '../lib/format.js'
import { NovaVenda } from './Vendas.jsx'

export default function Clientes() {
  const { M, db, add, upd } = useStore()
  const [form, setForm] = useState(null)
  const [sel, setSel] = useState(null)
  const [tab, setTab] = useState('Recompra')
  const [venda, setVenda] = useState(null)
  const stats = (id) => {
    const vs = M.vendas.filter((v) => v.cliente_id === id && !v.cancel)
    return { pedidos: new Set(vs.map((v) => v.pedido)).size, total: vs.reduce((a, v) => a + v.total, 0), aberto: vs.reduce((a, v) => a + v.saldo_receber, 0), ultima: vs.map((v) => v.data).sort().pop() }
  }
  const salvar = async () => {
    const ok = form.id ? await upd('clientes', form.id, { nome: form.nome, telefone: form.telefone, email: form.email, cidade: form.cidade, observacoes: form.observacoes })
      : await add('clientes', { ...form, id: proximoId(db.clientes, 'id', 'CLI-') })
    if (ok) setForm(null)
  }
  const pedidos = Object.values(M.vendas.reduce((acc, v) => {
    const p = acc[v.pedido] || (acc[v.pedido] = { pedido: v.pedido, data: v.data, cliente_id: v.cliente_id, itens: 0, total: 0, receber: 0, pag: v.status_pagamento, ped: v.status_pedido })
    p.itens += v.quantidade; p.total += v.cancel ? 0 : v.total; p.receber += v.saldo_receber; return acc
  }, {})).sort((a, b) => (b.data || '').localeCompare(a.data || ''))
  const cli = Object.fromEntries(M.clientes.map((c) => [c.id, c.nome]))
  return (
    <Page title="Clientes e pedidos" sub="Cadastro de clientes, histórico de compras, pagamentos e status de entrega."
      actions={<button className="primary" onClick={() => setForm({ nome: '', telefone: '', email: '', cidade: '', observacoes: '' })}>+ Novo cliente</button>}>
      <Tabs tabs={['Recompra', 'Clientes', 'Pedidos']} value={tab} onChange={setTab} />
      {tab === 'Recompra' && <Recompra M={M} onCliente={setSel} />}
      {tab === 'Clientes' && <>
      <Card title="Clientes">
        <Table keyField="id" rows={M.clientes} onRow={setSel} cols={[
          { h: 'Cliente', r: (c) => <b>{c.nome}</b> }, { h: 'Telefone', k: 'telefone' }, { h: 'Cidade', k: 'cidade' },
          { h: 'Pedidos', r: (c) => int(stats(c.id).pedidos), n: 1 }, { h: 'Total comprado', r: (c) => brl(stats(c.id).total), n: 1 },
          { h: 'Em aberto', r: (c) => brl(stats(c.id).aberto), n: 1 }, { h: 'Última compra', r: (c) => dt(stats(c.id).ultima) },
        ]} />
      </Card>
      </>}
      {tab === 'Pedidos' && <>
      <Card title="Pedidos">
        <Table keyField="pedido" rows={pedidos} cols={[
          { h: 'Pedido', k: 'pedido' }, { h: 'Data', r: (p) => dt(p.data) }, { h: 'Cliente', r: (p) => cli[p.cliente_id] }, { h: 'Frascos', k: 'itens', n: 1 },
          { h: 'Total', r: (p) => brl(p.total), n: 1 }, { h: 'A receber', r: (p) => brl(p.receber), n: 1 }, { h: 'Pagamento', r: (p) => <Badge>{p.pag}</Badge> }, { h: 'Entrega', r: (p) => <Badge>{p.ped}</Badge> },
        ]} />
      </Card>
      </>}
      {form && <Modal title={form.id ? 'Editar cliente' : 'Novo cliente'} onClose={() => setForm(null)}>
        <div className="form">
          <Field label="Nome" span={2}><Input value={form.nome} onChange={(v) => setForm({ ...form, nome: v })} /></Field>
          <Field label="Telefone / WhatsApp"><Input value={form.telefone} onChange={(v) => setForm({ ...form, telefone: v })} /></Field>
          <Field label="E-mail"><Input value={form.email} onChange={(v) => setForm({ ...form, email: v })} /></Field>
          <Field label="Cidade"><Input value={form.cidade} onChange={(v) => setForm({ ...form, cidade: v })} /></Field>
          <Field label="Observações" span={3}><Input value={form.observacoes} onChange={(v) => setForm({ ...form, observacoes: v })} /></Field>
        </div>
        <div className="modal-foot"><button className="primary" disabled={!form.nome} onClick={salvar}>Salvar</button></div>
      </Modal>}
      {sel && <Modal title={sel.nome} onClose={() => setSel(null)} wide>
        <div className="actions" style={{ marginBottom: 12 }}><button className="secondary" onClick={() => { setForm(sel); setSel(null) }}>Editar cadastro</button><button className="primary" onClick={() => { setVenda(sel.id); setSel(null) }}>+ Venda para este cliente</button></div>
        <FrascosCliente M={M} cliente={sel} />
      </Modal>}
      {venda && <NovaVenda clienteId={venda} onClose={() => setVenda(null)} />}
    </Page>
  )
}

const TOM = { 'Avisou que acabou': 'bad', 'Acabou (informado)': '', 'Já deve ter acabado': 'bad', 'Acaba em breve': 'warn', 'Atenção': 'gold', 'Com perfume': 'ok' }
function whats(r) {
  const tel = String(r.cliente.telefone || '').replace(/\D/g, '')
  if (!tel) return null
  const num = tel.startsWith('55') ? tel : '55' + tel
  const primeiro = (r.cliente.nome || '').split(' ')[0]
  const perf = r.ultimos.map((x) => x.replace(/ (M|F)$/, '')).join(', ')
  const msg = r.status === 'Avisou que acabou'
    ? `Oi ${primeiro}, tudo bem? Aqui é da PYSK. Vi que seu ${perf} acabou. Quer que eu separe outro para você? Tenho kits com desconto.`
    : r.diasRestantes <= 0
    ? `Oi ${primeiro}, tudo bem? Aqui é da PYSK. Pelo meu controle, seu ${perf} já deve ter acabado. Quer que eu separe outro para você? Tenho kits com desconto.`
    : `Oi ${primeiro}, tudo bem? Aqui é da PYSK. Pelo meu controle, seu ${perf} deve durar mais uns ${r.diasRestantes} dias. Quer que eu já separe o próximo? Tenho kits com desconto.`
  return `https://wa.me/${num}?text=${encodeURIComponent(msg)}`
}
function Recompra({ M, onCliente }) {
  const lista = recompra(M)
  const reais = lista.filter((r) => !r.generico)
  const P = M.P
  const cont = (st) => reais.filter((r) => r.status === st).length
  const fins = (M.fins || []).filter((f) => n(f.dias_reais) > 0 && n(f.dias_projetados) > 0)
  const ritmo = fins.length ? fins.reduce((a, f) => a + n(f.dias_projetados), 0) / fins.reduce((a, f) => a + n(f.dias_reais), 0) : null
  return (<>
    <div className="kpis">
      <div className="kpi"><span className="kpi-l">Já devem ter acabado</span><strong className="kpi-v">{cont('Já deve ter acabado') + cont('Avisou que acabou')}</strong><span className="kpi-s">chamar agora</span></div>
      <div className="kpi"><span className="kpi-l">Acabam em até {P.dias_aviso_recompra} dias</span><strong className="kpi-v">{cont('Acaba em breve')}</strong><span className="kpi-s">oferecer reposição</span></div>
      <div className="kpi"><span className="kpi-l">Acabam em até {P.dias_aviso_recompra * 2} dias</span><strong className="kpi-v">{cont('Atenção')}</strong><span className="kpi-s">preparar contato</span></div>
      <div className="kpi"><span className="kpi-l">Consumo considerado</span><strong className="kpi-v">{int(P.borrifadas_dia)} borrif./dia</strong><span className="kpi-s">{String(P.ml_borrifada).replace('.', ',')} mL cada · 50 mL ≈ {int(50 / (P.borrifadas_dia * P.ml_borrifada))} dias</span></div>
      <div className="kpi"><span className="kpi-l">Real x previsto</span><strong className="kpi-v">{ritmo ? pctDur(ritmo) : '—'}</strong><span className="kpi-s">{fins.length ? `duração real média · ${fins.length} frasco(s) informados` : 'marque "Acabou" na ficha do cliente'}</span></div>
    </div>
    <Card title="Previsão de recompra por cliente">
      <Table keyField="ultimaCompra" rows={reais} onRow={(r) => onCliente(r.cliente)} empty="Nenhuma venda com cliente cadastrado ainda. Cadastre o cliente na venda para acompanhar a recompra." cols={[
        { h: 'Cliente', r: (r) => <><b>{r.cliente.nome}</b><div className="muted">{r.cliente.telefone || 'sem telefone'}</div></> },
        { h: 'Próximo a acabar', r: (r) => <><b>{r.ultimos.join(', ')}</b><div className="muted">última compra {dt(r.ultimaCompra)}</div></> },
        { h: 'Frascos', r: (r) => <>{int(r.frascos)}{r.historico ? <div className="muted">ritmo {pctx(r.fator)}</div> : null}</>, n: 1 },
        { h: 'Restante estimado', r: (r) => `${int(r.restante)} mL`, n: 1 },
        { h: 'Dias restantes', r: (r) => r.diasRestantes < 0 ? <><b>0</b><div className="muted">acabou há {int(-r.diasRestantes)} dias</div></> : <b>{int(r.diasRestantes)}</b>, n: 1 },
        { h: 'Acaba / acabou em', r: (r) => <>{dt(r.fim)}{r.todosFim && r.todosFim !== r.fim ? <div className="muted">todos: {dt(r.todosFim)}</div> : null}</> },
        { h: 'Situação', r: (r) => <Badge tone={TOM[r.status]}>{r.status}</Badge> },
        { h: '', r: (r) => { const w = whats(r); return w ? <a className="secondary small btn-link" href={w} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()}>WhatsApp</a> : <span className="muted">cadastre o telefone</span> } },
      ]} />
      <p className="note">Estimativa: o cliente usa {int(P.borrifadas_dia)} borrifadas por dia de {String(P.ml_borrifada).replace('.', ',')} mL ({String((P.borrifadas_dia * P.ml_borrifada).toFixed(2)).replace('.', ',')} mL/dia) e reveza entre os frascos que comprou. Quem usa outros perfumes no dia a dia vai demorar mais — use como lembrete, não como certeza. Ajuste os valores em Configurações (borrifadas_dia, ml_borrifada, dias_aviso_recompra).</p>
      <p className="note">Clique no cliente para ver a previsão de cada perfume e marcar quando ele avisar que acabou. Com esse histórico, a previsão daquele cliente passa a usar o ritmo real dele.</p>
      {lista.some((r) => r.generico) && <p className="note">Vendas lançadas como "Não informado" ficam fora deste painel, porque misturam vários clientes.</p>}
    </Card>
    {fins.length > 0 && <Card title="Histórico: quanto durou na prática">
      <Table keyField="id" rows={[...fins].sort((a, b) => String(b.data_fim).localeCompare(String(a.data_fim)))} cols={[
        { h: 'Cliente', r: (f) => M.clientes.find((c) => c.id === f.cliente_id)?.nome || f.cliente_id },
        { h: 'Perfume', r: (f) => M.produtosMap[f.sku]?.nome || f.sku }, { h: 'Comprou', r: (f) => dt(f.data_compra) }, { h: 'Acabou', r: (f) => dt(f.data_fim) },
        { h: 'Previsto', r: (f) => `${int(f.dias_projetados)} dias`, n: 1 }, { h: 'Real', r: (f) => <b>{int(f.dias_reais)} dias</b>, n: 1 },
        { h: 'Real / previsto', r: (f) => <Badge tone={f.dias_reais < f.dias_projetados * 0.8 ? 'warn' : f.dias_reais > f.dias_projetados * 1.2 ? 'ok' : ''}>{pctDur(f.dias_projetados / f.dias_reais)}</Badge>, n: 1 },
        { h: 'Obs.', k: 'observacao' },
      ]} />
    </Card>}
  </>)
}

const n = (x) => Number(x) || 0
// fator = previsto / real  →  mostra quanto durou em % do previsto
const pctDur = (fator) => `${Math.round(100 / fator)}%`
const pctx = (fator) => (fator > 1.05 ? `${String(fator.toFixed(1)).replace('.', ',')}× mais rápido` : fator < 0.95 ? `${String((1 / fator).toFixed(1)).replace('.', ',')}× mais lento` : 'como previsto')

function FrascosCliente({ M, cliente }) {
  const { db, add, del } = useStore()
  const [marcar, setMarcar] = useState(null)
  const r = recompra(M).find((x) => x.cliente.id === cliente.id)
  const generico = cliente.id === 'CLI-0001'
  if (!r) return <p className="muted">Este cliente ainda não tem compras.</p>
  const salvarFim = async () => {
    const u = marcar.u
    const real = Math.round((new Date(marcar.data + 'T12:00:00') - new Date(u.data + 'T12:00:00')) / 86400000)
    const ok = await add('fim_perfume', { id: proximoId(db.fim_perfume || [], 'id', 'FIM-'), venda_id: u.venda_id, cliente_id: cliente.id, sku: u.sku,
      data_compra: u.data, data_fim: marcar.data, dias_projetados: u.diasPrevistos, dias_reais: Math.max(1, real), observacao: marcar.obs || null }, 'Registrado: perfume acabou.')
    if (ok) setMarcar(null)
  }
  return (<>
    {!generico && <p className="note" style={{ marginTop: 0 }}>
      Consumo considerado para {cliente.nome.split(' ')[0]}: {String(r.mlDia.toFixed(2)).replace('.', ',')} mL/dia, dividido entre os frascos em uso
      {r.historico ? ` — ajustado pelo histórico (${r.historico} frasco(s) informado(s): ${pctx(r.fator)} que o padrão).` : ' (padrão; ainda sem histórico real).'}
    </p>}
    <Table keyField="key" rows={r.unidades} cols={[
      { h: 'Pedido', k: 'pedido' }, { h: 'Data', r: (u) => dt(u.data) }, { h: 'Produto', r: (u) => <b>{u.nome}</b> },
      { h: 'Valor', r: (u) => brl(u.preco), n: 1 },
      { h: 'Pagamento', r: (u) => <Badge>{u.venda.status_pagamento}</Badge> },
      ...(generico ? [] : [
        { h: 'Previsto', r: (u) => Math.abs(u.diasSozinho - u.diasPrevistos) <= 1 || u.fim_real
          ? <>{int(u.diasPrevistos)} dias{!u.fim_real && <div className="muted">usando só ele</div>}</>
          : <><b>{int(u.diasPrevistos)} dias</b> <span className="muted">revezando</span><div className="muted">{int(u.diasSozinho)} dias se usar só ele · até {dt(u.fimSozinho)}</div></>, n: 1 },
        { h: 'Restante', r: (u) => u.fim_real ? <span className="muted">—</span> : <>{int(u.restHoje)} mL<div className="muted">{u.diasRestantes <= 0 ? `acabou há ${int(-u.diasRestantes)} d` : `${int(u.diasRestantes)} dias · ${dt(u.fim)}`}</div></>, n: 1 },
        { h: 'Situação', r: (u) => u.fim_real
          ? <><Badge>Acabou {dt(u.fim_real)}</Badge><div className="muted">durou {int(u.diasReais)} de {int(u.diasPrevistos)} dias ({pctDur(u.diasPrevistos / Math.max(1, u.diasReais))})</div></>
          : <Badge tone={TOM[u.status]}>{u.status}</Badge> },
        { h: '', r: (u) => u.fim_real
          ? <button className="ghost small" title="Desfazer" onClick={async () => (await confirmar(`Desfazer o registro de que ${u.nome} acabou?`, { ok: 'Desfazer' })) && del('fim_perfume', u.registro.id, 'Registro desfeito.')}>Desfazer</button>
          : <button className="secondary small" onClick={() => setMarcar({ u, data: today(), obs: '' })}>Acabou</button> },
      ]),
    ]} />
    {marcar && <div className="item-card" style={{ marginTop: 14 }}>
      <b>{marcar.u.nome} — comprado em {dt(marcar.u.data)}</b>
      <div className="form" style={{ marginTop: 8 }}>
        <Field label="Acabou em"><Input type="date" value={marcar.data} onChange={(v) => setMarcar({ ...marcar, data: v })} /></Field>
        <Field label="Observação (opcional)" span={2}><Input value={marcar.obs} onChange={(v) => setMarcar({ ...marcar, obs: v })} /></Field>
      </div>
      {(() => { const real = Math.round((new Date(marcar.data + 'T12:00:00') - new Date(marcar.u.data + 'T12:00:00')) / 86400000)
        return <p className="note">Previsto: <b>{int(marcar.u.diasPrevistos)} dias</b> · Real: <b>{int(real)} dias</b>{real > 0 ? ` (${pctDur(marcar.u.diasPrevistos / real)} do previsto)` : ''}</p> })()}
      <div className="actions"><button className="secondary" onClick={() => setMarcar(null)}>Cancelar</button>
        <button className="primary" disabled={!marcar.data || marcar.data < marcar.u.data} onClick={salvarFim}>Registrar que acabou</button></div>
    </div>}
  </>)
}
