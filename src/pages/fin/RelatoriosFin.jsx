// Relatórios: escolha uma categoria (ou os custos fixos) e acompanhe mês a mês, com a meta e a média
import React, { useMemo, useState } from 'react'
import { useStore, Select } from '../../components/ui.jsx'
import { orcamentoCategorias, hojeISO, nomeMesLongo, serieMensal, somaMes } from '../../lib/financas.js'
import { reais } from './comum.jsx'
import { BarrasMes } from './Categorias.jsx'

export default function RelatoriosFin() {
  const { F } = useStore()
  const O = useMemo(() => orcamentoCategorias(F, hojeISO()), [F])
  const [sel, setSel] = useState('__todas')
  const todas = useMemo(() => {
    const s = serieMensal(F.L, O.comps)
    return { nome: 'Todos os seus gastos', serie: s.map((m) => Math.round(m.despesa * 100) / 100), comps: O.comps, meta: 0, entradas: s.map((m) => m.receita) }
  }, [F, O])
  const linha = sel === '__todas' ? todas : sel === '__fixos' ? O.fixos : O.categorias.find((c) => c.nome === sel) || todas
  const fechados = linha.serie.slice(0, -1).filter((v) => v > 0)
  const media = fechados.length ? fechados.reduce((a, v) => a + v, 0) / fechados.length : 0
  const maior = Math.max(...linha.serie), iMaior = linha.serie.indexOf(maior)
  const opcoes = [{ v: '__todas', l: 'Todos os seus gastos' }, { v: '__fixos', l: 'Custos fixos' }, ...O.categorias.map((c) => ({ v: c.nome, l: c.nome }))]
  return (
    <div className="fc-pagina">
      <div className="fc-cab"><div><div className="fc-eyebrow">Últimos 12 meses</div><h1>Relatórios</h1></div>
        <div className="fc-acoes"><label className="rel-filtro">Categoria <Select value={sel} onChange={setSel} options={opcoes} aria-label="Categoria" /></label></div>
      </div>
      <section className="fc-card">
        <div className="fc-card-h"><h2>{linha.nome}</h2><span className="muted">{linha.meta ? `meta ${reais(linha.meta)} por mês` : 'mês a mês'}</span></div>
        <div className="rel-resumo">
          <div><small>Este mês ({nomeMesLongo(O.atual)})</small><b className={linha.meta && linha.serie[linha.serie.length - 1] > linha.meta ? 'neg' : ''}>{reais(linha.serie[linha.serie.length - 1])}</b></div>
          <div><small>Média dos meses anteriores</small><b>{reais(media)}</b></div>
          <div><small>Mês mais alto</small><b>{reais(maior)} <span className="muted">{nomeMesLongo(linha.comps[iMaior])}</span></b></div>
        </div>
        <BarrasMes serie={linha.serie} comps={linha.comps} meta={linha.meta} h={240} />
      </section>
      <section className="fc-card rolagem">
        <table className="rel-tab">
          <thead><tr><th>Mês</th><th className="r">Gasto</th>{linha.meta ? <th className="r">Meta</th> : null}<th className="r">vs. mês anterior</th></tr></thead>
          <tbody>{linha.comps.map((c, i) => { const v = linha.serie[i], a = linha.serie[i - 1]; const d = i && a > 0 ? v / a - 1 : null; return (
            <tr key={c}><td>{nomeMesLongo(c)}</td><td className="r">{reais(v)}</td>{linha.meta ? <td className={'r ' + (v > linha.meta ? 'neg' : 'pos')}>{v > linha.meta ? `+${reais(v - linha.meta)}` : 'dentro'}</td> : null}<td className={'r ' + (d > 0.005 ? 'neg' : d < -0.005 ? 'pos' : '')}>{d === null ? '—' : `${d > 0 ? '+' : ''}${Math.round(d * 100)}%`}</td></tr>) }).reverse()}</tbody>
        </table>
      </section>
      <p className="muted" style={{ fontSize: 12.5, margin: 0 }}>Seus gastos pelo mês da competência, sem os de terceiros. O mês atual ainda está em andamento.</p>
    </div>
  )
}
