// "Seu mês em 6 telas": abre em stories, com os mesmos números do Início de Finanças
import React, { useMemo } from 'react'
import Stories from '../../components/Stories.jsx'
import { useStore } from '../../components/ui.jsx'
import { pct } from '../../lib/format.js'
import { hojeISO, nomeMes, nomeMesLongo, resumoDoMes, somaMes } from '../../lib/financas.js'
import { reais, curto } from './comum.jsx'
import { CatIcone } from './catIcone.jsx'

const vs = (a, b, rot) => (b > 0 ? `${a >= b ? pct(a / b - 1, 0) + ' a mais' : pct(1 - a / b, 0) + ' a menos'} que em ${rot}` : '')
export default function ResumoStories({ comp }) {
  const { F } = useStore()
  const atual = comp === hojeISO().slice(0, 7)
  const r = useMemo(() => resumoDoMes(F, comp), [F, comp])
  if (!r.gasto) return null
  const ant = nomeMes(somaMes(comp, -1)), nome = nomeMesLongo(comp).split(' ')[0], N = nome[0].toUpperCase() + nome.slice(1)
  const max = Math.max(1, ...r.serie.map((x) => x.v))
  const itens = [
    { id: 'm1', nome: N, tema: 'ouro', sobre: atual ? `${nome} até agora` : `Seu ${nome}`, grande: reais(r.gasto), texto: `Foi o que você gastou, sem contar compras de terceiros. ${vs(r.gasto, r.antes, ant) ? `São ${vs(r.gasto, r.antes, ant)}.` : ''}`,
      extra: <div className="st-barras" aria-hidden="true">{r.serie.map((x) => <span key={x.c}><i className={x.c === comp ? 'on' : ''} style={{ height: 8 + (x.v / max) * 82 }} /><small>{nomeMes(x.c).slice(0, 3)}</small></span>)}</div>, acao: 'Ver lançamentos', to: '/financas/lancamentos' },
    r.top && { id: 'm2', nome: N, tema: 'escuro', sobre: 'Categoria campeã', grande: r.top.nome, texto: `${reais(r.top.v)}, ou ${pct(r.top.parte, 0)} dos seus gastos. ${vs(r.top.v, r.top.antes, ant) ? `É ${vs(r.top.v, r.top.antes, ant)}.` : ''}`, extra: <div className="st-cat"><CatIcone cat={r.top.nome} size={40} /></div>, acao: 'Ver categorias', to: '/financas/categorias' },
    { id: 'm3', nome: N, tema: 'verde', sobre: 'O que melhorou', grande: r.queda ? `− ${reais(r.queda.de - r.queda.para)}` : 'Tudo no mesmo nível', texto: r.queda ? `${r.queda.nome} caiu de ${reais(r.queda.de)} em ${ant} para ${reais(r.queda.para)}.` : `Nenhuma categoria gastou menos que em ${ant}. Bom alvo para o próximo mês.`, acao: 'Ver relatório', to: '/financas/relatorios' },
    { id: 'm4', nome: N, tema: 'terra', sobre: 'Custos fixos', grande: reais(r.fixos), texto: `${pct(r.fixos / r.gasto, 0)} dos seus gastos já saem comprometidos todo mês. ${vs(r.fixos, r.fixosAntes, ant) ? `São ${vs(r.fixos, r.fixosAntes, ant)}.` : ''}`, acao: 'Ver fixos', to: '/financas/fixos' },
    { id: 'm5', nome: N, tema: 'escuro', sobre: 'Sua parte na fatura', grande: reais(r.fatura), texto: !r.teto ? 'Você ainda não definiu um teto para o cartão.' : r.fatura > r.teto ? `Passou ${reais(r.fatura - r.teto)} do teto de ${reais(r.teto)}.` : `Ficou ${reais(r.teto - r.fatura)} abaixo do teto de ${reais(r.teto)}. Boa!`, acao: 'Ver cartões', to: '/financas/cartoes' },
    { id: 'm6', nome: N, tema: 'ouro', sobre: r.receita > 0 && r.sobra < 0 ? 'Faltou no mês' : 'Sobrou no mês', grande: r.receita > 0 ? reais(Math.abs(r.sobra)) : '—', texto: r.receita > 0 ? `Entraram ${reais(r.receita)} e saíram ${reais(r.gasto)}. ${r.sobra >= 0 ? `Você guardou ${pct(r.sobra / r.receita, 0)} do que entrou.` : 'Saiu mais do que entrou.'}` : `Nenhuma entrada lançada em ${nome} ainda. Lance o salário para ver quanto sobrou.`, acao: 'Ver planejamento', to: '/financas/planejamento' },
  ].filter(Boolean)
  return <Stories itens={itens} gatilho={(abrir) => (
    <button type="button" className="st-convite" onClick={abrir}><span className="st-anel" aria-hidden="true"><b>{nome.slice(0, 3).toUpperCase()}</b></span><span className="st-convite-t"><b>{N} em {itens.length} telas</b><small>{atual ? 'até agora' : 'mês fechado'} · {curto(r.gasto)} em gastos{r.top ? ` · mais em ${r.top.nome}` : ''}</small></span><span aria-hidden="true">▸</span></button>)} />
}
