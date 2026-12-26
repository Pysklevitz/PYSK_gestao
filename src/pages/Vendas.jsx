import React, { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Page, Card, Table, Modal, Field, Input, Select, Badge, Kpi, useStore, LISTAS } from '../components/ui.jsx'
import { vendaCalc, today } from '../lib/calc.js'
import { proximoId } from '../lib/db.js'
import { brl, pct, dt, int } from '../lib/format.js'

export function NovaVenda({ onClose, clienteId, inicial }) {
  const { M, db, add, notify } = useStore()
  const P = M.P
  const tabela = [Number(P.preco_kit_1) || 129, Number(P.preco_kit_2) || 119, Number(P.preco_kit_3) || 109]
  const [h, setH] = useState({ data: today(), cliente_id: clienteId || 'CLI-0001', canal: 'Instagram', forma_pagamento: 'Pix', parcelas: 1, frete_vendedor: 0, status_pagamento: 'Pendente', status_pedido: 'Novo', observacoes: '', ...(inicial?.cab || {}) })
  const [usarKit, setUsarKit] = useState(true)
  const [itens, setItens] = useState(() => (inicial?.itens || []).map((it) => ({ sku: it.sku, quantidade: Number(it.quantidade) || 1, preco_unitario: M.produtosMap[it.sku]?.preco_venda || 0, desconto: 0 })))
  const [salvando, setSalvando] = useState(false)
  const setItem = (i, p) => setItens(itens.map((x, j) => (j === i ? { ...x, ...p } : x)))
  const remover = (i) => setItens(itens.filter((_, j) => j !== i))
  const disp = (sku) => M.pa.find((x) => x.sku === sku)?.disponivel ?? 0
  const totalFrascos = itens.filter((x) => x.sku).reduce((a, x) => a + Number(x.quantidade || 0), 0)
  const qtdSku = (sku) => itens.filter((x) => x.sku === sku).reduce((a, x) => a + Number(x.quantidade || 0), 0)
  const somar = (sku, d) => {
    const i = itens.findIndex((x) => x.sku === sku)
    if (d > 0 && qtdSku(sku) >= disp(sku)) return notify(`Só há ${disp(sku)} frasco(s) de ${M.produtosMap[sku]?.nome}.`, 'erro')
    if (i >= 0) {
      const q = Number(itens[i].quantidade || 0) + d
      return q > 0 ? setItem(i, { quantidade: q }) : remover(i)
    }
    if (d < 0) return
    const novo = { sku, quantidade: 1, preco_unitario: M.produtosMap[sku]?.preco_venda || 0, desconto: 0 }
    const vazio = itens.findIndex((x) => !x.sku)
    setItens(vazio >= 0 ? itens.map((x, j) => (j === vazio ? novo : x)) : [...itens, novo])
  }
  const vitrine = M.produtos.filter((p) => disp(p.sku) > 0 || qtdSku(p.sku) > 0)
  const precoKit = totalFrascos >= 3 ? tabela[2] : totalFrascos === 2 ? tabela[1] : tabela[0]
  // Tabela de kits: preço cheio = preço de 1 unidade; a diferença vira desconto (aparece nos relatórios)
  const itensCalc = itens.map((it) => (usarKit && it.sku ? { ...it, preco_unitario: tabela[0], desconto: Math.round((tabela[0] - precoKit) * Number(it.quantidade || 0) * 100) / 100 } : it))
  const calc = itensCalc.filter((x) => x.sku).map((it, i) => vendaCalc({ ...h, ...it, frete_vendedor: i === 0 ? h.frete_vendedor : 0 }, M.P, db.formas_pagamento, M.ops, M.pa))
  const tot = (k) => calc.reduce((a, v) => a + v[k], 0)
  const falta = itens.filter((x) => x.sku).filter((x) => itens.filter((y) => y.sku === x.sku).reduce((a, y) => a + Number(y.quantidade || 0), 0) > disp(x.sku))
  const salvar = async () => {
    if (salvando) return
    if (!calc.length) return notify('Inclua ao menos um perfume.', 'erro')
    if (falta.length) return notify('Estoque insuficiente para: ' + [...new Set(falta.map((x) => M.produtosMap[x.sku]?.nome || x.sku))].join(', '), 'erro')
    setSalvando(true)
    const pedido = proximoId(db.vendas, 'pedido', 'PED-')
    const base = Number(proximoId(db.vendas, 'id', 'V').slice(1))
    const linhas = itensCalc.filter((x) => x.sku).map((it, i) => ({
      id: 'V' + String(base + i).padStart(4, '0'), pedido, data: h.data, cliente_id: h.cliente_id, canal: h.canal, sku: it.sku, quantidade: Number(it.quantidade),
      preco_unitario: Number(it.preco_unitario), desconto: Number(it.desconto || 0), forma_pagamento: h.forma_pagamento, parcelas: Number(h.parcelas || 1),
      taxa_override: null, frete_vendedor: i === 0 ? Number(h.frete_vendedor || 0) : 0, status_pagamento: h.status_pagamento, status_pedido: h.status_pedido,
      data_recebimento: h.status_pagamento === 'Recebido' ? h.data : null, lote: null,
      observacoes: (usarKit && totalFrascos > 1 ? `Kit ${totalFrascos} frascos a ${brl(precoKit)} cada. ` : '') + (h.observacoes || ''),
    }))
    const ok = await add('vendas', linhas, `Pedido ${pedido} registrado: ${linhas.length} perfume(s), ${totalFrascos} frasco(s).`)
    setSalvando(false)
    if (ok) onClose()
  }
  return (
    <Modal title={inicial ? 'Repetir venda' : 'Nova venda'} onClose={onClose} wide>
      {inicial && <p className="note" style={{ marginTop: 0 }}>Mesmos perfumes, cliente e forma de pagamento do pedido {inicial.pedido}, com a data de hoje e os preços atuais. Confira antes de registrar.</p>}
      <h4 className="passo">1 · Perfumes <span className="muted">toque para adicionar</span></h4>
      <div className="vitrine">
        {vitrine.length === 0 && <p className="muted">Nenhum perfume com estoque. Faça um envase em Produção antes de vender.</p>}
        {vitrine.map((p) => { const q = qtdSku(p.sku); return (
          <div key={p.sku} className={'tile' + (q ? ' on' : '')}>
            <button type="button" className="tile-main" onClick={() => somar(p.sku, 1)} aria-label={`Adicionar ${p.nome}`}>
              <span className="tile-frasco" aria-hidden="true"><svg width="30" height="40" viewBox="0 0 34 46"><rect x="12" y="1" width="10" height="9" rx="1.5" fill="#141413" /><rect x="10" y="9" width="14" height="5" fill="#A7A39A" /><rect x="2" y="14" width="30" height="31" rx="4" fill="#fff" stroke="#BFB6A3" strokeWidth="1.2" /><rect x="7" y="20" width="20" height="19" fill="none" stroke="#141413" strokeWidth=".8" /></svg></span>
              <b>{p.nome}</b>
              <small className={disp(p.sku) - q <= 1 ? 'pouco' : ''}>{Math.max(0, disp(p.sku) - q)} em estoque</small>
            </button>
            {q > 0 && <div className="tile-qtd"><button type="button" aria-label={`Tirar um ${p.nome}`} onClick={() => somar(p.sku, -1)}>−</button><span>{q}×</span><button type="button" aria-label={`Mais um ${p.nome}`} onClick={() => somar(p.sku, 1)}>+</button></div>}
          </div>) })}
      </div>
      <h4 className="passo">2 · Cliente e pagamento</h4>
      <div className="form">
        <Field label="Data"><Input type="date" value={h.data} onChange={(v) => setH({ ...h, data: v })} /></Field>
        <Field label="Cliente" span={2}><Select value={h.cliente_id} onChange={(v) => setH({ ...h, cliente_id: v })} options={M.clientes.map((c) => ({ v: c.id, l: c.nome }))} /></Field>
        <Field label="Canal"><Select value={h.canal} onChange={(v) => setH({ ...h, canal: v })} options={LISTAS.canal} /></Field>
        <Field label="Forma de pagamento"><Select value={h.forma_pagamento} onChange={(v) => setH({ ...h, forma_pagamento: v })} options={db.formas_pagamento.map((f) => f.nome)} /></Field>
        <Field label="Parcelas"><Input type="number" min={1} value={h.parcelas} onChange={(v) => setH({ ...h, parcelas: v })} /></Field>
        <Field label="Frete pago por você (R$)"><Input type="number" step="0.01" value={h.frete_vendedor} onChange={(v) => setH({ ...h, frete_vendedor: v })} /></Field>
        <Field label="Status do pagamento"><Select value={h.status_pagamento} onChange={(v) => setH({ ...h, status_pagamento: v })} options={LISTAS.stPag} /></Field>
        <Field label="Status do pedido"><Select value={h.status_pedido} onChange={(v) => setH({ ...h, status_pedido: v })} options={LISTAS.stPed} /></Field>
        <Field label="Observações" span={3}><Input value={h.observacoes} onChange={(v) => setH({ ...h, observacoes: v })} /></Field>
      </div>

      <div className="itens-head mt">
        <h4 className="passo" style={{ margin: 0 }}>3 · Conferir preços <span className="muted">· {totalFrascos} frasco(s)</span></h4>
        <label className="kit-toggle"><input type="checkbox" checked={usarKit} onChange={(e) => setUsarKit(e.target.checked)} />
          Tabela de kits: 1 = {brl(tabela[0])} · 2 = {brl(tabela[1])} cada · 3+ = {brl(tabela[2])} cada</label>
      </div>
      {itens.map((it, i) => {
        const ic = itensCalc[i]; const sub = Number(ic.quantidade || 0) * Number(ic.preco_unitario || 0) - Number(ic.desconto || 0)
        return (
          <div className="item-card" key={i}>
            <span className="item-n">{i + 1}</span>
            <div className="form item-form">
              <Field label="Perfume" span={2} hint={it.sku ? `Disponível: ${disp(it.sku)} frasco(s)` : ''}>
                <Select value={it.sku} placeholder="Selecione…" onChange={(v) => setItem(i, { sku: v, preco_unitario: M.produtosMap[v]?.preco_venda || 0 })}
                  options={M.produtos.filter((p) => disp(p.sku) > 0 || p.sku === it.sku).map((p) => ({ v: p.sku, l: `${p.nome} — ${disp(p.sku)} disp.` }))} />
              </Field>
              <Field label="Qtd"><Input type="number" min={1} value={it.quantidade} onChange={(v) => setItem(i, { quantidade: v })} /></Field>
              {usarKit
                ? <Field label="Subtotal">{<div className="sub">{brl(sub)}<small>{Number(ic.desconto) > 0 ? ` (desc. ${brl(ic.desconto)})` : ''}</small></div>}</Field>
                : <><Field label="Preço unit. (R$)"><Input type="number" step="0.01" value={it.preco_unitario} onChange={(v) => setItem(i, { preco_unitario: v })} /></Field>
                    <Field label="Desconto (R$)"><Input type="number" step="0.01" value={it.desconto} onChange={(v) => setItem(i, { desconto: v })} /></Field></>}
            </div>
            <button className="ghost small item-x" title="Remover este perfume" onClick={() => remover(i)}>✕</button>
          </div>
        )
      })}
      {itens.length === 0 && <p className="muted">Toque nos perfumes acima para montar o pedido.</p>}
      <button className="secondary add-item hide-m" onClick={() => setItens([...itens, { sku: '', quantidade: 1, preco_unitario: 0, desconto: 0 }])}>+ Adicionar outro perfume</button>

      <div className="grid g2 mt">
        <div className="result">
          <span>Valor total do pedido</span><span className="v">{brl(tot('total'))}</span>
          {tot('desconto') > 0 && <><span>Desconto concedido</span><span className="v">{brl(tot('desconto'))}</span></>}
          <span>Taxa de pagamento</span><span className="v">− {brl(tot('taxa'))}</span>
          <span>Impostos e comissões</span><span className="v">− {brl(tot('imposto') + tot('comissao'))}</span>
          <span>Frete</span><span className="v">− {brl(h.frete_vendedor)}</span>
          <span>Custo dos produtos</span><span className="v">− {brl(tot('cpv'))}</span>
          <span className="hl">Lucro estimado</span><span className="v hl">{brl(tot('lucro'))} ({pct(tot('total') ? tot('lucro') / tot('total') : 0)})</span>
        </div>
        <div>{falta.length > 0 && <div className="alert bad">Estoque insuficiente — envase a produção antes de vender.</div>}
          <p className="note">Todos os perfumes entram no mesmo pedido (um número só). Venda parcelada: o fluxo de caixa recebe {Math.max(1, h.parcelas)}× de {brl(tot('recebido') / Math.max(1, h.parcelas))}.</p></div>
      </div>
      <div className="modal-foot venda-foot"><div className="foot-total"><small>{totalFrascos} frasco{totalFrascos === 1 ? '' : 's'}{usarKit && totalFrascos > 1 ? ' · kit' : ''}</small><b>{brl(tot('total'))}</b></div><button className="ghost hide-m" onClick={onClose}>Cancelar</button>
        <button className="primary" onClick={salvar} disabled={!!falta.length || salvando || !calc.length}>{salvando ? 'Salvando…' : `Registrar venda (${totalFrascos} frasco${totalFrascos === 1 ? '' : 's'})`}</button></div>
    </Modal>
  )
}

