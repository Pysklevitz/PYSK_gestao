import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { loadAll, inserir, atualizar, atualizarVarios, excluir, carregarPerfil, pegarTocadas, TABELAS } from '../lib/db.js'
import { modelo } from '../lib/calc.js'
import { finModelo } from '../lib/financas.js'
import { SegurarBotao, Deslizante } from './gestos.jsx'

// ---------- Store global ----------
const DESFAZ = ['caixa_movimentos', 'fin_patrimonio', 'fin_metas', 'fim_perfume']   // exclusões que oferecem "Desfazer"
const Ctx = createContext(null)
export function StoreProvider({ children }) {
  const [db, setDb] = useState(null)
  const [erro, setErro] = useState(null)
  const [toast, setToast] = useState(null)
  const [perfil, setPerfil] = useState(null)
  const perfilRef = useRef(null)
  const recarregar = useCallback(async () => {
    try {
      if (!perfilRef.current) { perfilRef.current = await carregarPerfil(); setPerfil(perfilRef.current) }
      setDb(await loadAll(perfilRef.current)); setErro(null)
    } catch (e) { setErro(e.message) }
  }, [])
  useEffect(() => { recarregar() }, [recarregar])
  const M = useMemo(() => (db ? modelo(db) : null), [db])
  const F = useMemo(() => (db ? finModelo(db) : null), [db])
  const acesso = perfil ? { pysk: perfil.ativo && ['admin', 'operador', 'leitura'].includes(perfil.papel), pyskEdita: perfil.ativo && ['admin', 'operador'].includes(perfil.papel),
    admin: perfil.ativo && perfil.papel === 'admin', fin: perfil.ativo && perfil.financas === 'total', cartoes: perfil.ativo && ['cartoes', 'total'].includes(perfil.financas) } : {}
  // aviso na parte de baixo; com "acao" mostra um botão (ex.: Desfazer) e fica mais tempo na tela
  const timerToast = useRef(null)
  const notify = (msg, tipo = 'ok', acao = null) => { clearTimeout(timerToast.current); setToast({ msg, tipo, acao }); timerToast.current = setTimeout(() => setToast(null), acao ? 7000 : 3800) }
  // Depois de salvar, relê só as tabelas que mudaram (antes relia o banco inteiro a cada clique)
  const atualizarTocadas = async () => {
    const lista = pegarTocadas()
    if (!lista.length) return
    const parcial = await loadAll(perfilRef.current, lista)
    setDb((d) => ({ ...d, ...parcial }))
  }
  // Várias gravações ao mesmo tempo (ex.: revisão rápida): só a última a terminar relê, e relê tudo o que mudou
  const emAndamento = useRef(0)
  const acao = async (fn, ok) => {
    emAndamento.current++
    let erro = null
    try { await fn() } catch (e) { erro = e }
    emAndamento.current--
    if (emAndamento.current === 0) { try { await atualizarTocadas() } catch (e2) { if (!erro) erro = e2 } }
    if (erro) { notify(erro.message, 'erro'); return false }
    if (ok) notify(ok)
    return true
  }
  const api = {
    db, M, F, perfil, acesso, erro, recarregar, notify,
    updMany: (t, ks, p, ok = 'Alterações salvas.') => acao(() => atualizarVarios(t, ks, p), ok),
    add: (t, r, ok = 'Registro salvo.') => acao(() => inserir(t, r), ok),
    upd: (t, k, p, ok = 'Alterações salvas.') => acao(() => atualizar(t, k, p), ok),
    // Excluir com "Desfazer": nestas tabelas simples, o registro apagado pode voltar com um clique
    del: async (t, k, ok = 'Registro excluído.') => {
      const linha = DESFAZ.includes(t) ? (db?.[t] || []).find((x) => x[TABELAS[t]] === k) : null
      if (!linha) return acao(() => excluir(t, k), ok)
      const feito = await acao(() => excluir(t, k), null)
      if (feito) notify(ok, 'ok', { rotulo: 'Desfazer', fn: () => acao(() => inserir(t, { ...linha }), 'Desfeito: o registro voltou.') })
      return feito
    },
    run: acao,
  }
  return <Ctx.Provider value={api}>{children}{toast && <div className={'toast ' + toast.tipo} role={toast.tipo === 'erro' ? 'alert' : 'status'}><span>{toast.msg}</span>{toast.acao && <button type="button" className="toast-acao" onClick={() => { const f = toast.acao.fn; clearTimeout(timerToast.current); setToast(null); f() }}>{toast.acao.rotulo}</button>}</div>}<Dialogos /></Ctx.Provider>
}
export const useStore = () => useContext(Ctx)

