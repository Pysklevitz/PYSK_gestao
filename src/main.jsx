import React, { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter, NavLink, Navigate, Route, Routes, useNavigate, useLocation } from 'react-router-dom'
import './styles.css'
import { StoreProvider, useStore, Loading, TemaBotao, aplicarTema, lerTema } from './components/ui.jsx'
aplicarTema(lerTema())
import { MODO, supabase } from './lib/db.js'
import Dashboard from './pages/Dashboard.jsx'
import Hoje from './pages/Hoje.jsx'
import Caixa from './pages/Caixa.jsx'
import Financas from './pages/Financas.jsx'
import Usuarios from './pages/Usuarios.jsx'
import { Ic, Mono } from './components/icons.jsx'
import Produtos from './pages/Produtos.jsx'
import Vendas from './pages/Vendas.jsx'
import Estoque from './pages/Estoque.jsx'
import Producao from './pages/Producao.jsx'
import Simulador from './pages/Simulador.jsx'
import Relatorios from './pages/Relatorios.jsx'
import Clientes from './pages/Clientes.jsx'
import Financeiro from './pages/Financeiro.jsx'
import Configuracoes from './pages/Configuracoes.jsx'
import Login from './pages/Login.jsx'

// [rota, nome, ícone, quem vê: p = PYSK, f = finanças completas, c = cartões, a = administrador]
const NAV = [
  ['/', 'Início', 'inicio'], ['/financas', 'Finanças pessoais', 'financas', 'f'], ['/painel', 'Painel e números', 'painel'], ['/vendas', 'Vendas', 'vendas'], ['/clientes', 'Clientes e recompra', 'clientes'],
  ['/produtos', 'Produtos', 'produtos'], ['/estoque', 'Estoque', 'estoque'], ['/producao', 'Produção', 'producao'], ['/simulador', 'Simulador de preços', 'simulador'],
  ['/caixa', 'Caixa e salário', 'caixa'], ['/financeiro', 'Compras e financeiro', 'financeiro'], ['/relatorios', 'Relatórios', 'relatorios'], ['/config', 'Configurações', 'config'],
  ['/usuarios', 'Usuários', 'clientes', 'a'],
].map(([to, l, i, q = 'p']) => [to, l, i, q])
const pode = (acesso, q) => (q === 'p' ? acesso.pysk : q === 'f' ? acesso.fin : q === 'c' ? acesso.cartoes : q === 'a' ? acesso.admin : false)
const BARRA = ['/', '/vendas', '/clientes']

function Shell() {
  const { M, erro, acesso, perfil } = useStore()
  const [mais, setMais] = useState(false)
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
      <main><Routes><Route path="/financas/:aba" element={<Financas />} /><Route path="*" element={<Navigate to="/financas/cartoes" replace />} /></Routes></main>
    </div>
  )
  const MEU = NAV.filter((x) => pode(acesso, x[3]) || (x[3] === 'f' && acesso.cartoes))
  const item = ([to, l, i]) => <NavLink key={to} to={to} end={to === '/'}><span className="ic">{Ic[i]()}</span>{l}</NavLink>
  const bnav = (to, l, i) => <NavLink to={to} end={to === '/'} className="bn">{Ic[i]({ size: 22 })}<span>{l}</span></NavLink>
  const naBarra = BARRA.includes(loc.pathname)
  return (
    <div className="app">
      <aside>
        <div className="brand"><Mono size={38} /><div><span className="logo">PYSK</span><span className="maison">Maison Pysklevitz</span></div></div>
        <nav>{MEU.map(item)}</nav>
        <div className="aside-foot">
          <TemaBotao className="aside-tema" comTexto />
          {MODO === 'local' ? <span className="mode local">Modo local (demonstração)</span> : <span className="mode">Conectado ao banco</span>}
          {MODO === 'supabase' && <button className="ghost small" onClick={() => supabase.auth.signOut()}>Sair</button>}
        </div>
      </aside>
      <main>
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
          <Route path="/financas" element={<Financas />} />
          <Route path="/financas/:aba" element={<Financas />} />
          <Route path="/usuarios" element={acesso.admin ? <Usuarios /> : <Navigate to="/" replace />} />
          <Route path="/financeiro" element={<Financeiro />} />
          <Route path="/relatorios" element={<Relatorios />} />
          <Route path="/config" element={<Configuracoes />} />
        </Routes>
      </main>
      <nav className="bottom-nav" aria-label="Menu principal">
        {bnav('/', 'Início', 'inicio')}
        {bnav('/vendas', 'Vendas', 'vendas')}
        <button className="fab" aria-label="Nova venda" onClick={() => nav('/vendas?nova=1')}>{Ic.mais_({ size: 26 })}</button>
        {bnav('/clientes', 'Clientes', 'clientes')}
        <button className={'bn' + (!naBarra ? ' active' : '')} onClick={() => setMais(true)}>{Ic.mais({ size: 22 })}<span>Mais</span></button>
      </nav>
      {mais && <div className="sheet-bg" onMouseDown={(e) => e.target === e.currentTarget && setMais(false)}>
        <div className="sheet">
          <div className="sheet-head"><Mono size={28} /><b>PYSK</b><button className="ghost small" aria-label="Fechar" onClick={() => setMais(false)}>{Ic.fechar({ size: 18 })}</button></div>
          <div className="sheet-grid">{MEU.filter(([to]) => !BARRA.includes(to)).map(([to, l, i]) => <NavLink key={to} to={to} className="sheet-item"><span className="ic">{Ic[i]({ size: 22 })}</span>{l}</NavLink>)}</div>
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
