// Gestos e microanimações do app: segurar para confirmar, marcação que desliza e arrastar para o lado.
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react'

export const vibrar = (ms = 12) => { try { navigator.vibrate?.(ms) } catch (e) { /* aparelho sem vibração */ } }
const menosMov = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches } catch (e) { return true } }

// A janela fecha com o dedo ainda na tela: ao soltar, o toque não pode acertar o que estava atrás dela (ex.: a barra de baixo)
function engolirToque() {
  const pára = (e) => { e.preventDefault(); e.stopPropagation() }
  const fim = () => { ['pointerup', 'touchend', 'pointercancel'].forEach((t) => window.removeEventListener(t, solto, true)); setTimeout(() => window.removeEventListener('click', pára, true), 350) }
  const solto = () => fim()
  window.addEventListener('click', pára, true)
  ;['pointerup', 'touchend', 'pointercancel'].forEach((t) => window.addEventListener(t, solto, true))
  setTimeout(fim, 5000)
}

// ---------- Segurar para confirmar ----------
// Com o dedo ou o mouse: precisa segurar até encher. Pelo teclado ou leitor de tela: Enter confirma direto (já existe a pergunta antes).
export function SegurarBotao({ children, onConfirmar, ms = 800, className = '' }) {
  const [segurando, setSegurando] = useState(false)
  const [dica, setDica] = useState(false)
  const timer = useRef(null), tDica = useRef(null)
  useEffect(() => () => { clearTimeout(timer.current); clearTimeout(tDica.current) }, [])
  const comecar = (e) => {
    if (e.button !== 0 || timer.current) return
    setDica(false); setSegurando(true)
    timer.current = setTimeout(() => { timer.current = null; setSegurando(false); vibrar(25); engolirToque(); onConfirmar() }, ms)
  }
  const soltar = () => {
    if (!timer.current) return
    clearTimeout(timer.current); timer.current = null; setSegurando(false)
    setDica(true); clearTimeout(tDica.current); tDica.current = setTimeout(() => setDica(false), 1600)
  }
  return (
    <button type="button" className={`segurar ${className}${segurando ? ' enchendo' : ''}${dica ? ' dica' : ''}`} style={{ '--seg-ms': ms + 'ms' }}
      onPointerDown={comecar} onPointerUp={soltar} onPointerLeave={soltar} onPointerCancel={soltar} onContextMenu={(e) => e.preventDefault()}
      onClick={(e) => { if (e.detail === 0) onConfirmar() }}>
      <span className="segurar-cheio" aria-hidden="true" />
      <span className="segurar-txt">{dica ? 'Continue segurando…' : children}</span>
    </button>
  )
}

// ---------- Marcação que desliza até a opção escolhida ----------
// Envolve os botões; o que tiver a classe "on" recebe a marcação.
export function Deslizante({ className = '', children, ...p }) {
  const ref = useRef(null), ant = useRef(null)
  const [pos, setPos] = useState(null)
  const medir = () => {
    const el = ref.current, b = el?.querySelector('button.on')
    if (!b || !b.offsetWidth) { ant.current = null; setPos((o) => (o ? null : o)); return }
    const n = { l: b.offsetLeft, r: el.clientWidth - b.offsetLeft - b.offsetWidth, t: b.offsetTop, h: b.offsetHeight }
    const a = ant.current
    if (a && a.l === n.l && a.r === n.r && a.t === n.t && a.h === n.h) return
    ant.current = n
    setPos({ ...n, dir: !a ? '' : n.l > a.l ? 'indo' : 'voltando' })   // na primeira vez aparece no lugar, sem deslizar
  }
  useLayoutEffect(medir)
  useEffect(() => {
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(medir); ro.observe(ref.current); [...ref.current.querySelectorAll('button')].forEach((b) => ro.observe(b))
    return () => ro.disconnect()
  }, [])
  return (
    <div ref={ref} className={'deslizante ' + className} {...p}>
      {pos && <span className={'desl-marca ' + pos.dir} aria-hidden="true" style={{ left: pos.l, right: pos.r, top: pos.t, height: pos.h }} />}
      {children}
    </div>
  )
}