// ---------- Número que "conta" até o valor (ex.: R$ 1.156,00) ----------
// Recebe o texto já formatado; anima só a parte numérica. Sem animação para quem pediu menos movimento.
const RX_NUM = /\d{1,3}(?:\.\d{3})+(?:,\d+)?|\d+(?:,\d+)?/
const lerNum = (txt) => {
  const m = String(txt).match(RX_NUM); if (!m) return null
  const [int, dec = ''] = m[0].split(',')
  return { antes: String(txt).slice(0, m.index), depois: String(txt).slice(m.index + m[0].length), v: Number(int.replace(/\./g, '') + (dec ? '.' + dec : '')), casas: dec.length }
}
const menosMovimento = () => { try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches } catch (e) { return true } }
export function Num({ children }) {
  const txt = String(children ?? '')
  const alvo = lerNum(txt)
  const [mostra, setMostra] = useState(() => (alvo && !menosMovimento() ? alvo.antes + (0).toLocaleString('pt-BR', { minimumFractionDigits: alvo.casas, maximumFractionDigits: alvo.casas }) + alvo.depois : txt))
  const anterior = useRef(alvo ? { ...alvo, v: 0 } : null)
  useEffect(() => {
    const ant = anterior.current; anterior.current = alvo
    if (!alvo || menosMovimento() || !ant || ant.antes !== alvo.antes || ant.depois !== alvo.depois || ant.v === alvo.v) { setMostra(txt); return }
    let raf; const ini = performance.now(), dur = 650, de = ant.v
    const passo = (t) => {
      const p = Math.min(1, (t - ini) / dur), e = 1 - Math.pow(1 - p, 3)
      setMostra(p >= 1 ? txt : alvo.antes + (de + (alvo.v - de) * e).toLocaleString('pt-BR', { minimumFractionDigits: alvo.casas, maximumFractionDigits: alvo.casas }) + alvo.depois)
      if (p < 1) raf = requestAnimationFrame(passo)
    }
    raf = requestAnimationFrame(passo)
    return () => cancelAnimationFrame(raf)
  }, [txt])
  return <span className="num"><span aria-hidden="true">{mostra}</span><span className="sr-only">{txt}</span></span>
}

// ---------- Confirmações dentro do app (no lugar das janelinhas do navegador) ----------
// Uso: if (!(await confirmar('Apagar?', { perigo: true, ok: 'Apagar' }))) return
//      const nome = await perguntar('Nome da pessoa')   → texto, ou null se cancelar
let abrirDialogo = null
const filaDialogos = []
function pedirDialogo(d) {
  return new Promise((res) => {
    const item = { ...d, res }
    if (abrirDialogo) abrirDialogo(item)
    else if (d.tipo === 'perguntar') res(window.prompt(d.msg, d.padrao || ''))   // reserva, se a tela ainda não montou
    else if (d.tipo === 'avisar') { window.alert(d.msg); res(true) }
    else res(window.confirm(d.msg))
  })
}
export const confirmar = (msg, o = {}) => pedirDialogo({ tipo: 'confirmar', msg, ...o })
export const perguntar = (msg, o = {}) => pedirDialogo({ tipo: 'perguntar', msg, ...o })
export const avisar = (msg, o = {}) => pedirDialogo({ tipo: 'avisar', msg, ...o })

