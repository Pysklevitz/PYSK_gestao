// Frasco da Maison PYSK que enche conforme a meta do mês
import React from 'react'
import { pct } from '../lib/format.js'

export default function Frasco({ valor, meta, tam = 132 }) {
  const p = meta > 0 ? Math.max(0, valor / meta) : 0
  const cheio = Math.min(1, p)
  const topo = 60, fundo = 166                                       // espaço do líquido dentro do vidro
  const y = fundo - (fundo - topo) * cheio
  return (
    <div className={'frasco' + (p >= 1 ? ' batida' : '')} style={{ width: tam }}>
      <svg viewBox="0 0 120 182" width={tam} height={Math.round(tam * 182 / 120)} role="img" aria-label={`Meta do mês: ${pct(p, 0)}`}>
        <defs>
          <clipPath id="fr-vidro"><path d="M22 54h76a7 7 0 0 1 7 7v98a9 9 0 0 1-9 9H24a9 9 0 0 1-9-9V61a7 7 0 0 1 7-7z" /></clipPath>
          <linearGradient id="fr-liq" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#f0d49b" /><stop offset="1" stopColor="#b8894a" /></linearGradient>
          <linearGradient id="fr-metal" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#8d8a84" /><stop offset=".3" stopColor="#f4f2ee" /><stop offset=".55" stopColor="#a6a29a" /><stop offset=".8" stopColor="#e9e6e0" /><stop offset="1" stopColor="#7e7b75" /></linearGradient>
        </defs>
        <rect x="44" y="4" width="32" height="30" rx="4" fill="url(#fr-metal)" /><rect x="39" y="32" width="42" height="16" rx="3" fill="url(#fr-metal)" /><path d="M39 40h42" stroke="#6d6a64" strokeOpacity=".45" strokeWidth=".8" />
        <rect x="8" y="48" width="104" height="128" rx="14" className="fr-corpo" />
        <g clipPath="url(#fr-vidro)">
          <rect x="12" y="50" width="96" height="122" className="fr-dentro" />
          {cheio > 0 && <g className="fr-nivel" style={{ '--fr-de': `${fundo + 8}px`, transform: `translateY(${y}px)` }}>
            <path className="fr-onda b" d="M-120 4q15-6 30 0t30 0 30 0 30 0 30 0 30 0 30 0 30 0 30 0V130H-120z" />
            <path className="fr-onda a" fill="url(#fr-liq)" d="M-120 4q15 6 30 0t30 0 30 0 30 0 30 0 30 0 30 0 30 0 30 0V130H-120z" />
          </g>}
        </g>
        <rect x="24" y="66" width="72" height="90" rx="3" className="fr-rotulo" />
        <image href="./icons/mono-dourado.svg" x="44" y="76" width="32" height="30" className="fr-mono" />
        <path d="M17 66v88" stroke="#fff" strokeOpacity=".35" strokeWidth="2.4" strokeLinecap="round" />
      </svg>
      <b className="fr-pct">{pct(p, 0)}</b>
    </div>
  )
}
