import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { loadAll, inserir, atualizar, atualizarVarios, excluir, carregarPerfil, pegarTocadas } from '../lib/db.js'
import { modelo } from '../lib/calc.js'
import { finModelo } from '../lib/financas.js'

// ---------- Store global ----------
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
  const notify = (msg, tipo = 'ok') => { setToast({ msg, tipo }); setTimeout(() => setToast(null), 3800) }
  // Depois de salvar, relê só as tabelas que mudaram (antes relia o banco inteiro a cada clique)
  const atualizarTocadas = async () => {
    const lista = pegarTocadas()
    if (!lista.length) return
    const parcial = await loadAll(perfilRef.current, lista)
    setDb((d) => ({ ...d, ...parcial }))
  }
  const acao = async (fn, ok) => {
    pegarTocadas()
    try { await fn(); await atualizarTocadas(); if (ok) notify(ok); return true }
    catch (e) { try { await atualizarTocadas() } catch (e2) { /* noop */ } notify(e.message, 'erro'); return false }
  }
  const api = {
    db, M, F, perfil, acesso, erro, recarregar, notify,
    updMany: (t, ks, p, ok = 'Alterações salvas.') => acao(() => atualizarVarios(t, ks, p), ok),
    add: (t, r, ok = 'Registro salvo.') => acao(() => inserir(t, r), ok),
    upd: (t, k, p, ok = 'Alterações salvas.') => acao(() => atualizar(t, k, p), ok),
    del: (t, k, ok = 'Registro excluído.') => acao(() => excluir(t, k), ok),
    run: acao,
  }
  return <Ctx.Provider value={api}>{children}{toast && <div className={'toast ' + toast.tipo}>{toast.msg}</div>}</Ctx.Provider>
}
export const useStore = () => useContext(Ctx)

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
  <div className={'kpi ' + (tone || '')}><span className="kpi-l">{label}</span><strong className="kpi-v">{value}</strong>{sub && <span className="kpi-s">{sub}</span>}</div>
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
  <div className="tabs">{tabs.map((t) => <button key={t} className={value === t ? 'on' : ''} onClick={() => onChange(t)}>{t}</button>)}</div>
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