function Dialogos() {
  const [d, setD] = useState(null)
  const [txt, setTxt] = useState('')
  const volta = useRef(null)
  const caixa = useRef(null)
  useEffect(() => {
    abrirDialogo = (item) => setD((atual) => { if (atual) { filaDialogos.push(item); return atual } volta.current = document.activeElement; setTxt(item.padrao || ''); return item })
    return () => { abrirDialogo = null }
  }, [])
  useEffect(() => {
    if (!d) return
    const t = setTimeout(() => { const el = caixa.current?.querySelector('textarea, input, .dlg-ok'); el?.focus(); if (el?.select && d.tipo === 'perguntar') el.select() }, 30)
    return () => clearTimeout(t)
  }, [d])
  if (!d) return null
  const fechar = (v) => {
    d.res(v)
    const prox = filaDialogos.shift()
    if (prox) { setTxt(prox.padrao || ''); setD(prox) } else { setD(null); try { volta.current?.focus() } catch (e) { /* noop */ } }
  }
  const cancelar = () => fechar(d.tipo === 'perguntar' ? null : d.tipo === 'avisar' ? true : false)
  const ok = () => fechar(d.tipo === 'perguntar' ? (txt.trim() ? txt.trim() : null) : true)
  const titulo = d.titulo || (d.tipo === 'avisar' ? 'Atenção' : d.tipo === 'perguntar' ? 'Preencha' : 'Confirmar')
  const teclas = (e) => {
    if (e.key === 'Escape') { e.preventDefault(); cancelar() }
    if (e.key === 'Tab') {   // mantém o foco dentro da caixa
      const f = [...caixa.current.querySelectorAll('button, input, textarea')]; if (!f.length) return
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus() }
      else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus() }
    }
  }
  return (
    <div className="modal-bg dlg-bg" onMouseDown={(e) => e.target === e.currentTarget && cancelar()} onKeyDown={teclas}>
      <form ref={caixa} className={'modal dlg' + (d.perigo ? ' perigo' : '')} role={d.tipo === 'perguntar' ? 'dialog' : 'alertdialog'} aria-modal="true" aria-labelledby="dlg-t" aria-describedby="dlg-m"
        onSubmit={(e) => { e.preventDefault(); if (d.tipo !== 'perguntar' || d.multilinha || txt.trim()) ok() }}>
        <h3 id="dlg-t">{titulo}</h3>
        <p id="dlg-m" className="dlg-msg">{d.msg}</p>
        {d.tipo === 'perguntar' && (d.multilinha
          ? <textarea className="dlg-campo" rows={6} value={txt} readOnly={d.somenteLeitura} onChange={(e) => setTxt(e.target.value)} aria-label={d.msg} />
          : <input className="dlg-campo" value={txt} onChange={(e) => setTxt(e.target.value)} aria-label={d.msg} placeholder={d.dica || ''} />)}
        <div className="modal-foot">
          {d.tipo !== 'avisar' && !d.somenteLeitura && <button type="button" className="ghost" onClick={cancelar}>{d.cancelar || 'Cancelar'}</button>}
          {d.perigo && d.tipo === 'confirmar' ? <SegurarBotao className="dlg-ok danger" onConfirmar={ok}>Segure para {(d.ok || 'Confirmar').replace(/^./, (c) => c.toLowerCase())}</SegurarBotao>
          : <button type="submit" className={'dlg-ok ' + (d.perigo ? 'danger' : 'primary')} disabled={d.tipo === 'perguntar' && !d.multilinha && !txt.trim()}>{d.ok || (d.tipo === 'avisar' || d.somenteLeitura ? 'Entendi' : d.tipo === 'perguntar' ? 'OK' : 'Confirmar')}</button>}
        </div>
      </form>
    </div>
  )
}