export default function Vendas() {
  const { M, db, upd } = useStore()
  const [sp, setSp] = useSearchParams()
  const [nova, setNova] = useState(sp.get('nova') === '1')
  const [f, setF] = useState({ cliente: '', sku: '', st: sp.get('pend') === '1' ? 'Pendente' : '' })
  useEffect(() => { if (sp.get('nova') === '1') { setNova(true); setSp({}, { replace: true }) } }, [sp])
  const [edit, setEdit] = useState(null)
  const [repetir, setRepetir] = useState(null)
  const [busca, setBusca] = useState(sp.get('busca') || '')
  useEffect(() => { const b = sp.get('busca'); if (b != null) setBusca(b) }, [sp])
  const cli = Object.fromEntries(M.clientes.map((c) => [c.id, c.nome]))
  const termo = busca.trim().toLowerCase()
  const rows = useMemo(() => M.vendas.filter((v) => (!f.cliente || v.cliente_id === f.cliente) && (!f.sku || v.sku === f.sku) && (!f.st || v.status_pagamento === f.st)
    && (!termo || [v.pedido, v.id, cli[v.cliente_id], M.produtosMap[v.sku]?.nome].some((x) => String(x || '').toLowerCase().includes(termo)))).sort((a, b) => (b.data || '').localeCompare(a.data || '') || b.id.localeCompare(a.id)), [M, f, termo])
  const s = (k) => rows.filter((v) => !v.cancel).reduce((a, v) => a + v[k], 0)
  return (
    <Page title="Registro de vendas" sub="Cada venda baixa o estoque de produtos acabados, gera contas a receber e alimenta o dashboard." actions={<button className="primary" onClick={() => setNova(true)}>+ Nova venda</button>}>
      <div className="kpis">
        <Kpi label="Pedidos" value={int(new Set(rows.filter((v) => !v.cancel).map((v) => v.pedido)).size)} sub={`${int(s('quantidade'))} frasco(s)`} />
        <Kpi label="Faturado" value={brl(s('total'))} sub={f.cliente || f.sku || f.st || termo ? 'com os filtros abaixo' : 'todas as vendas'} />
        <Kpi label="Lucro" value={brl(s('lucro'))} sub={`margem ${pct(s('total') ? s('lucro') / s('total') : 0)}`} />
        <Kpi label="A receber" value={brl(s('saldo_receber'))} sub={s('saldo_receber') > 0.009 ? 'filtre por Pagamento: Pendente' : 'tudo recebido'} />
      </div>
      <div className="filters">
        <Field label="Buscar"><Input value={busca} onChange={setBusca} placeholder="pedido, cliente ou perfume…" /></Field>
        <Field label="Cliente"><Select value={f.cliente} onChange={(v) => setF({ ...f, cliente: v || '' })} placeholder="Todos" options={M.clientes.map((c) => ({ v: c.id, l: c.nome }))} /></Field>
        <Field label="Produto"><Select value={f.sku} onChange={(v) => setF({ ...f, sku: v || '' })} placeholder="Todos" options={M.produtos.map((p) => ({ v: p.sku, l: p.nome }))} /></Field>
        <Field label="Pagamento"><Select value={f.st} onChange={(v) => setF({ ...f, st: v || '' })} placeholder="Todos" options={LISTAS.stPag} /></Field>
      </div>
      <Card>
        <Table keyField="id" rows={rows} onRow={setEdit} cols={[
          { h: 'Pedido', r: (v) => <span className="nowrap"><b>{v.pedido}</b><div className="muted">{v.id}</div></span> }, { h: 'Data', r: (v) => <span className="nowrap">{dt(v.data)}</span> }, { h: 'Cliente', r: (v) => cli[v.cliente_id] },
          { h: 'Produto', r: (v) => M.produtosMap[v.sku]?.nome }, { h: 'Qtd', k: 'quantidade', n: 1 }, { h: 'Total', r: (v) => brl(v.total), n: 1 },
          { h: 'Recebido', r: (v) => brl(v.recebido), n: 1 }, { h: 'CPV', r: (v) => brl(v.cpv), n: 1 }, { h: 'Lucro', r: (v) => brl(v.lucro), n: 1 }, { h: 'Margem', r: (v) => pct(v.margem), n: 1 },
          { h: 'Pagamento', r: (v) => <Badge>{v.status_pagamento}</Badge> }, { h: 'Entrega', k: 'status_pedido_col', r: (v) => <Badge>{v.status_pedido}</Badge> },
        ]} foot={['Totais', '', '', '', int(s('quantidade')), brl(s('total')), brl(s('recebido')), brl(s('cpv')), brl(s('lucro')), pct(s('total') ? s('lucro') / s('total') : 0), '', '']} />
      </Card>
      {nova && <NovaVenda onClose={() => setNova(false)} />}
      {repetir && <NovaVenda onClose={() => setRepetir(null)} inicial={repetir} />}
      {edit && <Modal title={`Venda ${edit.id} · ${edit.pedido}`} onClose={() => setEdit(null)}>
        <EditVenda v={edit} M={M} formas={db.formas_pagamento} onSave={async (p) => { if (await upd('vendas', edit.id, p)) setEdit(null) }}
          onRepetir={() => { const doPedido = db.vendas.filter((x) => x.pedido === edit.pedido); setRepetir({ pedido: edit.pedido, cab: { cliente_id: edit.cliente_id, canal: edit.canal, forma_pagamento: edit.forma_pagamento, parcelas: edit.parcelas || 1 }, itens: doPedido.map((x) => ({ sku: x.sku, quantidade: x.quantidade })) }); setEdit(null) }} />
      </Modal>}
    </Page>
  )
}

