// Categorias: quanto você gastou no mês × meta (média dos 3 últimos meses − 10%) e o acompanhamento dos custos fixos
import React, { useMemo, useState } from 'react'
import { useStore, perguntar, Num } from '../../components/ui.jsx'
import { salvarPorChave } from '../../lib/db.js'
import { orcamentoCategorias, hojeISO, nomeMes, nomeMesLongo } from '../../lib/financas.js'
import { reais } from './comum.jsx'

const COR = ['#d4af72', '#8fa7c4', '#7fb89a', '#e07a5f', '#b49ad6', '#6cc1c9', '#d98fa6', '#e0a458', '#a3b18a', '#c9a0dc']

export function BarrasMes({ serie, comps, meta, cor = 'var(--fc-gold, #b08d57)', h = 150, destacar }) {
  const max = Math.max(meta || 0, ...serie, 1)
  return (
    <div className="cat-barras" style={{ height: h }} role="img" aria-label={comps.map((c, i) => `${nomeMes(c)}: ${reais(serie[i])}`).join('; ') + (meta ? `; meta ${reais(meta)}` : '')}>
      {meta > 0 && <div className="cat-meta-linha" style={{ bottom: `${20 + (meta / max) * (h - 18 - 20)}px` }}><span>meta {reais(meta)}</span></div>}
      {serie.map((v, i) => (
        <div key={comps[i]} className={'cat-col' + (i === serie.length - 1 || comps[i] === destacar ? ' atual' : '')} title={`${nomeMesLongo(comps[i])}: ${reais(v)}`}>
          <div className="cat-trilho"><i style={{ height: `${(v / max) * 100}%`, background: meta && v > meta ? 'var(--fc-neg)' : cor, animationDelay: `${i * 30}ms` }} /></div>
          <small>{nomeMes(comps[i]).slice(0, 3)}</small>
        </div>
      ))}
    </div>
  )
}

export default function Categorias() {
  const { F, run } = useStore()
  const O = useMemo(() => orcamentoCategorias(F, hojeISO()), [F])
  const [aberta, setAberta] = useState(null)
  const salvos = (() => { try { return JSON.parse(F.config.orcamentos || '{}') || {} } catch (e) { return {} } })()
  const trocarMeta = async (c) => {
    const v = await perguntar(`Meta mensal para ${c.nome} (deixe vazio para voltar à automática: ${reais(c.metaAuto)})`, { titulo: 'Meta da categoria', padrao: c.manual ? String(c.meta) : '', dica: 'Ex.: 800' })
    if (v === null) return
    const n = Number(String(v).replace(/\./g, '').replace(',', '.'))
    const novo = { ...salvos }
    if (!v || !(n > 0)) delete novo[c.nome]; else novo[c.nome] = Math.round(n * 100) / 100
    run(() => salvarPorChave('fin_config', { chave: 'orcamentos', valor: JSON.stringify(novo) }), !v ? `${c.nome} voltou para a meta automática.` : `Meta de ${c.nome}: ${reais(n)} por mês.`)
  }
  const totMeta = O.categorias.reduce((a, c) => a + c.meta, 0) + O.fixos.meta
  const totGasto = O.categorias.reduce((a, c) => a + c.gasto, 0) + O.fixos.gasto
  const fx = O.fixos
  const varFx = fx.anterior > 0 ? fx.gasto / fx.anterior - 1 : null
  return (
    <div className="fc-pagina">
      <div className="fc-cab"><div><div className="fc-eyebrow">Orçamento de {nomeMesLongo(O.atual)}</div><h1>Categorias e metas</h1></div></div>
      <section className="fc-card cat-topo">
        <div><small>Gasto no mês</small><b className={totGasto > totMeta ? 'neg' : ''}><Num>{reais(totGasto)}</Num></b></div>
        <div><small>Soma das metas</small><b>{reais(totMeta)}</b></div>
        <div className="cat-topo-barra"><div className="barra-prog-fc"><i style={{ width: `${Math.min(100, (totGasto / (totMeta || 1)) * 100)}%` }} className={totGasto > totMeta ? 'alto' : ''} /></div><small>{totMeta ? `${Math.round((totGasto / totMeta) * 100)}% do orçamento` : ''} · meta automática = média de {O.fechados.map(nomeMes).join(', ')} − {Math.round(O.corte * 100)}%</small></div>
      </section>

      <section className="fc-card">
        <div className="fc-card-h"><h2>Custos fixos</h2><span className="muted">moradia recorrente + fixos e assinaturas cadastrados · a meta é não passar da média</span></div>
        <div className="cat-fixos">
          <div className="cat-fixos-n">
            <b><Num>{reais(fx.gasto)}</Num></b>
            <span className="muted">em {nomeMes(O.atual)} · média {reais(fx.media)}</span>
            {varFx !== null && <span className={'cat-var ' + (varFx > 0.005 ? 'sobe' : varFx < -0.005 ? 'desce' : '')}>{varFx > 0.005 ? '▲' : varFx < -0.005 ? '▼' : '='} {Math.abs(Math.round(varFx * 100))}% vs. {nomeMes(fx.comps[fx.comps.length - 2])}</span>}
          </div>
          <BarrasMes serie={fx.serie} comps={fx.comps} meta={fx.meta} cor="#8fa7c4" h={140} />
        </div>
      </section>

      <div className="cat-grade">
        {O.categorias.map((c, i) => {
          const cor = COR[i % COR.length]
          const on = aberta === c.nome
          return (
            <section key={c.nome} className={'fc-card cat-card' + (on ? ' on' : '')} style={{ animationDelay: `${i * 30}ms` }}>
              <button className="cat-cab" onClick={() => setAberta(on ? null : c.nome)} aria-expanded={on}>
                <span className="cat-bola" style={{ background: cor }} />
                <span className="cat-nome"><b>{c.nome}</b><small>média {reais(c.media)}{c.manual ? ' · meta sua' : ''}</small></span>
                <span className="cat-val"><b className={c.pct > 1 ? 'neg' : ''}>{reais(c.gasto)}</b><small>de {reais(c.meta)}</small></span>
              </button>
              <div className="barra-prog-fc"><i style={{ width: `${Math.min(100, c.pct * 100)}%`, background: c.pct > 1 ? undefined : cor }} className={c.pct > 1 ? 'alto' : ''} /></div>
              {on && <div className="cat-det">
                <BarrasMes serie={c.serie} comps={c.comps} meta={c.meta} cor={cor} h={130} />
                {c.subs.length > 0 && <div className="cat-subs">{c.subs.slice(0, 6).map(([s, v]) => <div key={s}><span>{s}</span><b>{reais(v)}</b></div>)}</div>}
                <button className="ghost small" onClick={() => trocarMeta(c)}>{c.manual ? 'Mudar a meta' : 'Definir outra meta'}</button>
              </div>}
            </section>
          )
        })}
      </div>
      <p className="muted" style={{ fontSize: 12.5, margin: 0 }}>Conta só os seus gastos (sem os de terceiros), pelo mês da competência, igual ao Dashboard. As metas não mudam nenhum cálculo do app.</p>
    </div>
  )
}
