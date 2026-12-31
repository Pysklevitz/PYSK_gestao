// Folha para escolher a categoria em dois toques (abre ao arrastar um lançamento para a esquerda)
import React, { useEffect, useRef, useState } from 'react'
import { CATEGORIAS } from '../../lib/financas.js'
import { brl } from '../../lib/format.js'
import { CatIcone } from './catIcone.jsx'
import { listaDeCategorias } from './Revisao.jsx'

export default function FolhaCategoria({ l, onEscolher, onFechar }) {
  const [cat, setCat] = useState(null)
  const ref = useRef(null)
  useEffect(() => { const v = document.activeElement; ref.current?.querySelector('button')?.focus({ preventScroll: true }); return () => { try { v?.focus({ preventScroll: true }) } catch (e) { /* noop */ } } }, [])
  const tocar = (c) => { const s = CATEGORIAS[c] || []; if (s.length > 1) setCat(c); else onEscolher(c, s[0] || null) }
  return (
    <div className="folha-bg" onClick={(e) => e.target === e.currentTarget && onFechar()} onKeyDown={(e) => { if (e.key === 'Escape') { e.preventDefault(); cat ? setCat(null) : onFechar() } }}>
      <div className="folha" role="dialog" aria-modal="true" aria-label="Escolher categoria" ref={ref}>
        <div className="folha-h">
          <div><b>{l.descricao || '—'}</b><small>{brl(l.valor)} · {cat ? `${cat}: qual delas?` : `hoje em ${l.categoria || 'sem categoria'}`}</small></div>
          <button type="button" className="ghost small" onClick={() => (cat ? setCat(null) : onFechar())}>{cat ? 'Voltar' : 'Fechar'}</button>
        </div>
        {!cat ? <div className="folha-grade">{listaDeCategorias(l).map((c) => <button type="button" key={c} className={c === l.categoria ? 'on' : ''} onClick={() => tocar(c)}><CatIcone cat={c} /><span>{c}</span></button>)}</div>
          : <div className="folha-subs">{CATEGORIAS[cat].map((s) => <button type="button" key={s} className={cat === l.categoria && s === l.subcategoria ? 'on' : ''} onClick={() => onEscolher(cat, s)}>{s}</button>)}</div>}
      </div>
    </div>
  )
}