function EditVenda({ v, M, formas, onSave, onRepetir }) {
  const [p, setP] = useState({ sku: v.sku, quantidade: v.quantidade, data: v.data, cliente_id: v.cliente_id, canal: v.canal, preco_unitario: v.preco_unitario, desconto: v.desconto, forma_pagamento: v.forma_pagamento, parcelas: v.parcelas, status_pagamento: v.status_pagamento, status_pedido: v.status_pedido, data_recebimento: v.data_recebimento, observacoes: v.observacoes })
  // estoque disponível para troca: o que está livre + o que esta própria venda já reservou
  const disp = (sku) => (M.pa.find((x) => x.sku === sku)?.disponivel ?? 0) + (sku === v.sku && v.status_pedido !== 'Cancelado' ? Number(v.quantidade) : 0)
  const opcoes = M.produtos.filter((x) => x.sku === v.sku || disp(x.sku) > 0).map((x) => ({ v: x.sku, l: `${x.nome} (${disp(x.sku)} disp.)` }))
  const falta = p.status_pedido !== 'Cancelado' && Number(p.quantidade) > disp(p.sku)
  const trocou = p.sku !== v.sku
  const salvar = () => onSave(trocou ? { ...p, lote: null, observacoes: [p.observacoes, `Troca: ${M.produtosMap[v.sku]?.nome} → ${M.produtosMap[p.sku]?.nome} em ${today().split('-').reverse().join('/')}.`].filter(Boolean).join(' ') } : p)
  return (<>
    <p className="note" style={{ marginTop: 0 }}>{M.produtosMap[p.sku]?.nome} · {p.quantidade} frasco(s) · total {brl(Number(p.quantidade) * Number(p.preco_unitario || 0) - Number(p.desconto || 0))}</p>
    <div className="form">
      <Field label="Perfume" span={2} hint={trocou ? `Troca: o ${M.produtosMap[v.sku]?.nome} volta ao estoque.` : 'Para trocar o perfume, escolha outro aqui.'}><Select value={p.sku} onChange={(x) => setP({ ...p, sku: x })} options={opcoes} /></Field>
      <Field label="Quantidade"><Input type="number" min={1} value={p.quantidade} onChange={(x) => setP({ ...p, quantidade: x })} /></Field>
      <Field label="Data da venda"><Input type="date" value={p.data} onChange={(x) => setP({ ...p, data: x })} /></Field>
      <Field label="Cliente"><Select value={p.cliente_id} onChange={(x) => setP({ ...p, cliente_id: x })} options={M.clientes.map((c) => ({ v: c.id, l: c.nome }))} /></Field>
      <Field label="Canal"><Select value={p.canal} onChange={(x) => setP({ ...p, canal: x })} options={LISTAS.canal} /></Field>
      <Field label="Forma de pagamento"><Select value={p.forma_pagamento} onChange={(x) => setP({ ...p, forma_pagamento: x })} options={formas.map((f) => f.nome)} /></Field>
      <Field label="Preço unitário (R$)"><Input type="number" step="0.01" value={p.preco_unitario} onChange={(x) => setP({ ...p, preco_unitario: x })} /></Field>
      <Field label="Desconto (R$)"><Input type="number" step="0.01" value={p.desconto} onChange={(x) => setP({ ...p, desconto: x })} /></Field>
      <Field label="Parcelas"><Input type="number" min={1} value={p.parcelas} onChange={(x) => setP({ ...p, parcelas: x })} /></Field>
      <Field label="Status do pagamento"><Select value={p.status_pagamento} onChange={(x) => setP({ ...p, status_pagamento: x, data_recebimento: x === 'Recebido' && !p.data_recebimento ? today() : p.data_recebimento })} options={LISTAS.stPag} /></Field>
      <Field label="Data do recebimento"><Input type="date" value={p.data_recebimento} onChange={(x) => setP({ ...p, data_recebimento: x || null })} /></Field>
      <Field label="Status do pedido / entrega"><Select value={p.status_pedido} onChange={(x) => setP({ ...p, status_pedido: x })} options={LISTAS.stPed} /></Field>
      <Field label="Observações" span={4}><Input value={p.observacoes} onChange={(x) => setP({ ...p, observacoes: x })} /></Field>
    </div>
    {falta && <p className="note" style={{ color: '#b3261e' }}>Estoque insuficiente: só há {disp(p.sku)} frasco(s) de {M.produtosMap[p.sku]?.nome} disponível(is).</p>}
    <p className="note">Para cancelar, mude o status do pedido para "Cancelado": o frasco volta ao estoque e a receita sai dos indicadores (o histórico é mantido).</p>
    <div className="modal-foot">{onRepetir && <button className="ghost" onClick={onRepetir} title="Abrir uma venda nova com os mesmos perfumes e cliente">Repetir venda</button>}<span style={{ flex: 1 }} /><button className="primary" disabled={falta || !(Number(p.quantidade) > 0)} onClick={salvar}>Salvar</button></div>
  </>)
}
