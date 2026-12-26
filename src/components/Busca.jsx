// Busca rápida (Ctrl+K): telas, ações, clientes, produtos, pedidos e lançamentos — e lançamento em uma linha
import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useStore } from './ui.jsx'
import { Ic } from './icons.jsx'
import { lerLinhaRapida } from '../lib/rapido.js'
import { brl, dt } from '../lib/format.js'

const NovoLanc = lazy(() => import('../pages/fin/Lancamentos.jsx').then((m) => ({ default: m.NovoLanc })))
const sem = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

export function useAtalhoBusca(abrir) {
  useEffect(() => {
    const f = (e) => { if ((e.ctrlKey || e.metaKey) && sem(e.key) === 'k') { e.preventDefault(); abrir() } }
    window.addEventListener('keydown', f)
    return () => window.removeEventListener('keydown', f)
  }, [abrir])
}

export default function Busca({ aberta, onFechar, telas }) {
  const { M, F, acesso } = useStore()
  const nav = useNavigate()
  const [q, setQ] = useState('')
  const [sel, setSel] = useState(0)
  const [lanc, setLanc] = useState(null)   // abre o Novo lançamento já preenchido
  const campo = useRef(null)
  const volta = useRef(null)
  useEffect(() => { if (aberta) volta.current = document.activeElement }, [aberta])

  const itens = useMemo(() => {
    if (!aberta) return []
    const termo = sem(q.trim())
    const out = []
    const ir = (to) => () => nav(to)
    // 1) lançamento em uma linha
    const rap = acesso.fin ? lerLinhaRapida(q) : null
    if (rap && rap.descricao) {
      const partes = [rap.descricao, brl(rap.valor), rap.conta || 'conta a escolher', rap.parcelas > 1 ? `${rap.parcelas}x` : null, rap.data ? dt(rap.data) : null].filter(Boolean)
      out.push({ g: 'Lançar', l: `${rap.tipo === 'Receita' ? 'Receita' : 'Gasto'}: ${partes.join(' · ')}`, d: 'Enter abre o lançamento para conferir', ic: 'financas',
        fazer: () => { const ini = { descricao: rap.descricao, valor: String(rap.valor), tipo: rap.tipo, parcelas: rap.parcelas, _auto: true }; if (rap.conta) ini.conta = rap.conta; if (rap.data) ini.data = rap.data; setLanc(ini) }, manter: true })
    }
    // 2) ações
    const acoes = []
    if (acesso.pysk) acoes.push({ l: 'Nova venda', ic: 'vendas', fazer: ir('/vendas?nova=1'), k: 'nova venda registrar pedido' })
    if (acesso.fin) acoes.push({ l: 'Novo lançamento', ic: 'financas', fazer: () => setLanc({}), manter: true, k: 'novo lancamento gasto despesa receita' })
    if (acesso.fin) acoes.push({ l: 'Revisão rápida dos lançamentos', ic: 'financas', fazer: ir('/financas/lancamentos?revisao=1'), k: 'revisar revisao classificar categoria pendentes' })
    if (acesso.fin) acoes.push({ l: 'Importar fatura ou extrato', ic: 'financas', fazer: ir('/financas/lancamentos'), k: 'importar fatura extrato ofx excel' })
    acoes.filter((a) => !termo || sem(a.l + ' ' + a.k).includes(termo)).forEach((a) => out.push({ ...a, g: 'Ações' }))
    // 3) telas
    telas.filter(([, l]) => !termo || sem(l).includes(termo)).forEach(([to, l, i]) => out.push({ g: 'Ir para', l, ic: i, fazer: ir(to) }))
    if (acesso.fin || acesso.cartoes) [['visao', 'Finanças · Dashboard'], ['agenda', 'Finanças · Calendário (linha do tempo)'], ['contas', 'Finanças · Contas'], ['cartoes', 'Finanças · Cartões'], ['lancamentos', 'Finanças · Lançamentos'], ['fixos', 'Finanças · Fixos e assinaturas'], ['terceiros', 'Finanças · Terceiros'], ['planejamento', 'Finanças · Planejamento']]
      .filter(([k]) => acesso.fin || k === 'cartoes').filter(([, l]) => termo && sem(l).includes(termo)).forEach(([k, l]) => out.push({ g: 'Ir para', l, ic: 'financas', fazer: ir('/financas/' + k) }))
    // 4) dados (só com 2+ letras)
    if (termo.length >= 2) {
      if (acesso.pysk && M) {
        M.clientes.filter((c) => sem(c.nome).includes(termo)).slice(0, 5).forEach((c) => out.push({ g: 'Clientes', l: c.nome, d: c.telefone || c.cidade || '', ic: 'clientes', fazer: ir('/clientes') }))
        M.produtos.filter((p) => sem(p.nome + ' ' + p.sku).includes(termo)).slice(0, 5).forEach((p) => out.push({ g: 'Produtos', l: p.nome, d: `${M.pa.find((x) => x.sku === p.sku)?.disponivel ?? 0} em estoque`, ic: 'produtos', fazer: ir('/produtos') }))
        const vistos = new Set()
        M.vendas.filter((v) => sem(v.pedido).includes(termo) && !vistos.has(v.pedido) && vistos.add(v.pedido)).slice(0, 5)
          .forEach((v) => out.push({ g: 'Pedidos', l: v.pedido, d: `${dt(v.data)} · ${M.produtosMap[v.sku]?.nome || ''}`, ic: 'vendas', fazer: ir('/vendas?busca=' + encodeURIComponent(v.pedido)) }))
      }
      if (acesso.fin && F && !rap) {
        const vistos = new Set()
        F.L.filter((l) => sem(l.descricao).includes(termo)).sort((a, b) => b.data.localeCompare(a.data)).filter((l) => { const k = sem(l.descricao); if (vistos.has(k)) return false; vistos.add(k); return true }).slice(0, 5)
          .forEach((l) => out.push({ g: 'Lançamentos', l: l.descricao, d: `${dt(l.data)} · ${brl(l.valor)} · ${l.conta}`, ic: 'financas', fazer: ir('/financas/lancamentos?busca=' + encodeURIComponent(l.descricao)) }))
      }
    }
    return out.slice(0, 30)
  }, [aberta, q, M, F, acesso, telas])

  useEffect(() => { setSel(0) }, [q])
  const fechar = () => { onFechar(); setQ(''); setSel(0); try { volta.current?.focus() } catch (e) { /* noop */ } }
  const executar = (it) => { if (!it) return; it.fazer(); if (!it.manter) fechar() }
  const teclas = (e) => {
    if (e.key === 'Escape') { e.preventDefault(); fechar() }
    else if (e.key === 'ArrowDown') { e.preventDefault(); setSel((s) => Math.min(itens.length - 1, s + 1)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setSel((s) => Math.max(0, s - 1)) }
    else if (e.key === 'Enter') { e.preventDefault(); executar(itens[sel]) }
  }
  useEffect(() => { document.getElementById('busca-op-' + sel)?.scrollIntoView({ block: 'nearest' }) }, [sel])

  if (lanc) return <Suspense fallback={null}><NovoLanc inicial={lanc} onClose={() => { setLanc(null); fechar() }} /></Suspense>
  if (!aberta) return null
  let grupo = null
  return (
    <div className="modal-bg busca-bg" onMouseDown={(e) => e.target === e.currentTarget && fechar()}>
      <div className="busca" role="dialog" aria-modal="true" aria-label="Busca rápida">
        <div className="busca-campo">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
          <input ref={campo} autoFocus value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={teclas} placeholder={acesso.fin ? 'Buscar ou lançar: "mercado 85,90 nubank"' : 'Buscar telas, clientes, produtos, pedidos…'}
            role="combobox" aria-expanded="true" aria-controls="busca-lista" aria-activedescendant={itens.length ? 'busca-op-' + sel : undefined} aria-autocomplete="list" />
          <kbd>Esc</kbd>
          <button type="button" className="busca-fechar" aria-label="Fechar busca" onClick={fechar}>{Ic.fechar({ size: 18 })}</button>
        </div>
        <ul id="busca-lista" className="busca-lista" role="listbox">
          {itens.length === 0 && <li className="busca-vazio">Nada encontrado para “{q}”.</li>}
          {itens.map((it, i) => {
            const cab = it.g !== grupo; grupo = it.g
            return (
              <React.Fragment key={i}>
                {cab && <li className="busca-grupo" role="presentation">{it.g}</li>}
                <li id={'busca-op-' + i} role="option" aria-selected={i === sel} className={'busca-op' + (i === sel ? ' on' : '') + (it.g === 'Lançar' ? ' lancar' : '')}
                  onMouseMove={() => sel !== i && setSel(i)} onClick={() => executar(it)}>
                  <span className="ic">{(Ic[it.ic] || Ic.seta)({ size: 18 })}</span>
                  <span className="t"><b>{it.l}</b>{it.d && <small>{it.d}</small>}</span>
                  {i === sel && <span className="enter" aria-hidden="true">↵</span>}
                </li>
              </React.Fragment>
            )
          })}
        </ul>
        {acesso.fin && <div className="busca-dica">Dica: digite o gasto numa linha — <i>uber 23,40 pix nubank ontem</i> ou <i>jaqueta 600 itau 3x</i></div>}
      </div>
    </div>
  )
}