// ---------- Arrastar para o lado (só toque; rolar a tela para cima e para baixo continua normal) ----------
// dir / esq: { fn, sair } → fn roda ao soltar depois do limite; sair = a peça vai embora da tela antes.
export function useArrasto({ dir, esq, limite = 84 }) {
  const g = useRef(null), arrastou = useRef(false)
  const pinta = (el, dx, passou) => {
    el.style.transform = dx ? `translateX(${dx}px)` : ''
    const pai = el.parentElement; if (!pai) return
    pai.dataset.lado = dx > 0 ? 'dir' : dx < 0 ? 'esq' : ''
    pai.dataset.passou = passou ? '1' : ''
  }
  const voltar = (el) => { el.classList.add('soltou'); pinta(el, 0, false); setTimeout(() => el.classList.remove('soltou'), 280) }
  return {
    onPointerDown: (e) => {
      arrastou.current = false
      if (e.pointerType === 'mouse' || !e.isPrimary || e.target.closest('select, input')) return
      g.current = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, preso: false, el: e.currentTarget, passou: false }
    },
    onPointerMove: (e) => {
      const o = g.current; if (!o || o.id !== e.pointerId) return
      const dx = e.clientX - o.x, dy = e.clientY - o.y
      if (!o.preso) {
        if (Math.abs(dy) > 10 && Math.abs(dy) >= Math.abs(dx)) { g.current = null; return }
        if (Math.abs(dx) < 12 || Math.abs(dx) < Math.abs(dy) * 1.3) return
        o.preso = true; arrastou.current = true
        try { o.el.setPointerCapture(e.pointerId) } catch (err) { /* noop */ }
      }
      const pode = dx > 0 ? dir : esq
      o.dx = pode ? dx : dx * 0.18                                   // sem ação desse lado: só cede um pouco
      const passou = !!pode && Math.abs(dx) >= limite
      if (passou !== o.passou) { o.passou = passou; if (passou) vibrar(10) }
      pinta(o.el, o.dx, passou)
    },
    onPointerUp: (e) => {
      const o = g.current; if (!o || o.id !== e.pointerId) return
      g.current = null
      if (!o.preso) return
      const acao = o.passou ? (o.dx > 0 ? dir : esq) : null
      if (!acao) return voltar(o.el)
      if (!acao.sair || menosMov()) { voltar(o.el); acao.fn(); return }
      const el = o.el; el.classList.add('soltou'); el.style.transform = `translateX(${o.dx > 0 ? 110 : -110}%)`
      setTimeout(async () => { const ok = await acao.fn(); if (ok === false || el.isConnected) voltar(el) }, 190)
    },
    onPointerCancel: () => { const o = g.current; g.current = null; if (o?.preso) voltar(o.el) },
    onClickCapture: (e) => { if (arrastou.current) { arrastou.current = false; e.preventDefault(); e.stopPropagation() } },
  }
}

// ---------- Controle deslizante com balão (o balão inclina conforme a velocidade do arrasto) ----------
export function Deslizador({ rotulo, valor, min, max, passo = 1, mostra, onChange }) {
  const [tilt, setTilt] = useState(0)
  const ant = useRef(valor), t = useRef(null)
  useEffect(() => () => clearTimeout(t.current), [])
  const v = Math.min(max, Math.max(min, Number(valor) || 0))
  const p = max > min ? (v - min) / (max - min) : 0
  const mudar = (e) => {
    const n = Number(e.target.value), vel = (n - ant.current) / (max - min || 1); ant.current = n
    if (!menosMov()) { setTilt(Math.max(-16, Math.min(16, -vel * 260))); clearTimeout(t.current); t.current = setTimeout(() => setTilt(0), 90) }
    onChange(n)
  }
  return (
    <label className="desl" style={{ '--p': p, '--tilt': tilt + 'deg' }}>
      <span className="desl-rot">{rotulo}</span>
      <span className="desl-trilho"><output className="desl-balao" aria-hidden="true">{mostra}</output>
        <input type="range" min={min} max={max} step={passo} value={v} onChange={mudar} aria-valuetext={String(mostra)} /></span>
    </label>
  )
}

// ---------- Saída suave: quando o esqueleto (ou a tela de carregar) some, uma cópia dele se desfaz por cima do conteúdo ----------
export function SaidaSuave({ children }) {
  const ref = useRef(null)
  useLayoutEffect(() => {
    const el = ref.current
    return () => {
      if (!el || menosMov()) return
      const r = el.getBoundingClientRect(); if (!r.width || !r.height) return
      const c = el.cloneNode(true); c.className = 'saida-suave'; c.setAttribute('aria-hidden', 'true'); c.removeAttribute('role')
      Object.assign(c.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' })
      document.body.appendChild(c); setTimeout(() => c.remove(), 340)
    }
  }, [])
  return <div ref={ref}>{children}</div>
}
