// Peças visuais do protótipo (sem bibliotecas: SVG e CSS)
import React, { createContext, useContext, useEffect, useRef, useState } from 'react'

export const brl = (v, casas = 2) => (v < 0 ? '−' : '') + 'R$ ' + Math.abs(v).toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas })
export const curto = (v) => (Math.abs(v) >= 1000 ? (v < 0 ? '−' : '') + 'R$ ' + (Math.abs(v) / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' mil' : brl(v, 0))
export const dataCurta = (iso) => { const d = new Date(iso + 'T12:00:00'); return d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' }).replace('.', '') }
export const diaLongo = (iso) => { const d = new Date(iso + 'T12:00:00'); return d.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }) }
export const menosMovimento = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.movimento === 'reduzido' } catch (e) { return true } }

// ---------- ícones (traço 1.75, 24px) ----------
const P = {
  casa: 'M3 10.5 12 4l9 6.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z',
  lista: 'M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01',
  cartao: 'M3 6.5A1.5 1.5 0 0 1 4.5 5h15A1.5 1.5 0 0 1 21 6.5v11a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5zM3 10h18M7 15h3',
  grade: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  grafico: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
  relogio: 'M12 7v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0',
  frasco: 'M10 2h4v3h-4zM8 5h8l1 3v12a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2V8z',
  engrenagem: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z',
  estrela: 'M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.6 6.6 19.5l1.2-6L3.3 9.3l6.1-.7z',
  busca: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-3.5-3.5',
  mais: 'M12 5v14M5 12h14',
  x: 'M6 6l12 12M18 6 6 18',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  seta: 'M9 6l6 6-6 6',
  'seta-esq': 'M15 6l-6 6 6 6',
  'seta-baixo': 'M12 5v14M6 13l6 6 6-6',
  'seta-cima': 'M12 19V5M6 11l6-6 6 6',
  sol: 'M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM12 1v2M12 21v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M1 12h2M21 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4',
  lua: 'M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z',
  garfo: 'M7 3v8a2 2 0 0 0 2 2v8M11 3v6M7 3v6M16 3c-1.7 1.5-2 4-2 6s1 3 2 3v9',
  carro: 'M5 16h14M6.5 16l1-5a2 2 0 0 1 2-1.6h5a2 2 0 0 1 2 1.6l1 5M5 16v3M19 16v3M7.5 13h.01M16.5 13h.01',
  cruz: 'M9 3h6v6h6v6h-6v6H9v-6H3V9h6z',
  repete: 'M17 2l4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4M21 13v2a3 3 0 0 1-3 3H3',
  sacola: 'M5 7h14l-1 13H6zM9 7a3 3 0 0 1 6 0',
  filtro: 'M3 5h18l-7 8v6l-4 2v-8z',
  pessoa: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0',
  lixo: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13',
  editar: 'M4 20h4L19 9l-4-4L4 16zM14 6l4 4',
  menu: 'M4 7h16M4 12h16M4 17h16',
  recolher: 'M15 6l-6 6 6 6M20 4v16',
  raio: 'M13 2 4 14h7l-1 8 9-12h-7z',
  sino: 'M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8M10 21h4',
  download: 'M12 4v12M6 11l6 6 6-6M4 21h16',
  info: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM12 11v6M12 7.5h.01',
  calendario: 'M4 6h16v15H4zM4 10h16M9 3v4M15 3v4',
  alerta: 'M12 3 2 21h20zM12 10v5M12 18h.01',
  olho: 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
}
export function Ic({ n, s = 18, w = 1.75, className }) {
  return <svg className={className} width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={P[n] || P.info} /></svg>
}

