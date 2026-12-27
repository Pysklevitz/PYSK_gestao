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
// [c1 base, c2 brilho, c3 texto, c0 fundo] — o Nubank fica roxo como no protótipo
const CORES_CARTAO = { grafite: ['#1a1916', '#3d3830', '#E7C98F', '#0c0c0b'], roxo: ['#2b1c31', '#6a4474', '#F4E9F7', '#140d17'], bronze: ['#6e5226', '#b8945c', '#FFF4DC', '#45331a'],
  creme: ['#E3D6BC', '#F6EFE1', '#3a3833', '#CDBB96'], vinho: ['#3a171b', '#80404a', '#F3D9C8', '#1f0b0e'], azul: ['#18273a', '#36557A', '#DDE8F2', '#0b1420'] }
export const corCartao = (c) => CORES_CARTAO[/nubank/i.test(c?.nome || c?.conta || '') && (!c?.cor || c.cor === 'bronze') ? 'roxo' : c?.cor] || CORES_CARTAO.grafite
export const estiloCartao = (c) => { const [c1, c2, c3, c0] = corCartao(c); return { '--c1': c1, '--c2': c2, '--c3': c3, '--c0': c0 } }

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

// Rosca completa (sem biblioteca): fatias [{k, v, cor}]
export function Rosca({ fatias, tam = 176, esp = 22, centro, sub }) {
  const tot = fatias.reduce((a, f) => a + Math.max(0, f.v), 0) || 1
  const r = (tam - esp) / 2, C = 2 * Math.PI * r
  let acc = 0
  return (
    <div className="fc-rosca" style={{ width: tam, height: tam }}>
      <svg width={tam} height={tam} viewBox={`0 0 ${tam} ${tam}`} role="img" aria-label={fatias.map((f) => `${f.k} ${Math.round((f.v / tot) * 100)}%`).join(', ')}>
        <circle cx={tam / 2} cy={tam / 2} r={r} fill="none" stroke="var(--fc-trilho)" strokeWidth={esp} />
        {fatias.map((f, i) => { const len = (Math.max(0, f.v) / tot) * C; const el = <circle key={f.k} className="fc-fatia" cx={tam / 2} cy={tam / 2} r={r} fill="none" stroke={f.cor} strokeWidth={esp} strokeDasharray={`${Math.max(0, len - (fatias.length > 1 ? 2 : 0))} ${C}`} strokeDashoffset={-acc} transform={`rotate(-90 ${tam / 2} ${tam / 2})`} style={{ animationDelay: `${i * 70}ms` }} />; acc += len; return el })}
      </svg>
      {centro != null && <div className="fc-rosca-centro"><small>{sub}</small><b>{centro}</b></div>}
    </div>
  )
}

// Efeito dos cartões: inclina de leve e acompanha a luz pelo ponteiro (desligado com "reduzir movimento" e no toque)
const semEfeito = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches || !matchMedia('(hover: hover)').matches } catch (e) { return true } }
export const efeitoCartao = {
  onPointerMove: (e) => {
    if (semEfeito()) return
    const el = e.currentTarget, b = el.getBoundingClientRect()
    const x = (e.clientX - b.left) / b.width, y = (e.clientY - b.top) / b.height
    el.style.setProperty('--gx', (x * 100).toFixed(1) + '%'); el.style.setProperty('--gy', (y * 100).toFixed(1) + '%')
    el.style.setProperty('--ry', ((x - 0.5) * 7).toFixed(2) + 'deg'); el.style.setProperty('--rx', ((0.5 - y) * 6).toFixed(2) + 'deg')
    el.classList.add('luz')
  },
  onPointerLeave: (e) => { const el = e.currentTarget; el.classList.remove('luz'); el.style.setProperty('--rx', '0deg'); el.style.setProperty('--ry', '0deg') },
}
