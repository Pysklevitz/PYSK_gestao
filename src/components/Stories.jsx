// Stories do Início: círculos com o recado do dia; cada um abre um cartão em tela cheia com uma ação.
import React, { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'

const DURACAO = 7000
const menosMov = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches } catch (e) { return true } }
const chaveVistos = () => 'pysk-stories-' + new Date().toISOString().slice(0, 10)
const lerVistos = () => { try { return JSON.parse(localStorage.getItem(chaveVistos())) || [] } catch (e) { return [] } }

// gatilho: em vez dos círculos, um botão próprio abre a sequência (ex.: resumo do mês)
export default function Stories({ itens, gatilho }) {
  const nav = useNavigate()
  const [aberto, setAberto] = useState(null)
  const [vistos, setVistos] = useState(lerVistos)
  const timer = useRef(null)
  const caixa = useRef(null)
  const volta = useRef(null)
  const marcar = (id) => setVistos((v) => { if (v.includes(id)) return v; const n = [...v, id]; try { localStorage.setItem(chaveVistos(), JSON.stringify(n)) } catch (e) { /* noop */ } return n })
  const abrir = (i) => { volta.current = document.activeElement; setAberto(i) }
  const fechar = () => { setAberto(null); try { volta.current?.focus() } catch (e) { /* noop */ } }
  const ir = (d) => setAberto((i) => { const n = i + d; if (n < 0) return 0; if (n >= itens.length) { setTimeout(fechar, 0); return i } return n })

  useEffect(() => {
    clearTimeout(timer.current)
    if (aberto === null) return
    marcar(itens[aberto].id)
    caixa.current?.focus()
    if (!menosMov()) timer.current = setTimeout(() => ir(1), DURACAO)
    return () => clearTimeout(timer.current)
  }, [aberto])

  if (!itens.length) return null
  const s = aberto !== null ? itens[aberto] : null
  const teclas = (e) => {
    if (e.key === 'Escape') { e.preventDefault(); fechar() }
    else if (e.key === 'ArrowRight') { e.preventDefault(); ir(1) }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); ir(-1) }
  }
  return (
    <>
      {gatilho ? gatilho(() => abrir(0)) : <div className="stories" role="list" aria-label="Recados do dia">
        {itens.map((it, i) => (
          <button key={it.id} role="listitem" className={'story-anel' + (vistos.includes(it.id) ? ' visto' : '') + (it.tom ? ' ' + it.tom : '')} onClick={() => abrir(i)} aria-label={`Abrir recado: ${it.nome}`}>
            <span className="aro"><span className="miolo">{it.icone}</span></span>
            <span className="nome">{it.nome}</span>
          </button>
        ))}
      </div>}
      {s && (
        <div className="story-bg" onMouseDown={(e) => e.target === e.currentTarget && fechar()}>
          <div ref={caixa} tabIndex={-1} className={'story ' + (s.tema || 'ouro')} role="dialog" aria-modal="true" aria-label={s.nome} onKeyDown={teclas}>
            <div className="story-barras" aria-hidden="true">{itens.map((it, i) => <span key={it.id}><i className={i < aberto ? 'cheia' : i === aberto ? (menosMov() ? 'cheia' : 'andando') : ''} key={i === aberto ? 'a' + aberto : 'x'} style={i === aberto ? { animationDuration: DURACAO + 'ms' } : undefined} /></span>)}</div>
            <div className="story-cab"><span>{s.nome}</span><button onClick={fechar} aria-label="Fechar"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg></button></div>
            <button className="story-zona ant" onClick={() => ir(-1)} aria-label="Recado anterior" tabIndex={-1} />
            <button className="story-zona prox" onClick={() => ir(1)} aria-label="Próximo recado" tabIndex={-1} />
            <div className="story-corpo" key={s.id}>
              <div className="story-sobre">{s.sobre}</div>
              <div className="story-grande">{s.grande}</div>
              <div className="story-texto">{s.texto}</div>
              {s.extra}
            </div>
            <div className="story-pe">
              <button className="story-acao" onClick={() => { fechar(); nav(s.to) }}>{s.acao}</button>
              <button className="story-prox" onClick={() => ir(1)} aria-label={aberto < itens.length - 1 ? 'Próximo recado' : 'Fechar'}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg></button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
