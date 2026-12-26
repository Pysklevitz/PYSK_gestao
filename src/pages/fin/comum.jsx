import React from 'react'
import { brl } from '../../lib/format.js'
import { proximoId } from '../../lib/db.js'

export const curto = (v) => (Math.abs(v) >= 1000 ? `R$ ${(v / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mil` : brl(v).replace(',00', ''))
export const reais = (v) => brl(v).replace(',00', '')
export const novoIdLanc = (lista, k = 1) => {
  const base = Math.max(0, ...lista.map((x) => parseInt(String(x.id).slice(3), 10) || 0))
  return Array.from({ length: k }, (_, i) => 'FL-' + String(base + i + 1).padStart(5, '0'))
}
export { proximoId }
export const COR_STATUS = { Pendente: 'warn', 'Parcialmente recebido': 'gold', Recebido: 'ok', Conciliado: 'muted', Cancelado: 'muted',
  Aberta: 'gold', Fechada: 'warn', Paga: 'ok', Parcial: 'warn', Vencida: 'bad', Futura: 'muted', 'Sem regra': 'muted', 'Sem registro': 'muted' }
export const St = ({ s }) => <span className={'fc-st ' + (COR_STATUS[s] || 'muted')}>{s}</span>
export const corCartao = (c) => ({ grafite: ['#141413', '#2a2824', '#E7C98F'], bronze: ['#8A6A2F', '#B08D57', '#FFF4DC'], creme: ['#EDE3CF', '#D9C9A8', '#3a3833'], vinho: ['#4A1F24', '#7A3A3F', '#F3D9C8'], azul: ['#1D2B3A', '#33506B', '#DDE8F2'] }[c?.cor] || ['#141413', '#2a2824', '#E7C98F'])

// barra vertical simples (sem biblioteca): itens [{rot, partes:[{v, cor}], dica}]
export function Barras({ itens, altura = 190, teto, rotTeto }) {
  const soma = (ps) => (ps || []).reduce((a, p) => a + Math.max(0, p.v), 0)
  const max = Math.max(1, teto ? teto * 1.08 : 0, ...itens.map((i) => Math.max(soma(i.partes), soma(i.lado))))
  return (
    <div className="fc-barras" style={{ height: altura }}>
      {teto ? <div className="fc-teto" style={{ bottom: 22 + (teto / max) * (altura - 22) }}><span>{rotTeto}</span></div> : null}
      {itens.map((i) => (
        <div key={i.rot} className="fc-col" title={i.dica}>
          <div className="fc-pilhas">
            {i.lado && <div className="fc-pilha">{i.lado.map((p, k) => <i key={k} style={{ height: (Math.max(0, p.v) / max) * 100 + '%', background: p.cor }} />)}</div>}
            <div className="fc-pilha">{i.partes.map((p, k) => <i key={k} style={{ height: (Math.max(0, p.v) / max) * 100 + '%', background: p.cor }} />)}</div>
          </div>
          <span>{i.rot}</span>
        </div>
      ))}
    </div>
  )
}
// meia-lua de categorias (estilo "top spending")
export function MeiaLua({ fatias, centro, sub }) {
  const tot = fatias.reduce((a, f) => a + f.v, 0) || 1
  let ang = 180
  const R = 80, cx = 100, cy = 96
  const arco = (a0, a1) => {
    const p = (a) => [cx + R * Math.cos((a * Math.PI) / 180), cy - R * Math.sin((a * Math.PI) / 180)]
    const [x0, y0] = p(a0), [x1, y1] = p(a1)
    return `M ${x0} ${y0} A ${R} ${R} 0 0 1 ${x1} ${y1}`
  }
  return (
    <svg viewBox="0 0 200 110" className="fc-lua" role="img" aria-label={sub}>
      <path d={arco(180, 0.01)} stroke="var(--fc-trilho)" strokeWidth="16" fill="none" strokeLinecap="round" />
      {fatias.map((f, i) => { const a0 = ang, a1 = ang - (f.v / tot) * 180; ang = a1; return <path key={i} d={arco(a0 - (i ? 1.2 : 0), Math.max(a1 + 1.2, 0.01))} stroke={f.cor} strokeWidth="16" fill="none" strokeLinecap="butt" /> })}
      <text x="100" y="84" textAnchor="middle" className="fc-lua-v">{centro}</text>
      <text x="100" y="102" textAnchor="middle" className="fc-lua-s">{sub}</text>
    </svg>
  )
}
export const PALETA = ['#E7C98F', '#B08D57', '#8A6A2F', '#D9C9A8', '#6B6459', '#3A3833']