// ---------- número que conta até o valor ----------
export function Num({ v, fmt = brl, dur = 700 }) {
  const [mostra, setMostra] = useState(menosMovimento() ? v : 0)
  const ant = useRef(menosMovimento() ? v : 0)
  useEffect(() => {
    if (menosMovimento()) { setMostra(v); ant.current = v; return }
    const de = ant.current, ini = performance.now(); let raf
    const passo = (t) => { const p = Math.min(1, (t - ini) / dur), e = 1 - Math.pow(1 - p, 3); setMostra(de + (v - de) * e); if (p < 1) raf = requestAnimationFrame(passo); else ant.current = v }
    raf = requestAnimationFrame(passo)
    return () => { cancelAnimationFrame(raf); ant.current = v }
  }, [v])
  return <span className="num"><span aria-hidden="true">{fmt(mostra)}</span><span className="sr">{fmt(v)}</span></span>
}

// ---------- gráficos ----------
export function Sparkline({ dados, w = 120, h = 36, cor = 'currentColor', area = true }) {
  const min = Math.min(...dados), max = Math.max(...dados), r = max - min || 1
  const pts = dados.map((v, i) => [(i / (dados.length - 1)) * w, h - 3 - ((v - min) / r) * (h - 6)])
  const d = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ')
  return (
    <svg className="spark" width="100%" height={h} viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" aria-hidden="true">
      {area && <path d={`${d} L${w} ${h} L0 ${h} Z`} fill={cor} opacity=".12" />}
      <path className="traco" d={d} fill="none" stroke={cor} strokeWidth="1.75" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
    </svg>
  )
}

export function Barras({ grupos, rotulos, cores, h = 200, fmt = curto }) {
  const max = Math.max(...grupos.flat(), 1)
  const [foco, setFoco] = useState(null)
  return (
    <div className="barras" style={{ height: h }} role="img" aria-label={rotulos.map((r, i) => `${r}: ${grupos[i].map((v) => fmt(v)).join(' / ')}`).join('; ')}>
      {grupos.map((g, i) => (
        <div key={i} className={'barras-col' + (foco === i ? ' foco' : '')} onMouseEnter={() => setFoco(i)} onMouseLeave={() => setFoco(null)}>
          {foco === i && <div className="barras-dica">{g.map((v, k) => <span key={k}><i style={{ background: cores[k] }} />{fmt(v)}</span>)}</div>}
          <div className="barras-par">{g.map((v, k) => <span key={k} className="barra" style={{ height: `${(v / max) * 100}%`, background: cores[k], animationDelay: `${i * 40 + k * 20}ms` }} />)}</div>
          <small>{rotulos[i]}</small>
        </div>
      ))}
    </div>
  )
}

export function Rosca({ fatias, tam = 168, esp = 22, centro }) {
  const tot = fatias.reduce((a, f) => a + f.v, 0) || 1
  const r = (tam - esp) / 2, C = 2 * Math.PI * r
  let acc = 0
  return (
    <div className="rosca" style={{ width: tam, height: tam }}>
      <svg width={tam} height={tam} viewBox={`0 0 ${tam} ${tam}`} role="img" aria-label={fatias.map((f) => `${f.nome} ${Math.round((f.v / tot) * 100)}%`).join(', ')}>
        <circle cx={tam / 2} cy={tam / 2} r={r} fill="none" stroke="var(--linha)" strokeWidth={esp} />
        {fatias.map((f, i) => { const len = (f.v / tot) * C; const el = <circle key={i} className="fatia" cx={tam / 2} cy={tam / 2} r={r} fill="none" stroke={f.cor} strokeWidth={esp} strokeDasharray={`${Math.max(0, len - 2)} ${C}`} strokeDashoffset={-acc} transform={`rotate(-90 ${tam / 2} ${tam / 2})`} style={{ animationDelay: `${i * 60}ms` }} />; acc += len; return el })}
      </svg>
      {centro && <div className="rosca-centro">{centro}</div>}
    </div>
  )
}

