// PYSK Gestão — protótipo de UI/UX (demonstração isolada; não usa o banco, o login nem o app real)
import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import './estilo.css'
import { Ic, Kbd, Camada, AvisoProvider, useAviso, menosMovimento } from './ui.jsx'
import { LANCAMENTOS } from './dados.js'
import { Visao, Lancamentos, Contas, Categorias, Relatorios, Historico, Negocio, Config } from './telas.jsx'
import { Composer, Editar } from './lancar.jsx'
import Proposta from './proposta.jsx'

const NAV = [
  { sec: 'Finanças', itens: [['visao', 'Visão geral', 'casa'], ['lancamentos', 'Lançamentos', 'lista'], ['contas', 'Contas e cartões', 'cartao'], ['categorias', 'Categorias', 'grade'], ['relatorios', 'Relatórios', 'grafico'], ['historico', 'Histórico', 'relogio']] },
  { sec: 'Maison PYSK', itens: [['negocio', 'Negócio', 'frasco']] },
]
const PE = [['config', 'Configurações', 'engrenagem'], ['proposta', 'Sobre a proposta', 'estrela']]
const TITULOS = Object.fromEntries([...NAV.flatMap((s) => s.itens), ...PE].map(([k, t]) => [k, t]))
const rotaDaUrl = () => (location.hash.replace(/^#\/?/, '') || 'visao').split('?')[0]

function App() {
  const avisar = useAviso()
  const [rota, setRota] = useState(rotaDaUrl)
  const [tema, setTema] = useState(() => localStorage.getItem('pysk-proto-tema') || 'escuro')
  const [recolhida, setRecolhida] = useState(false)
  const [mov, setMov] = useState('normal')
  const [dens, setDens] = useState('confortavel')
  const [lancs, setLancs] = useState(LANCAMENTOS)
  const [novoAberto, setNovoAberto] = useState(false)
  const [editId, setEditId] = useState(null)
  const [cmdk, setCmdk] = useState(false)
  const [carregando, setCarregando] = useState(false)
  const [mais, setMais] = useState(false)

  useEffect(() => { document.documentElement.dataset.tema = tema; try { localStorage.setItem('pysk-proto-tema', tema) } catch (e) { /* noop */ } }, [tema])
  useEffect(() => { document.documentElement.dataset.movimento = mov === 'reduzido' ? 'reduzido' : '' }, [mov])
  useEffect(() => { document.documentElement.dataset.densidade = dens }, [dens])
  useEffect(() => { const f = () => setRota(rotaDaUrl()); window.addEventListener('hashchange', f); return () => window.removeEventListener('hashchange', f) }, [])

  // troca de tela com View Transitions (Chrome, Edge e Safari recentes); sem suporte ou com menos movimento, troca direto
  const ir = useCallback((r) => {
    if (r === rota) return
    const mudar = () => { flushSync(() => setRota(r)); history.replaceState(null, '', '#/' + r); window.scrollTo(0, 0) }
    if (document.startViewTransition && !menosMovimento()) document.startViewTransition(mudar)
    else mudar()
  }, [rota])

  // atalhos: Ctrl/⌘+K busca · N novo lançamento · [ recolhe o menu
  useEffect(() => {
    const f = (e) => {
      const digitando = /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setCmdk(true) }
      else if (!digitando && !e.ctrlKey && !e.metaKey && e.key.toLowerCase() === 'n' && !document.querySelector('.camada')) { e.preventDefault(); setNovoAberto(true) }
      else if (!digitando && e.key === '[') setRecolhida((x) => !x)
    }
    window.addEventListener('keydown', f); return () => window.removeEventListener('keydown', f)
  }, [])

  const adicionar = (l) => { setLancs((x) => [{ ...l, id: 'n' + Date.now(), novo: true }, ...x]); avisar('Adicionado só nesta demonstração. Nada foi gravado no seu app.', 'demo') }
  const atualizar = (id, patch, msg) => { setLancs((x) => x.map((l) => (l.id === id ? { ...l, ...patch } : l))); if (msg) avisar(msg, 'demo') }
  const remover = (id) => { const antes = lancs; setLancs((x) => x.filter((l) => l.id !== id)); avisar('Removido desta demonstração.', 'demo', { rotulo: 'Desfazer', fn: () => setLancs(antes) }) }
  const revisar = lancs.filter((l) => l.status === 'revisar').length

  const ctx = { ir, lancs, adicionar, atualizar, remover, abrirNovo: () => setNovoAberto(true), editar: setEditId, tema, setTema, mov, setMov, dens, setDens, carregando, simularCarregamento: () => { setCarregando(true); setTimeout(() => setCarregando(false), 1400) } }
  const Tela = { visao: Visao, lancamentos: Lancamentos, contas: Contas, categorias: Categorias, relatorios: Relatorios, historico: Historico, negocio: Negocio, config: Config, proposta: Proposta }[rota] || Visao
  const item = ([k, t, ic]) => (
    <button key={k} className={'nav-it' + (rota === k ? ' on' : '')} onClick={() => ir(k)} aria-current={rota === k ? 'page' : undefined} title={recolhida ? t : undefined}>
      <span className="ic"><Ic n={ic} /></span><span className="nav-rot">{t}</span>
      {k === 'lancamentos' && revisar > 0 && <span className="cont" aria-label={`${revisar} para revisar`}>{revisar}</span>}
    </button>
  )
  return (
    <div className={'app' + (recolhida ? ' recolhida' : '')}>
      <aside className="lado" aria-label="Menu principal">
        <div className="marca-lado">
          <img src="../icons/mono-dourado.svg" alt="" />
          <div className="txt"><span className="nome">PYSK</span><span className="sub">Gestão</span></div>
        </div>
        <button className="busca-lado" onClick={() => setCmdk(true)}><Ic n="busca" s={16} /><span className="txt">Buscar ou lançar</span><Kbd>Ctrl K</Kbd></button>
        {NAV.map((s) => <nav key={s.sec} aria-label={s.sec}><div className="nav-sec">{s.sec}</div>{s.itens.map(item)}</nav>)}
        <div className="lado-pe">
          {PE.map(item)}
          <button className="nav-it" onClick={() => setRecolhida((x) => !x)} title="Recolher menu ( [ )"><span className="ic" style={{ transform: recolhida ? 'scaleX(-1)' : undefined }}><Ic n="recolher" /></span><span className="nav-rot">Recolher menu</span></button>
        </div>
      </aside>
      <div className="principal">
        <header className="topo">
          <div className="migalha"><span className="so-desk">PYSK</span><span className="so-desk"><Ic n="seta" s={14} /></span><b>{TITULOS[rota]}</b></div>
          <div className="espaco" />
          <span className="demo-selo" title="Tudo nesta prévia usa dados fictícios. Nada é gravado."><Ic n="info" s={14} w={2.2} />Demonstração · dados fictícios</span>
          <button className="bt-ic so-desk" onClick={() => setCmdk(true)} aria-label="Buscar (Ctrl K)"><Ic n="busca" /></button>
          <button className="bt-ic" onClick={() => setTema(tema === 'escuro' ? 'claro' : 'escuro')} aria-label={tema === 'escuro' ? 'Usar tema claro' : 'Usar tema escuro'}><Ic n={tema === 'escuro' ? 'sol' : 'lua'} /></button>
          <button className="bt pri so-desk" onClick={() => setNovoAberto(true)}><Ic n="mais" s={16} w={2.2} />Lançar<Kbd>N</Kbd></button>
        </header>
        <main className="conteudo" id="conteudo"><Tela {...ctx} /></main>
      </div>

      <nav className="barra-inf" aria-label="Navegação">
        {[['visao', 'Início', 'casa'], ['lancamentos', 'Lançamentos', 'lista']].map(([k, t, ic]) => <button key={k} className={rota === k ? 'on' : ''} onClick={() => ir(k)}><Ic n={ic} />{t}</button>)}
        <button className="mais-bt" onClick={() => setNovoAberto(true)} aria-label="Novo lançamento"><Ic n="mais" s={22} w={2.2} /></button>
        <button className={rota === 'contas' ? 'on' : ''} onClick={() => ir('contas')}><Ic n="cartao" />Cartões</button>
        <button className={mais ? 'on' : ''} onClick={() => setMais(true)} aria-haspopup="dialog"><Ic n="menu" />Mais</button>
      </nav>

      <Camada aberta={mais} onFechar={() => setMais(false)} rotulo="Mais telas">
        {(fechar) => (<>
          <div className="camada-cab"><h2>Todas as telas</h2><button className="bt-ic" onClick={fechar} aria-label="Fechar"><Ic n="x" /></button></div>
          <div className="camada-corpo" style={{ gap: 4 }}>
            <button className="busca-lado" onClick={() => { fechar(); setTimeout(() => setCmdk(true), 200) }}><Ic n="busca" s={16} /><span className="txt">Buscar ou lançar</span></button>
            {[...NAV.flatMap((s) => s.itens), ...PE].map(([k, t, ic]) => <button key={k} className={'nav-it' + (rota === k ? ' on' : '')} onClick={() => { fechar(); ir(k) }}><span className="ic"><Ic n={ic} /></span>{t}</button>)}
          </div>
        </>)}
      </Camada>
      <Composer aberto={novoAberto} onFechar={() => setNovoAberto(false)} onSalvar={adicionar} />
      <Editar l={lancs.find((l) => l.id === editId)} onFechar={() => setEditId(null)} atualizar={atualizar} remover={remover} />
      <Busca aberta={cmdk} onFechar={() => setCmdk(false)} ir={ir} lancs={lancs} abrirNovo={() => setNovoAberto(true)} editar={setEditId} tema={tema} setTema={setTema} />
    </div>
  )
}

function Busca({ aberta, onFechar, ir, lancs, abrirNovo, editar, tema, setTema }) {
  const [q, setQ] = useState(''); const [sel, setSel] = useState(0)
  const sem = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  const itens = useMemo(() => {
    const t = sem(q); const out = []
    ;[['Novo lançamento', 'mais', () => abrirNovo(), 'N'], [tema === 'escuro' ? 'Usar tema claro' : 'Usar tema escuro', tema === 'escuro' ? 'sol' : 'lua', () => setTema(tema === 'escuro' ? 'claro' : 'escuro')]]
      .filter(([l]) => !t || sem(l).includes(t)).forEach(([l, ic, fn, k]) => out.push({ g: 'Ações', l, ic, fn, k }))
    Object.entries(TITULOS).filter(([, l]) => !t || sem(l).includes(t)).forEach(([r, l]) => out.push({ g: 'Ir para', l, ic: 'seta', fn: () => ir(r) }))
    if (t.length > 1) lancs.filter((l) => sem(l.desc).includes(t)).slice(0, 5).forEach((l) => out.push({ g: 'Lançamentos', l: l.desc, ic: 'lista', fn: () => { ir('lancamentos'); editar(l.id) } }))
    return out
  }, [q, lancs, tema])
  useEffect(() => { setSel(0) }, [q])
  useEffect(() => { if (!aberta) setQ('') }, [aberta])
  let g = null
  return (
    <Camada aberta={aberta} onFechar={onFechar} rotulo="Busca rápida" largura={600}>
      {(fechar) => (
        <div className="cmdk">
          <input data-foco value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar telas, ações e lançamentos…" aria-label="Buscar"
            onKeyDown={(e) => { if (e.key === 'ArrowDown') { e.preventDefault(); setSel((s) => Math.min(itens.length - 1, s + 1)) } if (e.key === 'ArrowUp') { e.preventDefault(); setSel((s) => Math.max(0, s - 1)) } if (e.key === 'Enter' && itens[sel]) { itens[sel].fn(); fechar() } }} />
          <ul role="listbox">
            {itens.map((it, i) => { const cab = it.g !== g; g = it.g; return <React.Fragment key={i}>{cab && <li className="g">{it.g}</li>}<li role="option" aria-selected={i === sel} className={'op' + (i === sel ? ' on' : '')} onMouseMove={() => setSel(i)} onClick={() => { it.fn(); fechar() }}><span className="ic"><Ic n={it.ic} s={16} /></span>{it.l}{it.k && <small><Kbd>{it.k}</Kbd></small>}</li></React.Fragment> })}
            {!itens.length && <li className="g">Nada encontrado</li>}
          </ul>
          <div className="cmdk-pe"><span><Kbd>↑↓</Kbd> navegar</span><span><Kbd>Enter</Kbd> abrir</span><span><Kbd>Esc</Kbd> fechar</span></div>
        </div>
      )}
    </Camada>
  )
}

createRoot(document.getElementById('root')).render(<AvisoProvider><App /></AvisoProvider>)
