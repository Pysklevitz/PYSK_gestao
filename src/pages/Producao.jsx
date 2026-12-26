import React, { useState } from 'react'
import { Page, Card, Table, Modal, Field, Input, Select, Badge, useStore, LISTAS, confirmar } from '../components/ui.jsx'
import { consumoTeorico, today } from '../lib/calc.js'
import { inserir, atualizar, excluir } from '../lib/db.js'
import { brl, num, int, dt, pct } from '../lib/format.js'

export default function Producao() {
  const { M, db, upd, run, notify } = useStore()
  const [nova, setNova] = useState(null)
  const [sel, setSel] = useState(null)
  const [verFichas, setVerFichas] = useState(false)
  const fichaPadrao = (sku) => M.produtosMap[sku]?.ficha_id || ''
  const prox = (lote) => { const ns = db.ordens_producao.filter((o) => o.id.startsWith(`OP-${lote}-`)).map((o) => Number(o.id.split('-')[2])); return `OP-${lote}-${String((ns.length ? Math.max(...ns) : 0) + 1).padStart(2, '0')}` }
  const criar = async () => {
    const f = M.fichasMap[nova.ficha_id]
    const linhas = nova.baixar ? consumoTeorico(f, nova.escala) : []
    const falta = linhas.filter((l) => { const e = M.est.find((x) => x.codigo === l.codigo); const q = e.unidade === 'mL' && l.unidade === 'g' ? l.quantidade / M.P.dens_base : l.quantidade; return q > e.saldo + 1e-6 })
    if (falta.length) return notify('Saldo insuficiente: ' + falta.map((l) => l.codigo).join(', '), 'erro')
    const id = prox(nova.lote)
    const ok = await run(async () => {
      await inserir('ordens_producao', { id, lote: nova.lote, data_producao: nova.data_producao, sku: nova.sku, ficha_id: nova.ficha_id, escala: Number(nova.escala), qtd_produzida: null, qtd_aprovada: null, inicio_maceracao: nova.inicio_maceracao || null, data_filtragem: null, status: nova.status, observacoes: nova.observacoes })
      if (linhas.length) await inserir('movimentos', linhas.map((l) => ({ ...l, data: nova.data_producao, tipo: 'Consumo-Produção', documento: id, lote: nova.lote, observacao: `Ficha ${nova.ficha_id} × ${nova.escala}`, custo_informado: null })))
    }, `${id} criada${linhas.length ? ' e insumos baixados do estoque' : ''}.`)
    if (ok) setNova(null)
  }
  const ativas = M.ops.filter((o) => !['Finalizada', 'Disponível para venda'].includes(o.status))
  return (
    <Page title="Produção" sub="Ordens de produção por lote: consumo de insumos (baixa única por OP), maceração, filtragem e envase."
      actions={<><button className="secondary" onClick={() => setVerFichas(true)}>Fichas técnicas</button>
        <button className="primary" onClick={() => setNova({ lote: 'L3', sku: '', ficha_id: '', escala: 1, data_producao: today(), inicio_maceracao: today(), status: 'Em maceração', observacoes: '', baixar: true })}>+ Nova OP</button></>}>
      <div className="kpis">
        <div className="kpi"><span className="kpi-l">OPs em andamento</span><strong className="kpi-v">{ativas.length}</strong></div>
        <div className="kpi"><span className="kpi-l">Frascos previstos</span><strong className="kpi-v">{int(ativas.reduce((a, o) => a + o.planejada, 0))}</strong></div>
        <div className="kpi"><span className="kpi-l">Custo em processo</span><strong className="kpi-v">{brl(ativas.reduce((a, o) => a + o.total, 0))}</strong></div>
        <div className="kpi"><span className="kpi-l">OPs com alerta</span><strong className="kpi-v">{M.ops.filter((o) => o.alerta).length}</strong></div>
      </div>
      <Card>
        <Table keyField="id" rows={[...M.ops].reverse()} onRow={setSel} cols={[
          { h: 'OP', r: (o) => <><b>{o.id}</b><div className="muted">Lote {o.lote}</div></> }, { h: 'Produto', k: 'produto' }, { h: 'Ficha', r: (o) => <span className="muted">{o.ficha_id}{Number(o.escala) !== 1 ? ` × ${num(o.escala, 3)}` : ''}</span> },
          { h: 'Rend. (mL)', r: (o) => num(o.rend, 1), n: 1 }, { h: 'Planej.', k: 'planejada', n: 1 }, { h: 'Aprov.', r: (o) => o.qtd_aprovada ?? '—', n: 1 },
          { h: 'Custo total', r: (o) => brl(o.total), n: 1 }, { h: 'Custo unit.', r: (o) => (o.unit ? brl(o.unit) : '—'), n: 1 },
          { h: 'Maceração', r: (o) => (o.inicio_maceracao ? `${dt(o.inicio_maceracao)} → ${dt(o.previsao)}` : '—') }, { h: 'Status', r: (o) => <Badge>{o.status}</Badge> },
          { h: 'Alerta', r: (o) => (o.alerta ? <Badge tone="warn">{o.alerta}</Badge> : '') },
        ]} />
      </Card>
      {nova && <Modal title="Nova ordem de produção" onClose={() => setNova(null)} wide>
        <div className="form">
          <Field label="Lote"><Input value={nova.lote} onChange={(v) => setNova({ ...nova, lote: v.toUpperCase() })} /></Field>
          <Field label="Produto" span={2}><Select value={nova.sku} placeholder="Selecione…" onChange={(v) => setNova({ ...nova, sku: v, ficha_id: fichaPadrao(v) })} options={M.produtos.map((p) => ({ v: p.sku, l: p.nome }))} /></Field>
          <Field label="Data de produção"><Input type="date" value={nova.data_producao} onChange={(v) => setNova({ ...nova, data_producao: v })} /></Field>
          <Field label="Ficha técnica" span={2}><Select value={nova.ficha_id} onChange={(v) => setNova({ ...nova, ficha_id: v })} options={db.fichas.filter((f) => !nova.sku || f.sku === nova.sku).map((f) => ({ v: f.id, l: `${f.modulo} — ${f.essencia_g} g ess. · ${f.rendimento_ml} mL` }))} /></Field>
          <Field label="Fator de escala" hint="1 = ficha inteira"><Input type="number" step="0.01" value={nova.escala} onChange={(v) => setNova({ ...nova, escala: v })} /></Field>
          <Field label="Início da maceração"><Input type="date" value={nova.inicio_maceracao} onChange={(v) => setNova({ ...nova, inicio_maceracao: v })} /></Field>
          <Field label="Status"><Select value={nova.status} onChange={(v) => setNova({ ...nova, status: v })} options={LISTAS.stProd} /></Field>
          <Field label="Observações" span={3}><Input value={nova.observacoes} onChange={(v) => setNova({ ...nova, observacoes: v })} /></Field>
        </div>
        {nova.ficha_id && <Card title="Consumo previsto (baixa automática)" className="mt">
          <Table rows={consumoTeorico(M.fichasMap[nova.ficha_id], nova.escala).map((l) => ({ ...l, e: M.est.find((x) => x.codigo === l.codigo) }))} cols={[
            { h: 'Insumo', r: (l) => l.e?.descricao }, { h: 'Quantidade', r: (l) => `${num(l.quantidade)} g`, n: 1 }, { h: 'Saldo atual', r: (l) => `${num(l.e?.saldo)} ${l.e?.unidade}`, n: 1 },
          ]} />
          <p className="note">Rendimento previsto: {num(M.fichasMap[nova.ficha_id].rendimento_ml * nova.escala, 1)} mL · Custo estimado: {brl(M.fichasMap[nova.ficha_id].total * nova.escala)}. Frascos/embalagens são baixados no envase (Estoque → Movimentação).</p>
          <label className="field" style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}><input type="checkbox" style={{ width: 'auto' }} checked={nova.baixar} onChange={(e) => setNova({ ...nova, baixar: e.target.checked })} /> Baixar insumos do estoque agora</label>
        </Card>}
        <div className="modal-foot"><button className="primary" disabled={!nova.sku || !nova.ficha_id} onClick={criar}>Criar OP</button></div>
      </Modal>}
      {sel && <EditOP o={sel} M={M} onClose={() => setSel(null)} onSave={async (p) => { if (await upd('ordens_producao', sel.id, p)) setSel(null) }}
        onEnvase={async (q) => {
          if (!(await confirmar(`Confirmar envase de ${q} frasco(s) de ${sel.produto} (${sel.id})?`, { titulo: 'Confirmar envase', ok: 'Envasar' }))) return
          const cod = 'FRS-' + sel.vol
          const e = M.est.find((x) => x.codigo === cod)
          if (!e) return notify(`Insumo ${cod} não cadastrado.`, 'erro')
          if (q > e.saldo) return notify(`Só há ${e.saldo} frasco(s) em estoque.`, 'erro')
          const ok = await run(async () => {
            await inserir('movimentos', { data: today(), tipo: 'Consumo-Produção', codigo: cod, documento: sel.id, quantidade: q, unidade: 'un', lote: sel.lote, observacao: 'Envase', custo_informado: null })
            await atualizar('ordens_producao', sel.id, { qtd_produzida: Number(sel.qtd_produzida || 0) + q, qtd_aprovada: Number(sel.qtd_aprovada || 0) + q, status: Number(sel.qtd_aprovada || 0) + q >= sel.planejada ? 'Disponível para venda' : 'Em filtragem', data_filtragem: sel.data_filtragem || today() })
          }, `Envase de ${q} frasco(s) registrado em ${sel.id} — disponível para venda.`)
          if (ok) setSel(null)
        }}
        onDesfazer={async () => {
          const ult = [...sel.linhas].filter((m) => m.codigo.startsWith('FRS-')).sort((a, b) => b.seq - a.seq)[0]
          if (!ult) return notify('Esta produção não tem envase registrado.', 'erro')
          const q = Number(ult.quantidade)
          if (!(await confirmar(`Desfazer o último envase de ${sel.id}: devolver ${q} frasco(s) vazio(s) ao estoque e tirar ${q} perfume(s) prontos?`, { titulo: 'Desfazer envase', ok: 'Desfazer', perigo: true }))) return
          const pa = M.pa.find((x) => x.sku === sel.sku)
          if (pa && pa.disponivel < q) return notify(`Não dá para desfazer: só ${pa.disponivel} frasco(s) de ${sel.produto} disponíveis (o resto já foi vendido ou baixado).`, 'erro')
          const nova = Math.max(0, Number(sel.qtd_aprovada || 0) - q)
          const ok = await run(async () => {
            await excluir('movimentos', ult.seq)
            await atualizar('ordens_producao', sel.id, { qtd_produzida: Math.max(0, Number(sel.qtd_produzida || 0) - q), qtd_aprovada: nova, status: nova > 0 ? (nova >= sel.planejada ? 'Disponível para venda' : 'Em filtragem') : 'Em maceração' })
          }, `Envase desfeito: ${q} frasco(s) voltaram ao estoque.`)
          if (ok) setSel(null)
        }} />}
      {verFichas && <Modal title="Fichas técnicas (Manual de Ouro)" onClose={() => setVerFichas(false)} wide>
        <Table keyField="id" rows={M.fichas} cols={[
          { h: 'Ficha', r: (f) => <><b>{f.perfume}</b><div className="muted">{f.modulo}</div></> }, { h: 'Conc.', k: 'concentracao' },
          { h: 'Essência', r: (f) => num(f.essencia_g), n: 1 }, { h: 'Galax.', r: (f) => num(f.galaxolide_g), n: 1 }, { h: 'Base', r: (f) => num(f.base_g), n: 1 },
          { h: 'Rend. mL', r: (f) => num(f.rendimento_ml, 1), n: 1 }, { h: '% p/v', r: (f) => pct(f.pct_pv), n: 1 }, { h: 'Custo', r: (f) => brl(f.total), n: 1 },
          { h: '/frasco', r: (f) => brl(f.por_frasco), n: 1 }, { h: 'Lotes possíveis', k: 'lotes_possiveis', n: 1 }, { h: 'Status', r: (f) => <Badge tone={f.status === 'VALIDADA' ? 'ok' : 'warn'}>{f.status}</Badge> },
        ]} />
      </Modal>}
    </Page>
  )
}

