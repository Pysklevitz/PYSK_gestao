import React, { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useStore, Table } from '../../components/ui.jsx'
import { inserir, proximoId } from '../../lib/db.js'
import { brl } from '../../lib/format.js'
import { nomeMes, insights, recorrentesDetectados, hojeISO } from '../../lib/financas.js'
import { reais } from './comum.jsx'

export default function Inteligencia() {
  const { F, run, acesso } = useStore()
  const nav = useNavigate()
  const hoje = hojeISO()
  const ins = useMemo(() => insights(F, hoje), [F, hoje])
  const rec = useMemo(() => recorrentesDetectados(F, hoje), [F, hoje])
  const cards = ins.filter((i) => i.t)
  const cat = ins.find((i) => i.categorias)
  const max = cat ? Math.max(1, ...cat.categorias.map((c) => Math.max(c.u, c.m))) : 1
  const cadastrados = new Set(F.recorrentes.map((r) => String(r.descricao).toUpperCase()))
  const cadastrar = (r) => run(() => inserir('fin_recorrentes', { id: proximoId(F.recorrentes, 'id', 'RC-', 3), descricao: r.k, valor: Math.round(r.media * 100) / 100, conta: r.conta, categoria: r.categoria, ativo: true, obs: 'Detectado automaticamente' }), 'Conta fixa cadastrada no Planejamento.')
  return (
    <div className="fc-pagina">
      <div className="fc-cab"><div><div className="fc-eyebrow">Calculado só com os seus lançamentos</div><h1>Inteligência</h1></div></div>
      {cards.length === 0 && <section className="fc-card"><p style={{ margin: 0 }}>Ainda não há dados suficientes para gerar análises.</p></section>}
      <div className="fc-insights">
        {cards.map((i, k) => (
          <button key={k} className={'fc-insight ' + i.tom} onClick={() => i.link && nav(i.link)}>
            <span className="tag">{i.tag}</span><b>{i.t}</b><small>{i.d}</small>
          </button>
        ))}
      </div>
      <div className="fc-grade fc-g-2">
        {cat && <section className="fc-card">
          <div className="fc-card-h"><h2>Categorias: {nomeMes(cat.compRef)} × média de 6 meses</h2></div>
          {cat.categorias.map((c) => (
            <div key={c.k} className="fc-comp">
              <span>{c.k}</span>
              <div className="fc-comp-b"><i style={{ width: (c.u / max) * 100 + '%' }} className={c.d > 0.1 ? 'acima' : ''} /><em style={{ left: (c.m / max) * 100 + '%' }} /></div>
              <b className={c.d > 0.1 ? 'bad' : c.d < -0.1 ? 'pos' : ''}>{c.m < 50 ? 'novo' : `${c.d > 0 ? '+' : ''}${Math.round(c.d * 100)}%`}</b>
            </div>
          ))}
          <p className="fc-nota">barra = {nomeMes(cat.compRef)} · traço = média dos 6 meses anteriores</p>
        </section>}
        <section className="fc-card">
          <div className="fc-card-h"><h2>Gastos que se repetem todo mês</h2></div>
          <small className="muted">Mesma descrição em pelo menos 3 dos últimos 4 meses, com valor parecido.</small>
          <Table keyField="k" rows={rec} empty="Nada recorrente encontrado." cols={[
            { h: 'Descrição', r: (r) => <><b>{r.k}</b><div className="muted">{r.categoria} · {r.conta}</div></> }, { h: 'Meses', r: (r) => r.meses.size, n: 1 }, { h: 'Média', r: (r) => <b>{brl(r.media)}</b>, n: 1 },
            { h: '', r: (r) => acesso.fin && F.tem2 && !cadastrados.has(r.k) ? <button className="ghost small" onClick={() => cadastrar(r)}>Conta fixa</button> : cadastrados.has(r.k) ? <span className="muted">cadastrada</span> : null },
          ]} foot={['Total por mês', '', reais(rec.reduce((a, r) => a + r.media, 0)), '']} />
        </section>
      </div>
    </div>
  )
}
