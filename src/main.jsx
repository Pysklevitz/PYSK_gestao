import React, { Suspense, lazy, useCallback, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { HashRouter, NavLink, Navigate, Route, Routes, useNavigate, useLocation } from 'react-router-dom'
import './styles.css'
import { StoreProvider, useStore, Loading, TemaBotao, aplicarTema, lerTema } from './components/ui.jsx'
aplicarTema(lerTema())
import { MODO, supabase } from './lib/db.js'
import Busca, { useAtalhoBusca } from './components/Busca.jsx'
import { Ic, Mono } from './components/icons.jsx'
import Login from './pages/Login.jsx'

// Cada tela é baixada só quando é aberta: o app abre mais rápido.
// Se o app foi atualizado enquanto estava aberto, a tela antiga pode não existir mais: recarrega uma vez para pegar a versão nova.
const tela = (abrir) => lazy(() => abrir().then((m) => { try { sessionStorage.removeItem('pysk-recarregou') } catch (e) { /* noop */ } return m }).catch((err) => {
  let ja = false; try { ja = sessionStorage.getItem('pysk-recarregou') === '1'; sessionStorage.setItem('pysk-recarregou', '1') } catch (e) { /* noop */ }
  if (!ja) { location.reload(); return new Promise(() => {}) }
  throw err
}))
const Dashboard = tela(() => import('./pages/Dashboard.jsx'))
const Hoje = tela(() => import('./pages/Hoje.jsx'))
const Caixa = tela(() => import('./pages/Caixa.jsx'))
const Financas = tela(() => import('./pages/Financas.jsx'))
const Usuarios = tela(() => import('./pages/Usuarios.jsx'))
const Produtos = tela(() => import('./pages/Produtos.jsx'))
const Vendas = tela(() => import('./pages/Vendas.jsx'))
const Estoque = tela(() => import('./pages/Estoque.jsx'))
const Producao = tela(() => import('./pages/Producao.jsx'))
const Simulador = tela(() => import('./pages/Simulador.jsx'))
const Relatorios = tela(() => import('./pages/Relatorios.jsx'))
const Clientes = tela(() => import('./pages/Clientes.jsx'))
const Financeiro = tela(() => import('./pages/Financeiro.jsx'))
const Configuracoes = tela(() => import('./pages/Configuracoes.jsx'))

// O app tem dois espaços: Perfumes (Maison PYSK) e Finanças pessoais, cada um com o seu Início.
// [rota, nome, ícone, quem vê: p = PYSK, f = finanças completas, c = cartões, a = administrador]
const NAV_PERF = [
  ['/', 'Início', 'inicio'], ['/painel', 'Painel e números', 'painel'], ['/vendas', 'Vendas', 'vendas'], ['/clientes', 'Clientes e recompra', 'clientes'],
  ['/produtos', 'Produtos', 'produtos'], ['/estoque', 'Estoque', 'estoque'], ['/producao', 'Produção', 'producao'], ['/simulador', 'Simulador de preços', 'simulador'],
  ['/caixa', 'Caixa e salário', 'caixa'], ['/financeiro', 'Compras e financeiro', 'financeiro'], ['/relatorios', 'Relatórios', 'relatorios'],
].map(([to, l, i, q = 'p']) => [to, l, i, q])
const NAV_FIN = [
  ['/financas/visao', 'Início', 'inicio'], ['/financas/agenda', 'Calendário', 'calendario'], ['/financas/lancamentos', 'Lançamentos', 'lista'], ['/financas/cartoes', 'Cartões', 'cartao', 'c'],
  ['/financas/contas', 'Contas', 'conta'], ['/financas/categorias', 'Categorias', 'grade'], ['/financas/relatorios', 'Relatórios', 'relatorios'], ['/financas/fixos', 'Fixos e assinaturas', 'repete'],
  ['/financas/terceiros', 'Terceiros', 'pessoas'], ['/financas/planejamento', 'Planejamento', 'alvo'], ['/financas/inteligencia', 'Inteligência', 'raio'],
].map(([to, l, i, q = 'f']) => [to, l, i, q])
// Transição suave entre telas (View Transitions). Sem suporte no navegador ou com "reduzir movimento": troca direto.
const vtOk = () => { try { return !!document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches } catch (e) { return false } }
function transicao(mudar) {
  if (!vtOk()) return mudar()
  const html = document.documentElement
  html.classList.add('vt')
  try { document.startViewTransition(() => flushSync(mudar)).finished.finally(() => html.classList.remove('vt')) } catch (e) { html.classList.remove('vt'); mudar() }
}
const NAV_PE = [['/config', 'Configurações', 'config', 'p'], ['/usuarios', 'Usuários', 'clientes', 'a']]
const NAV = [...NAV_PERF, ...NAV_FIN, ...NAV_PE]
const pode = (acesso, q) => (q === 'p' ? acesso.pysk : q === 'f' ? acesso.fin : q === 'c' ? acesso.cartoes : q === 'a' ? acesso.admin : false)
// enquanto uma tela é baixada (fração de segundo; só na primeira vez)
const Carregando = () => (
  <div className="tela-carregando" role="status" aria-label="Carregando">
    <div className="esq esq-titulo" /><div className="esq-linha"><div className="esq esq-kpi" /><div className="esq esq-kpi" /><div className="esq esq-kpi" /><div className="esq esq-kpi" /></div><div className="esq esq-bloco" />
  </div>
)
// sabe se o aparelho está sem internet (para avisar antes de alguém tentar salvar)
function useOnline() {
  const [on, setOn] = useState(typeof navigator === 'undefined' ? true : navigator.onLine !== false)
  useEffect(() => { const a = () => setOn(true), b = () => setOn(false); window.addEventListener('online', a); window.addEventListener('offline', b); return () => { window.removeEventListener('online', a); window.removeEventListener('offline', b) } }, [])
  return on
}
const BARRA = ['/', '/vendas', '/clientes', '/financas/visao', '/financas/lancamentos', '/financas/cartoes']

function Shell() {
  const { M, erro, acesso, perfil } = useStore()
  const [mais, setMais] = useState(false)
  const [busca, setBusca] = useState(false)
  const abrirBusca = useCallback(() => { setMais(false); setBusca(true) }, [])
  useAtalhoBusca(abrirBusca)
  const online = useOnline()
  const nav = useNavigate()
  const loc = useLocation()
  useEffect(() => { setMais(false); window.scrollTo(0, 0) }, [loc.pathname])
  if (erro) return <div className="loading"><Mono size={64} /><p className="err">Erro ao carregar dados: {erro}</p><p>Confira o schema.sql/seed.sql no Supabase e as variáveis do .env.</p></div>
  if (!M || !perfil) return <Loading />
  const sair = MODO === 'supabase' && <button className="ghost small" onClick={() => supabase.auth.signOut()}>Sair</button>
  if (!acesso.pysk && !acesso.cartoes) return <div className="loading"><Mono size={64} /><p><b>Seu acesso ainda não foi liberado.</b></p><p className="muted">Peça ao administrador para liberar o seu e-mail ({perfil.email}) em Usuários.</p>{sair}</div>
  if (!acesso.pysk) return (
    <div className="app so-cartoes">
      <header className="topo-simples"><Mono size={28} /><b>PYSK · Cartões</b><span style={{ marginLeft: 'auto' }}>{sair}</span></header>
      <main><Suspense fallback={<Carregando />}><Routes><Route path="/financas/:aba" element={<Financas />} /><Route path="*" element={<Navigate to="/financas/cartoes" replace />} /></Routes></Suspense></main>
    </div>
  )
  const vê = (x) => pode(acesso, x[3]) || (x[3] === 'c' && acesso.fin)
  const MEU = NAV.filter(vê)
  const perf = NAV_PERF.filter(vê), fin = NAV_FIN.filter(vê), pe = NAV_PE.filter(vê)
  const espaco = loc.pathname.startsWith('/financas') ? 'fin' : 'perf'
  const doEspaco = espaco === 'fin' ? fin : perf
  const doisEspacos = perf.length > 0 && fin.length > 0
  const trocar = (e) => transicao(() => nav(e === 'fin' ? (fin[0]?.[0] || '/financas/cartoes') : '/'))
  const ir = (to) => (e) => { if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || !vtOk()) return; e.preventDefault(); transicao(() => nav(to)) }
  const item = ([to, l, i]) => <NavLink key={to} to={to} end={to === '/'} onClick={ir(to)}><span className="ic">{Ic[i]()}</span>{l}</NavLink>
  const bnav = (to, l, i) => <NavLink to={to} end={to === '/'} className="bn" onClick={ir(to)}>{Ic[i]({ size: 22 })}<span>{l}</span></NavLink>
  const naBarra = BARRA.includes(loc.pathname)
  return (
    <div className="app">
      <button type="button" className="pular" onClick={() => document.getElementById('conteudo')?.focus()}>Pular para o conteúdo</button>
      <aside>
        <div className="brand"><Mono size={38} /><div><span className="logo">PYSK</span><span className="maison">Maison Pysklevitz</span></div></div>
        <button type="button" className="aside-busca" onClick={abrirBusca}><span className="ic">{Ic.busca({ size: 18 })}</span>Buscar<kbd>Ctrl K</kbd></button>
        {doisEspacos && <div className="espacos" role="group" aria-label="Espaço">
          <button className={espaco === 'perf' ? 'on' : ''} aria-pressed={espaco === 'perf'} onClick={() => trocar('perf')}>{Ic.produtos({ size: 16 })}Perfumes</button>
          <button className={espaco === 'fin' ? 'on' : ''} aria-pressed={espaco === 'fin'} onClick={() => trocar('fin')}>{Ic.financas({ size: 16 })}Finanças</button>
          <span className="espacos-pilula" style={{ transform: espaco === 'fin' ? 'translateX(100%)' : 'none' }} aria-hidden="true" />
        </div>}
        <div className="nav-sec">{espaco === 'fin' ? 'Finanças pessoais' : 'Maison PYSK · perfumes'}</div>
        <nav key={espaco} className="nav-espaco">{doEspaco.map(item)}</nav>
        <nav className="nav-pe">{pe.map(item)}</nav>
        <div className="aside-foot">
          <TemaBotao className="aside-tema" comTexto />
          {MODO === 'local' ? <span className="mode local">Modo local (demonstração)</span> : <span className="mode">Conectado ao banco</span>}
          {MODO === 'supabase' && <button className="ghost small" onClick={() => supabase.auth.signOut()}>Sair</button>}
        </div>
      </aside>
      <main id="conteudo" tabIndex={-1}>
        <Suspense fallback={<Carregando />}>
        <div className="tela-anim" key={loc.pathname}>
        <Routes>
          <Route path="/" element={<Hoje />} />
          <Route path="/painel" element={<Dashboard />} />
          <Route path="/vendas" element={<Vendas />} />
          <Route path="/clientes" element={<Clientes />} />
          <Route path="/produtos" element={<Produtos />} />
          <Route path="/estoque" element={<Estoque />} />
          <Route path="/producao" element={<Producao />} />
          <Route path="/simulador" element={<Simulador />} />
          <Route path="/caixa" element={<Caixa />} />
          <Route path="/financas" element={<Navigate to={acesso.fin ? '/financas/visao' : '/financas/cartoes'} replace />} />
          <Route path="/financas/:aba" element={<Financas />} />
          <Route path="/usuarios" element={acesso.admin ? <Usuarios /> : <Navigate to="/" replace />} />
          <Route path="/financeiro" element={<Financeiro />} />
          <Route path="/relatorios" element={<Relatorios />} />
          <Route path="/config" element={<Configuracoes />} />
        </Routes>
        </div>
        </Suspense>
      </main>
      <nav className="bottom-nav" aria-label="Menu principal">
        {espaco === 'fin' ? <>
          {bnav('/financas/visao', 'Início', 'inicio')}
          {bnav('/financas/lancamentos', 'Lançamentos', 'lista')}
          <button className="fab" aria-label="Novo lançamento" onClick={() => nav('/financas/lancamentos?novo=1')}>{Ic.mais_({ size: 26 })}</button>
          {bnav('/financas/cartoes', 'Cartões', 'cartao')}
        </> : <>
          {bnav('/', 'Início', 'inicio')}
          {bnav('/vendas', 'Vendas', 'vendas')}
          <button className="fab" aria-label="Nova venda" onClick={() => nav('/vendas?nova=1')}>{Ic.mais_({ size: 26 })}</button>
          {bnav('/clientes', 'Clientes', 'clientes')}
        </>}
        <button className={'bn' + (!naBarra ? ' active' : '')} onClick={() => setMais(true)}>{Ic.mais({ size: 22 })}<span>Mais</span></button>
      </nav>
      <Busca aberta={busca} onFechar={() => setBusca(false)} telas={MEU} />
      {!online && <div className="sem-internet" role="status">Sem internet. Você pode consultar o que já está na tela, mas nada novo será salvo até a conexão voltar.</div>}
      {mais && <div className="sheet-bg" onMouseDown={(e) => e.target === e.currentTarget && setMais(false)}>
        <div className="sheet">
          <div className="sheet-head"><Mono size={28} /><b>PYSK</b><button className="ghost small" aria-label="Fechar" onClick={() => setMais(false)}>{Ic.fechar({ size: 18 })}</button></div>
          <button type="button" className="sheet-busca" onClick={abrirBusca}>{Ic.busca({ size: 18 })} Buscar ou lançar…</button>
          {doisEspacos && <div className="espacos sheet-espacos" role="group" aria-label="Espaço">
            <button className={espaco === 'perf' ? 'on' : ''} onClick={() => trocar('perf')}>{Ic.produtos({ size: 16 })}Perfumes</button>
            <button className={espaco === 'fin' ? 'on' : ''} onClick={() => trocar('fin')}>{Ic.financas({ size: 16 })}Finanças</button>
            <span className="espacos-pilula" style={{ transform: espaco === 'fin' ? 'translateX(100%)' : 'none' }} aria-hidden="true" />
          </div>}
          <div className="sheet-grid">{[...doEspaco, ...pe].filter(([to]) => !BARRA.includes(to)).map(([to, l, i]) => <NavLink key={to} to={to} className="sheet-item" onClick={ir(to)}><span className="ic">{Ic[i]({ size: 22 })}</span>{l}</NavLink>)}</div>
          <div className="sheet-foot">
            <TemaBotao className="ghost small sheet-tema" comTexto />
            {MODO === 'local' ? <span className="mode local">Modo local (demonstração)</span> : <span className="mode">Conectado ao banco</span>}
            {MODO === 'supabase' && <button className="ghost small" onClick={() => supabase.auth.signOut()}>{Ic.sair({ size: 16 })} Sair</button>}
          </div>
        </div>
      </div>}
    </div>
  )
}

