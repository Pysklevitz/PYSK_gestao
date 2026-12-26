// Painel PYSK — visão executiva do negócio de perfumes
import React, { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useStore, useTema, TemaBotao, Field, Input, Select, LISTAS, Table, Num } from '../components/ui.jsx'
import { kpis, fluxoMensal, today, recompra } from '../lib/calc.js'
import { brl, pct, int, mx, dt } from '../lib/format.js'
import { Barras, MeiaLua, curto, reais } from './fin/comum.jsx'

const addDias = (iso, k) => { const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + k); return d.toISOString().slice(0, 10) }
const PERIODOS = [['mes', 'Este mês'], ['90', '90 dias'], ['ano', 'Este ano'], ['tudo', 'Desde o início'], ['custom', 'Escolher datas']]
const nomePerfume = (s) => String(s || '').replace(/ (M|F)$/, '')
const COR_PUB_C = { Masculino: '#3A3833', Feminino: '#B08D57', Unissex: '#E7C98F' }
const COR_PUB_E = { Masculino: '#8A8170', Feminino: '#B08D57', Unissex: '#E7C98F' }

export default function Painel() {
  const { M } = useStore()
  const nav = useNavigate()
  const [tema] = useTema()
  const COR_PUB = tema === 'escuro' ? COR_PUB_E : COR_PUB_C
  const hoje = today()
  const [per, setPer] = useState('tudo')
  const [verFiltros, setVerFiltros] = useState(false)
  const [f, setF] = useState({ ini: '2026-09-01', fim: hoje, sku: '', publico: '', status: '' })
  const intervalo = per === 'mes' ? { ini: hoje.slice(0, 8) + '01', fim: hoje } : per === '90' ? { ini: addDias(hoje, -89), fim: hoje } : per === 'ano' ? { ini: hoje.slice(0, 4) + '-01-01', fim: hoje } : per === 'tudo' ? { ini: '0000-01-01', fim: '9999-12-31' } : { ini: f.ini, fim: f.fim }
  const filtro = { ...intervalo, sku: f.sku, publico: f.publico, status: f.status }
  const K = useMemo(() => kpis(M, filtro), [M, JSON.stringify(filtro)])
  const fluxo = useMemo(() => fluxoMensal(M), [M])
  const D = useMemo(() => {
    const vs = K.vendasFiltradas
    // meta do mês e ritmo
    const mes = hoje.slice(0, 7)
    const vendasMes = M.vendas.filter((v) => v.data?.startsWith(mes) && !v.cancel).reduce((a, v) => a + v.total, 0)
    const dia = +hoje.slice(8, 10), diasMes = new Date(+hoje.slice(0, 4), +hoje.slice(5, 7), 0).getDate()
    const projecao = dia ? (vendasMes / dia) * diasMes : 0
    // payback
    const invest = M.compras.reduce((a, c) => a + c.custo_total, 0)
    const idxHoje = +hoje.slice(0, 4) * 12 + +hoje.slice(5, 7)
    const primeiro = Math.min(...fluxo.filter((m) => m.fl).map((m) => m.idx), idxHoje)
    const meses = fluxo.filter((m) => m.idx <= idxHoje && m.idx >= primeiro)
    const retorno = meses.reduce((a, m) => a + m.ll, 0)
    const ult3 = meses.slice(-3); const ritmo = ult3.length ? ult3.reduce((a, m) => a + m.ll, 0) / ult3.length : 0
    const faltam = Math.max(0, invest - retorno)
    const mesesPayback = ritmo > 0 ? Math.ceil(faltam / ritmo) : null
    // ranking de fragrâncias
    const vend60 = (sku) => M.vendas.filter((v) => v.sku === sku && !v.cancel && v.data >= addDias(hoje, -59)).reduce((a, v) => a + Number(v.quantidade || 0), 0)
    const ranking = M.produtos.map((p) => {
      const pv = vs.filter((v) => v.sku === p.sku)
      const pa = M.pa.find((x) => x.sku === p.sku) || {}
      const q = pv.reduce((a, v) => a + Number(v.quantidade || 0), 0)
      const fat = pv.reduce((a, v) => a + v.total, 0), luc = pv.reduce((a, v) => a + v.lucro, 0)
      const r60 = vend60(p.sku) / 60
      const disp = Math.max(0, pa.disponivel || 0)
      const cobertura = r60 > 0 ? Math.round(disp / r60) : null
      const op = M.ops.filter((o) => o.sku === p.sku && !['Finalizada', 'Disponível para venda'].includes(o.status) && o.previsao).sort((a, b) => a.previsao.localeCompare(b.previsao))[0]
      let st = 'OK'
      if (disp <= 0 && (pa.em_processo || 0) > 0) st = 'Em maceração'
      else if (disp <= 0 && q > 0) st = 'Repor'
      else if (cobertura !== null && cobertura < 21) st = 'Acabando'
      else if (disp > 0 && r60 === 0) st = 'Parado'
      else if (disp <= 0) st = 'Sem estoque'
      return { sku: p.sku, nome: nomePerfume(p.nome), publico: p.publico, q, fat, luc, margem: fat ? luc / fat : 0, disp, proc: pa.em_processo || 0, cobertura, pronta: op?.previsao, st }
    }).sort((a, b) => b.q - a.q || b.disp - a.disp)
    // público e canal
    const porPub = {}; const porCanal = {}
    for (const v of vs) { const pub = M.produtosMap[v.sku]?.publico || 'Outro'; porPub[pub] = (porPub[pub] || 0) + Number(v.quantidade || 0); const c = v.canal || 'Não informado'; porCanal[c] = (porCanal[c] || 0) + v.total }
    // clientes
    const porCli = {}
    for (const v of M.vendas.filter((x) => !x.cancel && x.cliente_id && x.cliente_id !== 'CLI-0001')) { const c = (porCli[v.cliente_id] = porCli[v.cliente_id] || { id: v.cliente_id, pedidos: new Set(), total: 0, ultima: '' }); c.pedidos.add(v.pedido || v.id); c.total += v.total; if (v.data > c.ultima) c.ultima = v.data }
    const clientes = Object.values(porCli).map((c) => ({ ...c, n: c.pedidos.size, nome: M.clientes.find((x) => x.id === c.id)?.nome || c.id })).sort((a, b) => b.total - a.total)
    const recorrentes = clientes.filter((c) => c.n >= 2).length
    const rec = recompra(M).filter((r) => !r.generico && ['Já deve ter acabado', 'Acaba em breve', 'Avisou que acabou'].includes(r.status))
    // alertas
    const alertas = [
      ...M.est.filter((e) => e.alerta !== 'OK' && e.entradas > 0).map((e) => ({ t: e.alerta === 'SEM SALDO' ? 'bad' : 'warn', m: `${e.descricao}: ${e.alerta.toLowerCase()} (${Number(e.saldo).toFixed(1)} ${e.unidade})`, to: '/estoque' })),
      ...M.contas.filter((c) => c.status === 'Vencido').map((c) => ({ t: 'bad', m: `Conta vencida: ${c.descricao} · ${brl(c.valor)}`, to: '/financeiro' })),
      ...M.ops.filter((o) => o.alerta).slice(0, 4).map((o) => ({ t: 'warn', m: `${o.id} ${nomePerfume(o.produto)}: ${o.alerta}`, to: '/producao' })),
      ...(M.est.find((e) => e.codigo === 'FRS-50')?.saldo < K.em_processo ? [{ t: 'bad', m: `Frascos 50 mL: ${M.est.find((e) => e.codigo === 'FRS-50').saldo} em estoque para ${K.em_processo} previstos em maceração.`, to: '/estoque' }] : []),
    ]
    return { vendasMes, projecao, dia, diasMes, invest, retorno, faltam, mesesPayback, ritmo, ranking, porPub, porCanal, clientes, recorrentes, rec, alertas, meses }
  }, [M, K, fluxo, hoje])
  const meta = Number(M.P.meta_mensal) || 0
  const serie = D.meses.slice(-12)
  const maxLL = Math.max(1, ...serie.map((m) => Math.abs(m.ll)))
  const pub = Object.entries(D.porPub).filter(([, v]) => v > 0).map(([k, v]) => ({ k, v, cor: COR_PUB[k] || '#6B6459' }))
  const totPub = pub.reduce((a, x) => a + x.v, 0)
  const canais = Object.entries(D.porCanal).sort((a, b) => b[1] - a[1])
  const maxCanal = canais[0]?.[1] || 1
  const recuperado = D.invest ? Math.min(1, Math.max(0, D.retorno / D.invest)) : 0
  const dre = [
    ['Faturamento bruto', K.bruto, 'base'], ['Descontos', -K.descontos], ['Faturamento líquido', K.fl, 'sub'], ['Impostos', -(K.fl - K.lb - K.cpv)], ['Custo dos perfumes (CPV)', -K.cpv],
    ['Lucro bruto', K.lb, 'sub'], ['Taxas, comissões, fretes, fixas e depreciação', -K.dop], ['Despesas financeiras', -(K.lb - K.dop - K.ll)], ['Lucro líquido', K.ll, 'fim'],
  ]
  const maxDre = Math.max(1, K.bruto)
  const nomePer = PERIODOS.find(([k]) => k === per)?.[1]
  return (
    <div className={'fc painel ' + (tema === 'escuro' ? 'escuro' : '')}>
      <div className="fc-pagina">
        <div className="fc-cab">
          <div><div className="fc-eyebrow">Maison Pysklevitz · visão do negócio</div><h1>Painel e números</h1></div>
          <div className="fc-acoes">
            <div className="fc-chips">{PERIODOS.map(([k, l]) => <button key={k} className={per === k ? 'on' : ''} onClick={() => { setPer(k); if (k === 'custom') setVerFiltros(true) }}>{l}</button>)}</div>
            <button className={'fc-pill' + (verFiltros || f.sku || f.publico || f.status ? ' ativo' : '')} onClick={() => setVerFiltros(!verFiltros)}>Filtros{f.sku || f.publico || f.status ? ' •' : ''}</button>
            <TemaBotao />
          </div>
        </div>
        {verFiltros && <div className="fc-card fc-filtros">
          {per === 'custom' && <><Field label="De"><Input type="date" value={f.ini} onChange={(v) => setF({ ...f, ini: v })} /></Field><Field label="Até"><Input type="date" value={f.fim} onChange={(v) => setF({ ...f, fim: v })} /></Field></>}
          <Field label="Fragrância"><Select value={f.sku} onChange={(v) => setF({ ...f, sku: v || '' })} placeholder="Todas" options={M.produtos.map((p) => ({ v: p.sku, l: nomePerfume(p.nome) }))} /></Field>
          <Field label="Público"><Select value={f.publico} onChange={(v) => setF({ ...f, publico: v || '' })} placeholder="Todos" options={LISTAS.publico} /></Field>
          <Field label="Status do pedido"><Select value={f.status} onChange={(v) => setF({ ...f, status: v || '' })} placeholder="Todos (sem cancelados)" options={LISTAS.stPed} /></Field>
          {(f.sku || f.publico || f.status) && <button className="ghost small" onClick={() => setF({ ...f, sku: '', publico: '', status: '' })}>Limpar</button>}
        </div>}

        <div className="fc-grade fc-g-hero">
          <section className="fc-hero">
            <div className="fc-hero-l">Lucro líquido · {nomePer.toLowerCase()}</div>
            <div className={'fc-hero-v' + (K.ll < 0 ? ' neg' : '')}><Num>{(K.ll < 0 ? '− ' : '') + reais(Math.abs(K.ll))}</Num></div>
            <div className="fc-hero-chips"><span>faturou {curto(K.fl)}</span><span>margem {pct(K.margem_liq, 0)}</span><span>{int(K.pedidos)} pedidos</span></div>
            <div className="fc-spark" aria-hidden="true">{serie.map((m) => <i key={m.idx} className={m.ll < 0 ? 'neg' : ''} style={{ height: 8 + (Math.abs(m.ll) / maxLL) * 46 }} />)}</div>
            <small className="fc-hero-nota">Já descontados custo dos perfumes, taxas, impostos, fretes, despesas fixas e depreciação dos equipamentos.</small>
          </section>
          <div className="fc-kpis2">
            <button className="fc-kpi" onClick={() => nav('/vendas')}><span className="l">Ticket médio</span><strong>{reais(K.ticket)}</strong><small>{int(K.vendidos)} frascos vendidos · markup {mx(K.markup)}</small></button>
            <button className="fc-kpi" onClick={() => nav('/estoque')}><span className="l">Pronto para vender</span><strong>{int(K.disponivel)} frascos</strong><small>{int(K.em_processo)} em maceração · estoque {curto(K.estoque)}</small></button>
          </div>
          <section className="fc-card fc-meta">
            <div className="fc-card-h"><h2>Meta de {new Date(hoje + 'T12:00:00').toLocaleDateString('pt-BR', { month: 'long' })}</h2>{meta > 0 && <span className={'fc-st ' + (D.projecao >= meta ? 'ok' : 'warn')}>{D.projecao >= meta ? 'no ritmo' : 'abaixo do ritmo'}</span>}</div>
            {meta > 0 ? <>
              <MeiaLua fatias={[{ v: Math.min(D.vendasMes, meta), cor: '#E7C98F' }, { v: Math.max(0, meta - D.vendasMes), cor: 'var(--fc-trilho)' }]} centro={pct(D.vendasMes / meta, 0)} sub={`${reais(D.vendasMes)} de ${reais(meta)}`} />
              <p className="fc-nota">No ritmo atual ({reais(D.vendasMes / Math.max(1, D.dia))}/dia) o mês fecha em <b>{reais(D.projecao)}</b>. {D.projecao < meta ? `Faltam ${reais(meta - D.vendasMes)}: cerca de ${Math.ceil((meta - D.vendasMes) / Math.max(1, K.ticket))} pedidos.` : 'Meta deve ser batida.'}</p>
            </> : <p className="fc-nota">Defina a meta mensal em Configurações para acompanhar o ritmo de vendas aqui.</p>}
          </section>
        </div>

        <div className="fc-grade fc-g-3">
          <section className="fc-card fc-span2">
            <div className="fc-card-h"><h2>Faturamento × lucro por mês</h2><span className="fc-leg"><i style={{ background: '#B08D57' }} />faturamento líquido <i style={{ background: 'var(--fc-tx)' }} />lucro líquido</span></div>
            <Barras altura={210} itens={serie.map((m) => ({ rot: m.label, dica: `${m.label}: faturou ${brl(m.fl)} · lucro ${brl(m.ll)}`, lado: [{ v: m.fl, cor: '#B08D57' }], partes: [{ v: m.ll, cor: 'var(--fc-tx)' }] }))} />
          </section>
          <section className="fc-card">
            <div className="fc-card-h"><h2>Retorno do investimento</h2></div>
            <div className="fc-payback"><b>{pct(recuperado, 0)}</b><span>recuperado</span></div>
            <div className="fc-barra grossa"><i style={{ width: recuperado * 100 + '%' }} /></div>
            <div className="fc-pares"><div><small>Investido</small><b>{reais(D.invest)}</b></div><div><small>Lucro acumulado</small><b className={D.retorno < 0 ? 'bad' : 'pos'}>{reais(D.retorno)}</b></div><div><small>Falta</small><b>{reais(D.faltam)}</b></div></div>
            <p className="fc-nota">{D.faltam <= 0 ? 'Investimento já recuperado. Daqui pra frente é lucro.' : D.mesesPayback ? `No ritmo dos últimos 3 meses (${reais(D.ritmo)}/mês), recupera em cerca de ${D.mesesPayback} ${D.mesesPayback === 1 ? 'mês' : 'meses'}.` : 'Ainda sem lucro mensal suficiente para estimar o prazo.'}</p>
          </section>
        </div>

        <section className="fc-card">
          <div className="fc-card-h"><h2>Fragrâncias</h2><span className="muted">vendas no período · estoque hoje · cobertura pelo ritmo dos últimos 60 dias</span></div>
          <Table keyField="sku" rows={D.ranking} onRow={() => nav('/produtos')} cols={[
            { h: 'Fragrância', r: (r) => <div className="fc-perf"><span className="fc-perf-dot" style={{ background: COR_PUB[r.publico] || '#6B6459' }} /><div><b>{r.nome}</b><div className="muted">{r.publico}</div></div></div> },
            { h: 'Vendidos', r: (r) => <><b>{int(r.q)}</b><span className="fc-mini"><i style={{ width: (r.q / Math.max(1, D.ranking[0]?.q || 1)) * 100 + '%' }} /></span></>, n: 1 },
            { h: 'Lucro', r: (r) => brl(r.luc), n: 1 }, { h: 'Margem', r: (r) => (r.fat ? pct(r.margem, 0) : '—'), n: 1 },
            { h: 'Pronto', r: (r) => int(r.disp), n: 1 }, { h: 'Maceração', r: (r) => (r.proc ? <>{int(r.proc)}{r.pronta && <div className="muted">pronto {dt(r.pronta).slice(0, 5)}</div>}</> : '—'), n: 1 },
            { h: 'Cobertura', r: (r) => (r.cobertura === null ? '—' : `${r.cobertura} dias`), n: 1 },
            { h: 'Situação', r: (r) => <span className={'fc-st ' + ({ OK: 'ok', Repor: 'bad', Acabando: 'warn', Parado: 'muted', 'Em maceração': 'gold', 'Sem estoque': 'muted' }[r.st])}>{r.st}</span> },
          ]} />
        </section>

        <div className="fc-grade fc-g-3">
          <section className="fc-card">
            <div className="fc-card-h"><h2>Do faturamento ao lucro</h2><span className="muted">{nomePer.toLowerCase()}</span></div>
            <div className="fc-dre">{dre.map(([l, v, tipo]) => (
              <div key={l} className={'fc-dre-l ' + (tipo || '')}>
                <span>{l}</span>
                <div className="fc-dre-b"><i className={v < 0 ? 'neg' : ''} style={{ width: Math.min(100, (Math.abs(v) / maxDre) * 100) + '%' }} /></div>
                <b className={v < 0 ? 'bad' : tipo === 'fim' ? (v >= 0 ? 'pos' : 'bad') : ''}>{v < 0 ? '− ' : ''}{brl(Math.abs(v))}</b>
              </div>
            ))}</div>
          </section>
          <section className="fc-card">
            <div className="fc-card-h"><h2>Quem compra</h2></div>
            {totPub > 0 ? <>
              <MeiaLua fatias={pub} centro={`${int(totPub)}`} sub="frascos no período" />
              <div className="fc-fatias">{pub.map((x) => <div key={x.k}><i style={{ background: x.cor }} /><span>{x.k}</span><b>{pct(x.v / totPub, 0)}</b></div>)}</div>
            </> : <p className="muted">Sem vendas no período.</p>}
            <h3 className="fc-sub">Canais de venda</h3>
            {canais.map(([c, v]) => <div key={c} className="fc-canal"><span>{c}</span><div className="fc-dre-b"><i style={{ width: (v / maxCanal) * 100 + '%' }} /></div><b>{curto(v)}</b></div>)}
          </section>
          <section className="fc-card">
            <div className="fc-card-h"><h2>Clientes</h2><button className="fc-link" onClick={() => nav('/clientes')}>ver todos</button></div>
            <div className="fc-pares"><div><small>Compraram</small><b>{int(D.clientes.length)}</b></div><div><small>Voltaram a comprar</small><b>{int(D.recorrentes)}</b></div><div><small>Taxa de recompra</small><b>{D.clientes.length ? pct(D.recorrentes / D.clientes.length, 0) : '—'}</b></div></div>
            <h3 className="fc-sub">Melhores clientes</h3>
            {D.clientes.slice(0, 5).map((c, i) => <div key={c.id} className="fc-top"><span className="fc-top-n">{i + 1}</span><span className="fc-top-nome">{c.nome}<small>{c.n} pedido(s) · última {dt(c.ultima)}</small></span><b>{reais(c.total)}</b></div>)}
            {D.clientes.length === 0 && <p className="muted">Cadastre o cliente nas vendas para ver aqui.</p>}
            {D.rec.length > 0 && <button className="fc-alerta warn" style={{ marginTop: 10, width: '100%' }} onClick={() => nav('/clientes?aba=recompra')}>Recompra: {D.rec.length} cliente(s) com perfume acabando · {D.rec.slice(0, 3).map((r) => r.cliente.nome.split(' ')[0]).join(', ')}{D.rec.length > 3 ? '…' : ''}</button>}
          </section>
        </div>

        <div className="fc-grade fc-g-2">
          <section className="fc-card">
            <div className="fc-card-h"><h2>Números do negócio</h2><span className="muted">{nomePer.toLowerCase()}</span></div>
            <div className="fc-numeros">
              {[['Faturamento líquido', brl(K.fl), `bruto ${brl(K.bruto)}`], ['Lucro bruto', brl(K.lb), `margem ${pct(K.margem_bruta, 0)}`], ['Custo dos perfumes', brl(K.cpv), `markup ${mx(K.markup)}`],
                ['Despesas operacionais', brl(K.dop), 'taxas, fretes, fixas, depreciação'], ['A receber', brl(K.receber), 'vendas ainda não recebidas'], ['A pagar', brl(K.pagar), 'contas em aberto'],
                ['Ponto de equilíbrio', brl(K.pe), 'vendas por mês para empatar'], ['ROI', pct(K.roi, 0), 'lucro ÷ investimento'], ['Produzidos / vendidos', `${int(K.produzidos)} / ${int(K.vendidos)}`, 'frascos']].map(([l, v, s]) => (
                <div key={l}><small>{l}</small><b>{v}</b><span>{s}</span></div>
              ))}
            </div>
          </section>
          <section className="fc-card">
            <div className="fc-card-h"><h2>Atenção</h2><span className={'fc-st ' + (D.alertas.length ? 'warn' : 'ok')}>{D.alertas.length ? `${D.alertas.length} itens` : 'tudo certo'}</span></div>
            <div className="fc-alertas">
              {D.alertas.length === 0 && <div className="fc-alerta muted">Nenhum alerta de estoque, produção ou contas.</div>}
              {D.alertas.slice(0, 8).map((a, i) => <button key={i} className={'fc-alerta ' + a.t} onClick={() => nav(a.to)}>{a.m}</button>)}
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}