function EditOP({ o, M, onClose, onSave, onEnvase, onDesfazer }) {
  const [env, setEnv] = useState(Math.max(0, o.planejada - Number(o.qtd_aprovada || 0)))
  const frs = M.est.find((x) => x.codigo === 'FRS-' + o.vol)
  const [p, setP] = useState({ status: o.status, qtd_produzida: o.qtd_produzida, qtd_aprovada: o.qtd_aprovada, data_producao: o.data_producao, inicio_maceracao: o.inicio_maceracao, data_filtragem: o.data_filtragem, observacoes: o.observacoes })
  return (
    <Modal title={`${o.id} · ${o.produto}`} onClose={onClose} wide>
      <div className="form">
        <Field label="Status"><Select value={p.status} onChange={(v) => setP({ ...p, status: v })} options={LISTAS.stProd} /></Field>
        <Field label="Data de produção"><Input type="date" value={p.data_producao} onChange={(v) => setP({ ...p, data_producao: v || null })} /></Field>
        <Field label="Início da maceração"><Input type="date" value={p.inicio_maceracao} onChange={(v) => setP({ ...p, inicio_maceracao: v || null })} /></Field>
        <Field label="Data da filtragem"><Input type="date" value={p.data_filtragem} onChange={(v) => setP({ ...p, data_filtragem: v || null })} /></Field>
        <Field label="Qtd produzida (frascos)"><Input type="number" value={p.qtd_produzida} onChange={(v) => setP({ ...p, qtd_produzida: v })} /></Field>
        <Field label="Qtd aprovada (frascos)" hint="Libera para venda"><Input type="number" value={p.qtd_aprovada} onChange={(v) => setP({ ...p, qtd_aprovada: v })} /></Field>
        <Field label="Observações" span={2}><Input value={p.observacoes} onChange={(v) => setP({ ...p, observacoes: v })} /></Field>
      </div>
      <div className="grid g2 mt">
        <div className="result">
          <span>Rendimento previsto</span><span className="v">{num(o.rend, 1)} mL · {o.planejada} frascos</span>
          <span>Massa consumida × ficha</span><span className="v">{num(o.consumo_g)} g × {num(o.teorica)} g</span>
          <span>Custo dos insumos</span><span className="v">{brl(o.c_ins)}</span>
          <span>Embalagens (estoque)</span><span className="v">{brl(o.c_emb)}</span>
          <span>Acessórios estimados</span><span className="v">{brl(o.c_acess)}</span>
          <span className="hl">Custo total do lote</span><span className="v hl">{brl(o.total)}</span>
          <span>Previsão de conclusão</span><span className="v">{dt(o.previsao)} ({o.mat} dias)</span>
        </div>
        <Table rows={o.linhas} cols={[{ h: 'Insumo consumido', r: (m) => m.desc }, { h: 'Qtd', r: (m) => `${num(m.quantidade)} ${m.unidade}`, n: 1 }, { h: 'Custo', r: (m) => brl(m.valor), n: 1 }]} empty="Nenhum insumo baixado para esta OP." />
      </div>
      <Card title="Registrar envase" className="mt">
        <div className="form">
          <Field label="Frascos envasados agora" hint={`Estoque de frascos ${o.vol} mL: ${frs ? frs.saldo : 0} · previstos ${o.planejada} · já aprovados ${o.qtd_aprovada || 0}`}><Input type="number" min={1} value={env} onChange={setEnv} /></Field>
          <div className="field span2" style={{ justifyContent: 'flex-end', flexDirection: 'row', gap: 8, alignItems: 'flex-end' }}>
            <button className="secondary" disabled={!env || env < 1} onClick={() => onEnvase(Number(env))}>Envasar e liberar para venda</button>
            {o.linhas.some((m) => m.codigo.startsWith('FRS-')) && <button className="ghost" onClick={onDesfazer}>Desfazer último envase</button>}
          </div>
        </div>
        <p className="note">Baixa os frascos do estoque, soma à quantidade aprovada e libera para venda. Pode envasar em partes: cada frasco leva só a sua parte do vidro, e o restante continua em maceração/filtragem até completar.</p>
      </Card>
      <div className="modal-foot"><button className="primary" onClick={() => onSave(p)}>Salvar</button></div>
    </Modal>
  )
}