// ---------- Tema claro / escuro (vale para o app inteiro) ----------
const TEMA_KEY = 'pysk-tema'
export function lerTema() { try { return localStorage.getItem(TEMA_KEY) || localStorage.getItem('fin-tema') || 'claro' } catch (e) { return 'claro' } }
export function aplicarTema(t) {
  document.body.classList.toggle('tema-escuro', t === 'escuro')
  const m = document.querySelector('meta[name="theme-color"]'); if (m) m.setAttribute('content', t === 'escuro' ? '#0d0d0c' : '#141413')
}
export function useTema() {
  const [t, setT] = useState(lerTema)
  useEffect(() => { const f = () => setT(lerTema()); window.addEventListener('pysk-tema', f); return () => window.removeEventListener('pysk-tema', f) }, [])
  const trocar = () => { const n = lerTema() === 'escuro' ? 'claro' : 'escuro'; try { localStorage.setItem(TEMA_KEY, n) } catch (e) { /* noop */ } aplicarTema(n); window.dispatchEvent(new Event('pysk-tema')) }
  return [t, trocar]
}
export function TemaBotao({ className = 'fc-btn-ic', comTexto }) {
  const [t, trocar] = useTema()
  const escuro = t === 'escuro'
  return (
    <button className={className} onClick={trocar} aria-label={escuro ? 'Usar tema claro' : 'Usar tema escuro'} title="Tema claro/escuro">
      {escuro ? <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></svg>
        : <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" /></svg>}
      {comTexto && <span>{escuro ? 'Tema claro' : 'Tema escuro'}</span>}
    </button>
  )
}

// ---------- Componentes ----------
export const Page = ({ title, sub, actions, children }) => (
  <div className="page">
    <div className="page-head">
      <div><h1>{title}</h1>{sub && <p className="sub">{sub}</p>}</div>
      <div className="actions">{actions}</div>
    </div>
    {children}
  </div>
)
export const Card = ({ title, children, right, className = '' }) => (
  <section className={'card ' + className}>
    {(title || right) && <div className="card-head"><h3>{title}</h3>{right}</div>}
    {children}
  </section>
)
export const Kpi = ({ label, value, sub, tone }) => (
  <div className={'kpi ' + (tone || '')}><span className="kpi-l">{label}</span><strong className="kpi-v">{typeof value === 'string' || typeof value === 'number' ? <Num>{value}</Num> : value}</strong>{sub && <span className="kpi-s">{sub}</span>}</div>
)
export const Badge = ({ children, tone }) => {
  const t = tone || ({ OK: 'ok', Pago: 'ok', Recebido: 'ok', Entregue: 'ok', 'No prazo': 'ok', 'A vencer': 'ok', Finalizada: 'ok', 'Disponível para venda': 'ok',
    'SEM SALDO': 'bad', Vencido: 'bad', 'SALDO NEGATIVO': 'bad', Cancelado: 'bad', 'ESTOQUE BAIXO': 'warn', 'Vence em breve': 'warn', Pendente: 'warn',
    'Sem vencimento': 'warn', 'Em maceração': 'gold', 'Em produção': 'gold', 'Em filtragem': 'gold', Planejada: 'muted' }[children] || 'muted')
  return <span className={'badge ' + t}>{children}</span>
}
export function Table({ cols, rows, onRow, empty = 'Nenhum registro.', foot, keyField }) {
  return (
    <div className="table-wrap">
      <table>
        <thead><tr>{cols.map((c) => <th key={c.k || c.h} className={c.n ? 'n' : ''}>{c.h}</th>)}</tr></thead>
        <tbody>
          {rows.length === 0 && <tr><td colSpan={cols.length} className="empty">{empty}</td></tr>}
          {rows.map((r, i) => (
            <tr key={(keyField && r[keyField]) || i} onClick={onRow ? () => onRow(r) : undefined} className={onRow ? 'click' : ''}>
              {cols.map((c, ci) => <td key={c.k || c.h || ci} data-label={c.h || undefined} className={(c.n ? 'n' : '') + (ci === 0 ? ' first' : '')}>{c.r ? c.r(r) : r[c.k] ?? '—'}</td>)}
            </tr>
          ))}
        </tbody>
        {foot && <tfoot><tr>{foot.map((f, i) => <td key={i} data-label={i ? cols[i]?.h : undefined} className={(typeof f === 'string' && f.match(/[\d]/) ? 'n' : '') + (f === '' || f == null ? ' vazio' : '')}>{f}</td>)}</tr></tfoot>}
      </table>
    </div>
  )
}
export function Modal({ title, onClose, children, wide }) {
  return (
    <div className="modal-bg" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={'modal ' + (wide ? 'wide' : '')}>
        <div className="modal-head"><h3>{title}</h3><button className="ghost x" aria-label="Fechar" onClick={onClose}>✕</button></div>
        {children}
      </div>
    </div>
  )
}
export const Field = ({ label, children, hint, span }) => (
  <label className={'field ' + (span ? 'span' + span : '')}><span>{label}</span>{children}{hint && <small>{hint}</small>}</label>
)
export function Input({ value, onChange, type = 'text', ...p }) {
  return <input type={type} value={value ?? ''} onChange={(e) => onChange(type === 'number' ? (e.target.value === '' ? null : Number(e.target.value)) : e.target.value)} {...p} />
}
export function Select({ value, onChange, options, placeholder, ...p }) {
  return (
    <select value={value ?? ''} onChange={(e) => onChange(e.target.value || null)} {...p}>
      {placeholder !== undefined && <option value="">{placeholder}</option>}
      {options.map((o) => (typeof o === 'string' ? <option key={o} value={o}>{o}</option> : <option key={o.v} value={o.v}>{o.l}</option>))}
    </select>
  )
}
export const Tabs = ({ tabs, value, onChange }) => (
  <Deslizante className="tabs">{tabs.map((t) => <button key={t} className={value === t ? 'on' : ''} onClick={() => onChange(t)}>{t}</button>)}</Deslizante>
)
export const Loading = () => <div className="loading"><img src="./icons/mono-dourado.svg" alt="" width="72" height="68" className="pulse" /><p>Carregando…</p></div>

export const LISTAS = {
  canal: ['Instagram', 'WhatsApp', 'Boca a boca', 'Loja física', 'Marketplace', 'Feira/Evento', 'Outro'],
  publico: ['Masculino', 'Feminino', 'Unissex'],
  conc: ['Parfum', 'EDP+', 'EDP', 'EDT', 'Colônia'],
  stProd: ['Planejada', 'Em produção', 'Em maceração', 'Em filtragem', 'Finalizada', 'Disponível para venda'],
  stPed: ['Novo', 'Separado', 'Enviado', 'Entregue', 'Cancelado'],
  stPag: ['Pendente', 'Parcial', 'Recebido', 'Cancelado'],
  stProduto: ['Ativo', 'Em produção', 'Histórico (Lote 1)', 'Sem estoque', 'Cadastrado (sem produção)', 'Inativo'],
  tipoMov: ['Saldo Inicial', 'Entrada-Compra', 'Consumo-Produção', 'Perda', 'Ajuste+', 'Ajuste-'],
  tipoCompra: ['Matéria-prima', 'Embalagem', 'Equipamento', 'Despesa operacional'],
  catPagar: ['Matéria-prima', 'Embalagem', 'Equipamento', 'Despesa operacional', 'Despesa financeira'],
  unid: ['g', 'mL', 'un'],
}
