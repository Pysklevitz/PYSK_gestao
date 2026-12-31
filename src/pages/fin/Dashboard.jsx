import React, { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useStore, Num } from '../../components/ui.jsx'
import { EditLanc } from './Lancamentos.jsx'
import ResumoStories from './ResumoStories.jsx'
import { brl, pct, dt, int } from '../../lib/format.js'
import { previsoesRecorrentes, ehCartao, EU, resumo, nomeMes, nomeMesLongo, faturasCartao, faturaAberta, terceiros, progressoMetas, insights, hojeISO, gasto, natureza, somaMes, tetoCartao, saldosContas } from '../../lib/financas.js'
import { curto, reais, Barras, Rosca, PALETA, St, corCartao, estiloCartao, efeitoCartao } from './comum.jsx'

export default function Dashboard() {
  const { F, acesso } = useStore()
  const [edit, setEdit] = useState(null)
  const nav = useNavigate()
  const hoje = hojeISO()
  const comps = F.comps.filter((c) => c <= hoje.slice(0, 7))
  const [comp, setComp] = useState(comps[comps.length - 1] || F.ultimaComp)
  const D = useMemo(() => {
    const mes = resumo(F.L.filter((l) => l.competencia === comp))
    const ant = resumo(F.L.filter((l) => l.competencia === somaMes(comp, -1)))
    const fats = faturasCartao(F, hoje)
    const abertas = F.cartoes.filter((c) => c.ativo !== false).map((c) => { const k = faturaAberta(c, hoje); return fats.find((f) => f.conta === c.conta && f.comp === k) || { conta: c.conta, comp: k, total: 0, seu: 0, terceiros: 0, cartao: c, status: 'Aberta' } })
    const T = terceiros(F, hoje)
    const metas = progressoMetas(F, hoje.slice(0, 7))
    const ins = insights(F, hoje).filter((i) => i.t)
    const ult12 = F.comps.filter((c) => c <= comp).slice(-12)
    const serie = ult12.map((c) => ({ c, ...resumo(F.L.filter((l) => l.competencia === c)) }))
    const proximos = fats.filter((f) => f.vencimento && f.vencimento >= hoje && f.status !== 'Paga').slice(0, 6)
      .map((f) => ({ data: f.vencimento, nome: `Fatura ${f.cartao?.nome || f.conta}`, sub: `${f.status} · fecha ${dt(f.fechamento)}`, v: f.total }))
    for (const p of previsoesRecorrentes(F, hoje, 2).filter((x) => !ehCartao(x) && (x.pessoa || EU) === EU)) {
      const d = `${p.competencia}-${String(Math.min(p.dia || 28, 28)).padStart(2, '0')}`
      if (d >= hoje) proximos.push({ data: d, nome: p.descricao, sub: `conta fixa · ${p.conta || ''}`, v: p.valor })
    }
    proximos.sort((a, b) => a.data.localeCompare(b.data))
    const futuro = []
    const base = F.cartoes[0] ? faturaAberta(F.cartoes[0], hoje) : hoje.slice(0, 7)
    for (let i = 0; i < 6; i++) { const c = somaMes(base, i); const fs = fats.filter((f) => f.comp === c); futuro.push({ c, v: fs.reduce((a, f) => a + f.total, 0), seu: fs.reduce((a, f) => a + f.seu, 0), terc: fs.reduce((a, f) => a + f.terceiros, 0) }) }
    const ultimas = [...F.L].filter((l) => l.data <= hoje).sort((a, b) => b.data.localeCompare(a.data) || String(b.id).localeCompare(String(a.id))).slice(0, 7)
    // Patrimônio: saldo informado das contas (com o que foi lançado depois) − faturas que ainda vão vencer.
    // Terceiros não entram na conta (só aparecem ao lado), para não tratar reembolso como dinheiro seu.
    const S = F.tem3 ? saldosContas(F, hoje) : []
    const comSaldo = S.filter((c) => c.saldo != null), semSaldo = S.filter((c) => c.saldo == null)
    const aVencer = fats.filter((f) => f.status !== 'Paga' && f.vencimento && f.vencimento >= hoje && f.comp <= base)
    const pat = { contas: comSaldo.reduce((a, c) => a + c.saldo, 0), n: comSaldo.length, faltam: semSaldo.map((c) => c.nome), faturas: aVencer.reduce((a, f) => a + f.total, 0), nFat: aVencer.length }
    pat.liquido = pat.contas - pat.faturas
    return { mes, ant, abertas, T, metas, ins, serie, proximos: proximos.slice(0, 5), futuro, ultimas, pat }
  }, [F, comp, hoje])
  const { mes, ant, abertas, T, metas, ins, serie, proximos, futuro, ultimas, pat } = D
  const compAberta = futuro[0]?.c
  const teto = compAberta ? tetoCartao(F, compAberta) : null   // vale só para a sua parte
  const invest = metas.find((m) => m.tipo === 'saldo_alvo')
  const aReceber = T.reduce((a, p) => a + p.emAberto, 0)
  const totAberta = abertas.reduce((a, f) => a + f.total, 0)
  const seuAberta = abertas.reduce((a, f) => a + f.seu, 0)
  const cats = Object.entries(mes.porCat).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1])
  const fatias = [...cats.slice(0, 5), ...(cats.length > 5 ? [['Demais', cats.slice(5).reduce((a, [, v]) => a + v, 0)]] : [])].map(([k, v], i) => ({ k, v, cor: PALETA[i] }))
  const varGasto = ant.despesa ? mes.despesa / ant.despesa - 1 : 0
  const revisar = F.L.filter((l) => l.revisar).length
  const principal = abertas[0]
  const maxSaldo = Math.max(1, ...serie.map((s) => Math.abs(s.saldo)))
  return (
    <div className="fc-pagina">
      <div className="fc-cab">
        <div><div className="fc-eyebrow">Visão do mês</div><h1>{nomeMesLongo(comp).replace(/^./, (x) => x.toUpperCase())}</h1></div>
        <select className="fc-pill" value={comp} onChange={(e) => setComp(e.target.value)} aria-label="Mês">{[...comps].reverse().map((c) => <option key={c} value={c}>{nomeMesLongo(c)}</option>)}</select>
      </div>

      {acesso.fin && <ResumoStories comp={comp} />}
      <div className="fc-grade fc-g-hero">
        <section className="fc-hero">
          <div className="fc-hero-l">Resultado pessoal do mês</div>
          <div className={'fc-hero-v' + (mes.saldo < 0 ? ' neg' : '')}><Num>{(mes.saldo < 0 ? '− ' : '') + reais(Math.abs(mes.saldo))}</Num></div>
          <div className="fc-hero-chips">
            <span>entrou {curto(mes.receita)}</span><span>seus gastos {curto(mes.despesa)}</span>
            {mes.receita > 0 && <span>{mes.saldo >= 0 ? `guardou ${pct(mes.taxa, 0)}` : 'gastou mais do que entrou'}</span>}
          </div>
          <div className="fc-spark" aria-hidden="true">{serie.map((s) => <i key={s.c} className={s.saldo < 0 ? 'neg' : ''} style={{ height: 8 + (Math.abs(s.saldo) / maxSaldo) * 46 }} />)}</div>
          <small className="fc-hero-nota">Não conta reembolsos de terceiros como receita nem compras de terceiros como despesa.</small>
        </section>
        <div className="fc-kpis2">
          <button className="fc-kpi" onClick={() => nav('/financas/lancamentos')}><span className="l">Seus gastos</span><strong>{reais(mes.despesa)}</strong><small className={varGasto > 0.05 ? 'bad' : varGasto < -0.05 ? 'ok' : ''}>{ant.despesa ? `${varGasto > 0 ? '▲' : '▼'} ${pct(Math.abs(varGasto), 0)} vs. ${nomeMes(somaMes(comp, -1))}` : '—'}</small></button>
          <button className="fc-kpi" onClick={() => nav('/financas/terceiros')}><span className="l">A receber de terceiros</span><strong>{reais(aReceber)}</strong><small>{T.filter((p) => p.emAberto > 0).length} pessoa(s) · compras desde {nomeMes(F.config.terceiros_corte)}</small></button>
        </div>
        <button className="fc-cartao" style={estiloCartao(principal?.cartao)} onClick={() => nav('/financas/cartoes')} {...efeitoCartao}>
          <div className="fc-cartao-top"><b>Faturas abertas</b><span>{abertas.map((f) => f.cartao?.nome).join(' + ')}</span></div>
          <div className="fc-cartao-v">{reais(totAberta)}</div>
          <div className="fc-cartao-pe">{abertas.map((f) => <span key={f.conta}>{f.cartao?.nome} {reais(f.total)} · vence {dt(f.vencimento).slice(0, 5)}</span>)}</div>
          {teto ? <div className="fc-cartao-barra"><i className={seuAberta > teto ? 'bad' : ''} style={{ width: Math.min(100, (seuAberta / teto) * 100) + '%' }} /><small>sua parte {reais(seuAberta)} · {seuAberta > teto ? `${reais(seuAberta - teto)} acima do teto de ${reais(teto)}` : `teto ${reais(teto)}`}</small></div> : null}
        </button>
      </div>

      <div className="fc-grade fc-g-3">
        <section className="fc-card fc-span2">
          <div className="fc-card-h"><h2>Entradas × seus gastos · 12 meses</h2><span className="fc-leg"><i style={{ background: 'var(--fc-pos)' }} />entradas <i style={{ background: 'var(--fc-tx)' }} />seus gastos <i style={{ background: '#B08D57' }} />terceiros</span></div>
          <Barras altura={200} itens={serie.map((x) => ({ rot: nomeMes(x.c).slice(0, 3), dica: `${nomeMesLongo(x.c)} · entrou ${brl(x.receita)} · seus gastos ${brl(x.despesa)} · terceiros ${brl(x.terceiros)}`,
            lado: [{ v: x.receita, cor: 'var(--fc-pos)' }], partes: [{ v: x.despesa, cor: 'var(--fc-tx)' }, { v: x.terceiros, cor: '#B08D57' }] }))} />
        </section>
        <section className="fc-card fc-pat">
          <div className="fc-card-h"><h2>Patrimônio</h2><button className="fc-link" onClick={() => nav('/financas/contas')}>contas</button></div>
          {pat.n ? <>
            <div className={'fc-pat-v' + (pat.liquido < 0 ? ' neg' : '')}><Num>{(pat.liquido < 0 ? '− ' : '') + reais(Math.abs(pat.liquido))}</Num></div>
            <small className="muted">contas − faturas que ainda vão vencer</small>
            <div className="fc-pat-linhas">
              <div><span>Nas contas ({pat.n})</span><b>{reais(pat.contas)}</b></div>
              <div><span>Faturas a vencer{pat.nFat ? ` (${pat.nFat})` : ''}</span><b className="neg">− {reais(pat.faturas)}</b></div>
              {aReceber > 0.009 && <div className="fora"><span>A receber de terceiros <small>(fora da conta)</small></span><b>{reais(aReceber)}</b></div>}
            </div>
            {pat.faltam.length > 0 && <p className="fc-nota">Sem saldo informado: {pat.faltam.join(', ')}.</p>}
          </> : <>
            <p className="muted" style={{ margin: '6px 0 12px' }}>{F.tem3 ? 'Informe quanto tem hoje em cada conta para o app mostrar o seu patrimônio (contas menos faturas a vencer).' : 'Rode a migração de contas no Supabase para ativar o saldo das contas.'}</p>
            {F.tem3 && <button className="fc-pill" onClick={() => nav('/financas/contas')}>Informar saldos</button>}
          </>}
        </section>
      </div>

      <div className="fc-grade fc-g-3">
        <section className="fc-card">
          <div className="fc-card-h"><h2>Para onde foi o dinheiro</h2><button className="fc-link" onClick={() => nav('/financas/categorias')}>categorias</button></div>
          {fatias.length ? <div className="fc-onde">
            <Rosca fatias={fatias} centro={curto(mes.despesa)} sub={nomeMes(comp)} />
            <div className="fc-legenda">{fatias.map((f) => <div key={f.k}><i style={{ background: f.cor }} /><span>{f.k}</span><b>{reais(f.v)}</b><small>{pct(f.v / mes.despesa, 0)}</small></div>)}</div>
          </div> : <p className="muted">Sem gastos neste mês.</p>}
        </section>
        <section className="fc-card">
          <div className="fc-card-h"><h2>Recentes</h2><button className="fc-link" onClick={() => nav('/financas/lancamentos')}>ver todos</button></div>
          {ultimas.length ? ultimas.map((l) => {
            const entra = l.tipo === 'Receita' || l.tipo === 'Estorno'
            const Linha = acesso.fin ? 'button' : 'div'
            return <Linha key={l.id} className="fc-rec" onClick={acesso.fin ? () => setEdit(l) : undefined}>
              <span className="fc-rec-ic" style={{ '--c': PALETA[[...(l.categoria || '?')].reduce((a, ch) => a + ch.charCodeAt(0), 0) % PALETA.length] }}>{(l.categoria || '?').slice(0, 1)}</span>
              <span className="fc-rec-n"><b>{l.descricao || '—'}</b><small>{l.categoria || 'sem categoria'} · {l.conta.replace(' – ', ' ')} · {dt(l.data).slice(0, 5)}{natureza(l) === 'terceiro' ? ` · ${l.pessoa}` : ''}</small></span>
              <b className={'fc-rec-v' + (entra ? ' pos' : '')}>{gasto(l) > 0 ? '− ' : entra ? '+ ' : ''}{reais(Math.abs(l.valor))}</b>
            </Linha>
          }) : <p className="muted">Nada lançado ainda.</p>}
        </section>
        <section className="fc-card">
          <div className="fc-card-h"><h2>Próximos vencimentos</h2><button className="fc-link" onClick={() => nav('/financas/cartoes')}>cartões</button></div>
          {proximos.length ? proximos.map((p, i) => (
            <div key={i} className="fc-venc"><div className="fc-venc-d"><b>{p.data.slice(8, 10)}</b><span>{nomeMes(p.data.slice(0, 7)).slice(0, 3)}</span></div><div className="fc-venc-n"><b>{p.nome}</b><small>{p.sub}</small></div><b>{reais(p.v)}</b></div>
          )) : <p className="muted">Nada vencendo.</p>}
        </section>
      </div>

      <div className="fc-grade fc-g-2">
        <section className="fc-card">
          <div className="fc-card-h"><h2>Faturas dos próximos meses</h2></div>
          <small className="muted">compras já feitas + parcelas que ainda vão cair</small>
          <Barras altura={150} teto={teto} rotTeto={teto ? `teto (sua parte) ${curto(teto)}` : ''} itens={futuro.map((f) => { const t = tetoCartao(F, f.c); return { rot: nomeMes(f.c), dica: `${nomeMesLongo(f.c)}: ${brl(f.v)} (sua parte ${brl(f.seu)}${f.terc > 0.009 ? `, de outras pessoas ${brl(f.terc)}` : ''})`, partes: [{ v: f.seu, cor: t && f.seu > t ? 'var(--fc-neg)' : '#B08D57' }, ...(f.terc > 0.009 ? [{ v: f.terc, cor: '#8a8273' }] : [])] } })} />
          <p className="fc-nota">{reais(futuro.slice(1, 4).reduce((a, f) => a + f.v, 0))} já comprometidos nas 3 faturas depois da atual.</p>
        </section>
        <section className="fc-card">
          <div className="fc-card-h"><h2>Atenção</h2><button className="fc-link" onClick={() => nav('/financas/inteligencia')}>ver tudo</button></div>
          <div className="fc-alertas">
            {ins.filter((i) => ['bad', 'warn'].includes(i.tom)).slice(0, 2).map((i, k) => <button key={k} className={'fc-alerta ' + i.tom} onClick={() => nav(i.link)}>{i.t}</button>)}
            {T.filter((p) => p.diasAberto > 30).length > 0 && <button className="fc-alerta warn" onClick={() => nav('/financas/terceiros')}>{T.filter((p) => p.diasAberto > 30).map((p) => p.pessoa).join(', ')} com valor em aberto há mais de 30 dias.</button>}
            {revisar > 0 && <button className="fc-alerta" onClick={() => nav('/financas/lancamentos?revisar=1')}>{int(revisar)} lançamentos para revisar (categoria ou pessoa).</button>}
            {!ins.some((i) => ['bad', 'warn'].includes(i.tom)) && !T.some((p) => p.diasAberto > 30) && !revisar && <div className="fc-alerta ok">Tudo em dia por aqui: nenhum alerta neste momento.</div>}
            {invest && <div className="fc-alerta muted">Investido: {reais(invest.feito)} · {pct(invest.pct, 0)} da meta de {curto(invest.alvo)}</div>}
          </div>
        </section>
      </div>
      {edit && <EditLanc l={edit} onClose={() => setEdit(null)} />}
    </div>
  )
}