export function AreaGrafico({ dados, rotulos, h = 150 }) {
  const w = 600, min = Math.min(...dados) * 0.92, max = Math.max(...dados) * 1.03, r = max - min || 1
  const pts = dados.map((v, i) => [(i / (dados.length - 1)) * w, h - ((v - min) / r) * h])
  const d = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ')
  return (
    <div className="area-g">
      <svg width="100%" height={h} viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" role="img" aria-label={`Evolução: ${rotulos.map((r, i) => `${r} ${curto(dados[i])}`).join(', ')}`}>
        <defs><linearGradient id="gArea" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="var(--marca)" stopOpacity=".28" /><stop offset="1" stopColor="var(--marca)" stopOpacity="0" /></linearGradient></defs>
        <path d={`${d} L${w} ${h} L0 ${h} Z`} fill="url(#gArea)" />
        <path className="traco" d={d} fill="none" stroke="var(--marca)" strokeWidth="2.25" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
        {pts.map((p, i) => i === pts.length - 1 && <circle key={i} cx={p[0]} cy={p[1]} r="5" fill="var(--marca)" stroke="var(--cartao)" strokeWidth="2" vectorEffect="non-scaling-stroke" />)}
      </svg>
      <div className="area-rot">{rotulos.map((r) => <span key={r}>{r}</span>)}</div>
    </div>
  )
}

// ---------- avisos (toast) ----------
const AvisoCtx = createContext(() => {})
export const useAviso = () => useContext(AvisoCtx)
export function AvisoProvider({ children }) {
  const [lista, setLista] = useState([])
  const avisar = (msg, tipo = 'ok', acao) => { const id = Math.random(); setLista((l) => [...l.slice(-2), { id, msg, tipo, acao }]); setTimeout(() => setLista((l) => l.filter((x) => x.id !== id)), acao ? 6000 : 3600) }
  return (
    <AvisoCtx.Provider value={avisar}>
      {children}
      <div className="avs-pilha" aria-live="polite">
        {lista.map((a) => (
          <div key={a.id} className={'avs ' + a.tipo} role={a.tipo === 'erro' ? 'alert' : 'status'}>
            <span className="avs-ic"><Ic n={a.tipo === 'ok' ? 'check' : a.tipo === 'demo' ? 'info' : 'alerta'} s={16} w={2.2} /></span>
            <span>{a.msg}</span>
            {a.acao && <button onClick={() => { a.acao.fn(); setLista((l) => l.filter((x) => x.id !== a.id)) }}>{a.acao.rotulo}</button>}
          </div>
        ))}
      </div>
    </AvisoCtx.Provider>
  )
}

// ---------- painel lateral / janela, com foco preso e Esc ----------
export function Camada({ aberta, onFechar, tipo = 'janela', rotulo, children, largura }) {
  const caixa = useRef(null), volta = useRef(null)
  const [saindo, setSaindo] = useState(false)
  useEffect(() => {
    if (!aberta) return
    volta.current = document.activeElement
    const t = setTimeout(() => (caixa.current?.querySelector('[data-foco]') || caixa.current?.querySelector('input, button, select, textarea'))?.focus(), 30)
    return () => { clearTimeout(t); try { volta.current?.focus() } catch (e) { /* noop */ } }
  }, [aberta])
  if (!aberta && !saindo) return null
  const fechar = () => { if (menosMovimento()) return onFechar(); setSaindo(true); setTimeout(() => { setSaindo(false); onFechar() }, 180) }
  const teclas = (e) => {
    if (e.key === 'Escape') { e.stopPropagation(); fechar() }
    if (e.key === 'Tab') { const f = [...caixa.current.querySelectorAll('button:not([disabled]), input, select, textarea, a[href]')]; if (!f.length) return; if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus() } else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus() } }
  }
  return (
    <div className={`camada-fundo ${tipo} ${saindo ? 'saindo' : ''}`} onMouseDown={(e) => e.target === e.currentTarget && fechar()} onKeyDown={teclas}>
      <div ref={caixa} className={`camada ${tipo}`} role="dialog" aria-modal="true" aria-label={rotulo} style={largura ? { maxWidth: largura } : undefined}>
        {typeof children === 'function' ? children(fechar) : children}
      </div>
    </div>
  )
}

export const Kbd = ({ children }) => <kbd className="kbd">{children}</kbd>
export const Selo = ({ tom = 'neutro', children }) => <span className={'selo ' + tom}>{children}</span>