function Root() {
  const [sessao, setSessao] = useState(MODO === 'local' ? 'local' : undefined)
  const [novaSenha, setNovaSenha] = useState(false)
  useEffect(() => {
    if (MODO === 'local') return
    supabase.auth.getSession().then(({ data }) => setSessao(data.session))
    const { data: sub } = supabase.auth.onAuthStateChange((e, s) => { setSessao(s); if (e === 'PASSWORD_RECOVERY') setNovaSenha(true) })
    return () => sub.subscription.unsubscribe()
  }, [])
  if (sessao === undefined) return <Loading />
  if (!sessao) return <Login />
  if (novaSenha) return <NovaSenha onPronto={() => setNovaSenha(false)} />
  return <StoreProvider><HashRouter><Shell /></HashRouter></StoreProvider>
}

function NovaSenha({ onPronto }) {
  const [s1, setS1] = useState(''); const [msg, setMsg] = useState(null)
  return (
    <div className="login"><form onSubmit={async (e) => { e.preventDefault(); const { error } = await supabase.auth.updateUser({ password: s1 }); if (error) setMsg(error.message); else onPronto() }}>
      <div className="mark"><img src="./icons/mono-dourado.svg" alt="" width="64" height="61" /><span>PYSK</span></div>
      <label className="field"><span>Nova senha</span><input type="password" minLength={6} required value={s1} onChange={(e) => setS1(e.target.value)} /></label>
      <button className="primary" type="submit">Salvar nova senha</button>{msg && <p className="note">{msg}</p>}
    </form></div>
  )
}

createRoot(document.getElementById('root')).render(<Root />)

// App instalável (ícone na tela inicial)
if ('serviceWorker' in navigator && import.meta.env.PROD) window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}))
