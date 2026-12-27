// Linha do tempo do dinheiro: calendário do mês com o que entra e sai e o saldo previsto em cada dia.
import React, { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useStore, Select, Num } from '../../components/ui.jsx'
import { salvarPorChave } from '../../lib/db.js'
import { SalarioPrevisto } from './Salario.jsx'
import { brl } from '../../lib/format.js'
import { agendaMes, hojeISO, somaMes, nomeMesLongo, faturasCartao, previsoesRecorrentes, diaDoSalario } from '../../lib/financas.js'

const SEM = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S']
const COR = { entra: 'var(--fc-pos)', sai: 'var(--fc-neg)', receber: '#b08d57' }

export default function Agenda() {
  const { F, run } = useStore()
  const nav = useNavigate()
  const hoje = hojeISO()
  const hojeComp = hoje.slice(0, 7)
  const [comp, setComp] = useState(hojeComp)
  const cache = useMemo(() => ({ fats: faturasCartao(F, hoje), prevs: previsoesRecorrentes(F, hoje) }), [F, hoje])
  const ag = useMemo(() => agendaMes(F, comp, hoje, cache), [F, comp, hoje, cache])
  const [sel, setSel] = useState(() => Number(hoje.slice(8, 10)))
  const dSel = ag.dias[Math.min(sel, ag.dias.length) - 1]
  const meses = Array.from({ length: 9 }, (_, i) => somaMes(hojeComp, i - 2))

  // gráfico do saldo (só dias de hoje em diante)
  const pts = ag.dias.filter((d) => d.saldo != null)
  const vals = pts.map((d) => d.saldo)
  const min = Math.min(0, ...vals), max = Math.max(1, ...vals)
  const X = (dia) => ((dia - 1) / Math.max(1, ag.dias.length - 1)) * 300
  const Y = (v) => 66 - ((v - min) / (max - min || 1)) * 58
  const linha = pts.map((d, i) => `${i ? 'L' : 'M'}${X(d.dia).toFixed(1)} ${Y(d.saldo).toFixed(1)}`).join(' ')
  const area = pts.length ? `${linha} L${X(pts[pts.length - 1].dia).toFixed(1)} 70 L${X(pts[0].dia).toFixed(1)} 70 Z` : ''
  const zeroY = Y(0)

  const salDia = F.config.salario_dia || 'ultimo_util'
  const mudarDiaSalario = (v) => run(() => salvarPorChave('fin_config', { chave: 'salario_dia', valor: String(v) }), v === 'ultimo_util' ? 'Salário previsto passa a cair no último dia útil do mês.' : `Salário previsto passa a cair no dia ${v}.`)
  const mesAnt = () => { const i = meses.indexOf(comp); if (i > 0) { setComp(meses[i - 1]); setSel(1) } }
  const mesProx = () => { const i = meses.indexOf(comp); if (i < meses.length - 1) { setComp(meses[i + 1]); setSel(1) } }

  return (
    <div className="fc-pagina agenda">
      <div className="fc-cab">
        <div><div className="fc-eyebrow">Linha do tempo do dinheiro</div><h1>Quanto vou ter em cada dia</h1></div>
        <div className="fc-acoes agenda-nav">
          <button className="fc-btn-ic" onClick={mesAnt} aria-label="Mês anterior" disabled={meses.indexOf(comp) <= 0}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M15 6l-6 6 6 6" /></svg></button>
          <Select value={comp} onChange={(v) => { setComp(v); setSel(v === hojeComp ? Number(hoje.slice(8, 10)) : 1) }} options={meses.map((m) => ({ v: m, l: nomeMesLongo(m) }))} aria-label="Mês" />
          <button className="fc-btn-ic" onClick={mesProx} aria-label="Próximo mês" disabled={meses.indexOf(comp) >= meses.length - 1}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg></button>
        </div>
      </div>

      {!ag.temSaldo && <section className="fc-card agenda-aviso"><b>Informe os saldos de hoje das suas contas</b> para o app saber de onde partir. <button className="primary small" onClick={() => nav('/financas/contas')}>Ir para Contas</button></section>}

      <div className="agenda-grade">
        <section className="fc-card agenda-saldo">
          <div className="agenda-saldo-top"><span>{dSel?.saldo != null ? `Saldo previsto no dia ${dSel.dia}` : comp < hojeComp || (comp === hojeComp && dSel?.data < hoje) ? `Dia ${dSel?.dia}: já passou` : 'Saldo previsto'}</span><small>contas + caixinha</small></div>
          <div className={'agenda-saldo-v' + (dSel?.saldo < 0 ? ' neg' : '')}>{dSel?.saldo != null ? <Num>{(dSel.saldo < 0 ? '− ' : '') + brl(Math.abs(dSel.saldo))}</Num> : '—'}</div>
          {pts.length > 1 && <svg className="agenda-graf" viewBox="0 0 300 70" preserveAspectRatio="none" role="img" aria-label={`Saldo previsto de ${brl(pts[0].saldo)} a ${brl(pts[pts.length - 1].saldo)} no fim do mês`}>
            {min < 0 && <line x1="0" x2="300" y1={zeroY} y2={zeroY} stroke="#c0562f" strokeOpacity=".5" strokeDasharray="4 4" />}
            <path d={area} fill="#b08d57" fillOpacity=".12" />
            <path d={linha} fill="none" stroke="#b08d57" strokeWidth="2.5" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
            {dSel?.saldo != null && <line x1={X(dSel.dia)} x2={X(dSel.dia)} y1="0" y2="70" stroke="currentColor" strokeOpacity=".45" strokeDasharray="3 3" vectorEffect="non-scaling-stroke" />}
          </svg>}
          <div className="agenda-resumo">
            <div><small>Fim do mês</small><b className={ag.saldoFinal < 0 ? 'neg' : ''}>{brl(ag.saldoFinal)}</b></div>
            {ag.menor && <div><small>Menor saldo</small><b className={ag.menor.saldo < 0 ? 'neg' : ''}>{brl(ag.menor.saldo)} <span className="muted">dia {ag.menor.dia}</span></b></div>}
          </div>
        </section>

        <section className="fc-card agenda-cal">
          <div className="agenda-sem" aria-hidden="true">{SEM.map((s, i) => <span key={i}>{s}</span>)}</div>
          <div className="agenda-dias">
            {Array.from({ length: ag.primeiroDiaSemana }, (_, i) => <span key={'v' + i} />)}
            {ag.dias.map((d) => {
              const tipos = [...new Set(d.eventos.map((e) => e.tipo))]
              const passado = d.saldo == null
              return (
                <button key={d.dia} className={'agenda-dia' + (d.dia === sel ? ' on' : '') + (d.data === hoje ? ' hoje' : '') + (passado ? ' passado' : '') + (d.saldo != null && d.saldo < 0 ? ' neg' : '')} onClick={() => setSel(d.dia)}
                  aria-pressed={d.dia === sel} aria-label={`Dia ${d.dia}${d.eventos.length ? `: ${d.eventos.length} movimento(s)` : ''}${d.saldo != null ? `, saldo ${brl(d.saldo)}` : ''}`}>
                  <span>{d.dia}</span>
                  <span className="pontos">{tipos.map((t) => <i key={t} style={{ background: COR[t] }} />)}</span>
                </button>
              )
            })}
          </div>
          <div className="agenda-legenda"><span><i style={{ background: COR.entra }} />entra</span><span><i style={{ background: COR.sai }} />sai</span><span><i style={{ background: COR.receber }} />a receber (não soma)</span></div>
        </section>

        <section className="fc-card agenda-detalhe">
          <h2 className="agenda-dia-t">{dSel ? `${dSel.dia} de ${nomeMesLongo(comp).split(' de ')[0]}` : ''}</h2>
          {dSel && dSel.eventos.length === 0 && <p className="muted" style={{ margin: 0 }}>Nada previsto neste dia. Toque num dia com bolinha.</p>}
          {dSel && dSel.eventos.map((e, i) => (
            <div key={i} className="agenda-ev">
              <i style={{ background: COR[e.tipo] }} />
              <span className="t">{e.t}{e.previsto && !/previsto/i.test(e.t) ? <small> · previsto</small> : null}{e.semDia ? <small> · sem dia cadastrado</small> : null}{e.real && !e.conta_saldo ? <small> · já aconteceu</small> : null}</span>
              <b style={{ color: COR[e.tipo] }}>{e.tipo === 'sai' ? '− ' : e.tipo === 'entra' ? '+ ' : ''}{brl(Math.abs(e.v))}</b>
            </div>
          ))}
          <div className="agenda-conf">
            <label>Salário previsto cai
              <select value={salDia} onChange={(e) => mudarDiaSalario(e.target.value)} disabled={!F.tem2}>
                <option value="ultimo_util">no último dia útil</option>
                {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => <option key={d} value={String(d)}>no dia {d}</option>)}
              </select>
            </label>
            <small className="muted">Neste mês: dia {diaDoSalario(comp, F.config.salario_dia)}{salDia === 'ultimo_util' ? ' (segunda a sexta; feriados não são considerados). Se antecipar, é só lançar o salário que a previsão some.' : ''}</small>
            <SalarioPrevisto comp={comp} />
            <small className="muted">Entra só enquanto o salário do mês não for lançado.</small>
          </div>
          <p className="agenda-nota">Entra no saldo: o saldo de hoje das contas, lançamentos futuros nelas, vencimento das faturas, fixos que saem da conta e o salário previsto. Gastos do dia a dia no Pix ou débito ainda não lançados não entram.</p>
        </section>
      </div>
    </div>
  )
}
