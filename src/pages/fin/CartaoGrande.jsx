// Cartão da tela Cartões: o primeiro toque escolhe; tocar de novo vira e mostra o verso
import React, { useEffect, useRef, useState } from 'react'
import { dt, pct } from '../../lib/format.js'
import { nomeMes } from '../../lib/financas.js'
import { reais, estiloCartao, efeitoCartao } from './comum.jsx'

const direto = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches } catch (e) { return true } }
export default function CartaoGrande({ x, k, fa, prox, usado, datas, on, onEscolher }) {
  const [verso, setVerso] = useState(false)
  const [fase, setFase] = useState('')
  const t = useRef([])
  useEffect(() => () => t.current.forEach(clearTimeout), [])
  useEffect(() => { if (!on && verso) setVerso(false) }, [on])          // ao escolher outro cartão, este volta para a frente
  const virar = () => {
    if (fase) return
    if (direto()) return setVerso(!verso)
    setFase('cc-sai'); t.current = [setTimeout(() => { setVerso((v) => !v); setFase('cc-entra') }, 170), setTimeout(() => setFase(''), 440)]
  }
  const total = fa?.total || 0, seu = fa?.seu || 0, terc = fa?.terceiros || 0
  const livre = x.limite > 0 ? x.limite - usado : null
  const melhor = x.compra_no_fechamento === 'atual' ? (x.dia_fechamento || 0) + 1 : x.dia_fechamento
  return (
    <button className={'fc-cartao grande' + (on ? ' on' : '') + (verso ? ' verso' : '') + (fase ? ' ' + fase : '')} style={estiloCartao(x)} onClick={() => { onEscolher(); if (on) virar() }} aria-pressed={on} {...efeitoCartao}>
      {!verso ? <>
        <div className="fc-cartao-top"><b>{x.nome}</b><span>{x.final ? `•••• ${x.final}` : ''}</span></div>
        <div className="fc-chip" />
        <div className="fc-cartao-l">Fatura aberta · {nomeMes(k)}</div>
        <div className="fc-cartao-v">{reais(total)}</div>
        <div className="fc-cartao-info"><span>Fecha <b>{dt(datas.fechamento).slice(0, 5)}</b></span><span>Vence <b>{dt(datas.vencimento).slice(0, 5)}</b></span><span>Próxima já tem <b>{reais(prox?.total || 0)}</b></span></div>
        {x.limite > 0 && <div className="fc-cartao-barra"><i style={{ width: Math.min(100, (usado / x.limite) * 100) + '%' }} /><small>Limite usado {reais(usado)} de {reais(x.limite)} ({pct(usado / x.limite, 0)})</small></div>}
      </> : <>
        <div className="cv-tarja" aria-hidden="true" />
        <div className="fc-cartao-top"><b>{x.nome}</b><span>fatura {nomeMes(k)}</span></div>
        <div className="cv-divide"><span>Seu <b>{reais(seu)}</b></span><span>De terceiros <b>{reais(terc)}</b></span></div>
        <div className="cv-barra" aria-hidden="true"><i style={{ flexGrow: Math.max(0, seu) }} /><i className="t" style={{ flexGrow: Math.max(0, terc) }} /></div>
        <div className="fc-cartao-info"><span>Limite livre <b>{livre == null ? 'não informado' : reais(livre)}</b></span><span>Fecha todo dia <b>{x.dia_fechamento}</b></span><span>Cai na próxima a partir do dia <b>{melhor}</b></span></div>
      </>}
      {on && <span className="cv-dica">{verso ? 'toque para voltar' : 'toque para ver o verso'}</span>}
    </button>
  )
}
