// Estoque como vitrine viva: cada perfume é um frasco; o líquido mostra quanto tem pronto e o anel conta a maceração.
import React, { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { today } from '../lib/calc.js'
import { int } from '../lib/format.js'

const dias = (a, b) => Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 86400000)
const C = 2 * Math.PI * 26

export default function Vitrine({ M }) {
  const [f, setF] = useState('todos')
  const hj = today()
  const itens = useMemo(() => {
    const max = Math.max(4, ...M.pa.map((p) => p.disponivel))
    return M.pa.filter((p) => p.disponivel > 0 || p.em_processo > 0).map((p) => {
      const abertas = M.ops.filter((o) => o.sku === p.sku && !['Finalizada', 'Disponível para venda'].includes(o.status) && o.restante > 0)
      const prox = abertas.filter((o) => o.previsao).sort((a, b) => a.previsao.localeCompare(b.previsao))[0]
      const falta = prox ? dias(hj, prox.previsao) : null
      const prog = prox && prox.inicio_maceracao && prox.mat ? Math.min(1, Math.max(0.04, dias(prox.inicio_maceracao, hj) / prox.mat)) : abertas.length ? 0.04 : 0
      return { ...p, nome: p.nome.replace(/ (M|F)$/, ''), nivel: Math.max(0, Math.min(1, p.disponivel / max)), prog, falta, abertas: abertas.length, acabando: p.disponivel <= 1 }
    }).sort((a, b) => b.disponivel - a.disponivel || b.em_processo - a.em_processo)
  }, [M, hj])
  const lista = itens.filter((p) => f === 'todos' || (f === 'prontos' && p.disponivel > 0) || (f === 'macerando' && p.em_processo > 0) || (f === 'acabando' && p.acabando && p.disponivel >= 0))
  const prontos = M.pa.reduce((a, p) => a + Math.max(0, p.disponivel), 0), mac = M.pa.reduce((a, p) => a + p.em_processo, 0)
  const FILTROS = [['todos', 'Todos'], ['prontos', 'Prontos'], ['macerando', 'Macerando'], ['acabando', 'Acabando']]
  return (
    <section className="card vitrine-viva">
      <div className="vv-top">
        <div className="vv-resumo"><b>{int(prontos)}</b><span>prontos para vender</span><b>{int(mac)}</b><span>em maceração</span></div>
        <div className="vv-filtros" role="group" aria-label="Filtrar vitrine">{FILTROS.map(([k, l]) => <button key={k} className={f === k ? 'on' : ''} aria-pressed={f === k} onClick={() => setF(k)}>{l}</button>)}</div>
      </div>
      <p className="note" style={{ marginTop: 0 }}>O líquido no frasco mostra quanto tem pronto. O anel dourado vai se fechando até o fim da maceração.</p>
      {lista.length === 0 && <p className="muted">Nenhum perfume neste filtro.</p>}
      <div className="vv-grade">
        {lista.map((p) => {
          const h = Math.round(33 * p.nivel)
          const corpo = (
            <>
              <svg width="64" height="72" viewBox="0 4 56 68" role="img" aria-label={`${p.nome}: ${p.disponivel} pronto(s)${p.em_processo ? `, ${p.em_processo} em maceração` : ''}`}>
                <circle cx="28" cy="40" r="26" fill="none" stroke="currentColor" strokeOpacity=".14" strokeWidth="3" />
                {p.prog > 0 && <circle cx="28" cy="40" r="26" fill="none" stroke="#b08d57" strokeWidth="3" strokeLinecap="round" strokeDasharray={`${(C * p.prog).toFixed(1)} ${C.toFixed(1)}`} transform="rotate(-90 28 40)" />}
                <rect x="23" y="12" width="10" height="7" rx="1.5" fill="currentColor" fillOpacity=".35" />
                <rect x="15" y="19" width="26" height="36" rx="6" fill="currentColor" fillOpacity=".06" stroke="currentColor" strokeOpacity=".35" strokeWidth="1.5" />
                {h > 0 && <rect className="vv-liq" x="16.5" y={53.5 - h} width="23" height={h} rx="4" fill={p.acabando ? '#e08a5f' : '#e7c98f'} />}
              </svg>
              <span className="vv-tx">
                <b>{p.nome}</b>
                <small>{p.em_processo ? `${p.em_processo} macerando${p.falta != null ? (p.falta <= 0 ? ' · pronto para envasar' : ` · ${p.falta} dia${p.falta === 1 ? '' : 's'}`) : ''}` : 'nada macerando'}</small>
              </span>
              <span className={'vv-n' + (p.acabando ? ' pouco' : '')}>{p.disponivel > 0 ? `${p.disponivel} pronto${p.disponivel > 1 ? 's' : ''}` : 'sem pronto'}</span>
            </>
          )
          return p.em_processo ? <Link key={p.sku} to="/producao" className="vv-item">{corpo}</Link> : <div key={p.sku} className="vv-item">{corpo}</div>
        })}
      </div>
    </section>
  )
}
