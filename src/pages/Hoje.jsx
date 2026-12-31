import React, { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useStore, Num } from '../components/ui.jsx'
import Stories from '../components/Stories.jsx'
import Frasco from '../components/Frasco.jsx'
import { Ic, Mono } from '../components/icons.jsx'
import { today, recompra, caixa } from '../lib/calc.js'
import { faturasCartao, faturaAberta, hojeISO, nomeMes, tetoCartao } from '../lib/financas.js'
import { brl, int, pct } from '../lib/format.js'

const DIAS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado']
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
const primeiro = (nome) => (nome || '').split(' ')[0]
const lista = (xs, n = 2) => xs.slice(0, n).join(', ') + (xs.length > n ? ` e +${xs.length - n}` : '')
const brlCurto = (v) => (Math.abs(v) >= 1000 ? `R$ ${(v / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mil` : brl(v).replace(',00', ''))

export default function Hoje() {
  const { M, F, acesso } = useStore()
  const agora = new Date()
  const hora = agora.getHours()
  const saud = hora < 12 ? 'Bom dia' : hora < 18 ? 'Boa tarde' : 'Boa noite'
  const data = `${DIAS[agora.getDay()][0].toUpperCase() + DIAS[agora.getDay()].slice(1)}, ${agora.getDate()} de ${MESES[agora.getMonth()]}`
  const hj = today(), mes = hj.slice(0, 7)

  const d = useMemo(() => {
    const vs = M.vendas.filter((v) => !v.cancel)
    const doMes = vs.filter((v) => v.data?.startsWith(mes))
    const semana = new Date(Date.now() - 7 * 86400000).toISOString().slice(0, 10)
    const fat = doMes.reduce((a, v) => a + v.total, 0)
    const lucro = doMes.reduce((a, v) => a + v.lucro, 0)
    const pend = vs.filter((v) => v.saldo_receber > 0.005)
    const nomeCli = (id) => M.clientes.find((c) => c.id === id)?.nome || 'Não informado'
    const porCli = {}
    pend.forEach((v) => { const k = v.cliente_id || '?'; porCli[k] = (porCli[k] || 0) + v.saldo_receber })
    const rec = recompra(M).filter((r) => !r.generico && ['Já deve ter acabado', 'Acaba em breve', 'Avisou que acabou'].includes(r.status))
    const envase = M.ops.filter((o) => o.status !== 'Finalizada' && o.restante > 0 && o.previsao && o.previsao <= hj)
    const frs = M.est.find((e) => e.codigo === 'FRS-50')
    const emProc = M.pa.reduce((a, x) => a + x.em_processo, 0)
    const vencidas = M.contas.filter((c) => c.status === 'Vencido')
    const baixos = M.est.filter((e) => e.alerta !== 'OK' && e.entradas > 0 && e.codigo !== 'FRS-50')
    const t = []
    if (rec.length) t.push({ to: '/clientes', ic: 'recompra', tom: 'bad', n: rec.length, t: 'Chamar para recompra', s: `${lista(rec.map((r) => primeiro(r.cliente.nome)))} · perfume acabando` })
    if (pend.length) t.push({ to: '/vendas?pend=1', ic: 'financeiro', tom: 'warn', n: Object.keys(porCli).length, t: 'Cobrar pagamento pendente', s: lista(Object.entries(porCli).map(([id, v]) => `${primeiro(nomeCli(id))} ${brl(v).replace(',00', '')}`)) })
    if (envase.length) t.push({ to: '/producao', ic: 'producao', tom: 'ok', n: envase.length, t: 'Prontos para envase', s: `${lista(envase.map((o) => (o.produto || '').replace(/ (M|F)$/, '')))} · passaram de ${envase[0].mat} dias` })
    if (frs && frs.saldo < Math.max(emProc, 5)) t.push({ to: '/estoque', ic: 'produtos', tom: 'bad', n: '!', t: 'Frascos 50 mL acabando', s: `${int(frs.saldo)} em estoque · ${int(emProc)} frasco(s) para envasar` })
    if (vencidas.length) t.push({ to: '/financeiro', ic: 'alerta', tom: 'bad', n: vencidas.length, t: 'Contas vencidas', s: lista(vencidas.map((c) => c.descricao)) })
    if (baixos.length) t.push({ to: '/estoque', ic: 'estoque', tom: 'warn', n: baixos.length, t: 'Insumos com estoque baixo', s: lista(baixos.map((e) => e.descricao)) })
    // painel lateral
    const dias14 = Array.from({ length: 14 }, (_, i) => { const d = new Date(Date.now() - (13 - i) * 86400000); const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; return { iso, dia: d.getDate(), sem: DIAS[d.getDay()].slice(0, 1).toUpperCase(), v: vs.filter((v) => v.data === iso).reduce((a, v) => a + v.total, 0) } })
    const ant14 = vs.filter((v) => v.data >= new Date(Date.now() - 27 * 86400000).toISOString().slice(0, 10) && v.data < dias14[0].iso).reduce((a, v) => a + v.total, 0)
    const tot14 = dias14.reduce((a, x) => a + x.v, 0)
    const ultimas = [...vs].sort((a, b) => (b.data || '').localeCompare(a.data || '') || String(b.id).localeCompare(String(a.id))).slice(0, 5)
      .map((v) => ({ id: v.id, cli: primeiro(nomeCli(v.cliente_id)), perf: (M.produtosMap[v.sku]?.nome || v.sku).replace(/ (M|F)$/, ''), q: v.quantidade, total: v.total, data: v.data, pago: v.saldo_receber <= 0.005 }))
    const prontos = M.pa.filter((x) => x.disponivel > 0).map((x) => ({ nome: x.nome.replace(/ (M|F)$/, ''), q: x.disponivel })).sort((a, b) => b.q - a.q)
    const limite = new Date(Date.now() + 21 * 86400000).toISOString().slice(0, 10)
    const chegando = M.ops.filter((o) => !['Finalizada', 'Disponível para venda'].includes(o.status) && o.restante > 0 && o.previsao && o.previsao <= limite)
      .sort((a, b) => a.previsao.localeCompare(b.previsao)).map((o) => ({ id: o.id, nome: (o.produto || '').replace(/ (M|F)$/, ''), q: o.restante, data: o.previsao, pronto: o.previsao <= hj }))
    const proxRec = recompra(M).filter((r) => !r.generico && r.diasRestantes != null && r.diasRestantes > 0 && r.diasRestantes <= 45).slice(0, 4)
      .map((r) => ({ id: r.cliente.id, nome: r.cliente.nome, dias: r.diasRestantes, perf: (r.ultimos || []).join(', ') }))
    return { rec, dias14, tot14, ant14, ultimas, prontos, chegando, proxRec, frascosProntos: prontos.reduce((a, x) => a + x.q, 0), n: doMes.length, novos: doMes.filter((v) => v.data >= semana).length, fat, lucro, receber: pend.reduce((a, v) => a + v.saldo_receber, 0), pendN: pend.length, tarefas: t }
  }, [M, mes, hj])

  const C = useMemo(() => caixa(M), [M])
  const meta = Number(M.P.meta_mensal) || 0
  const max14 = Math.max(1, ...d.dias14.map((x) => x.v))
  const var14 = d.ant14 ? d.tot14 / d.ant14 - 1 : null
  const fmtD = (iso) => iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}` : ''
  const fin = acesso.fin && F && F.L.length > 0 ? (() => { const h = hojeISO(); const k = F.cartoes[0] ? faturaAberta(F.cartoes[0], h) : h.slice(0, 7); const fs = faturasCartao(F, h).filter((x) => x.comp === k); return { comp: k, total: fs.reduce((a, x) => a + x.total, 0), seu: fs.reduce((a, x) => a + x.seu, 0), teto: tetoCartao(F, k) || 4000 } })() : null
  // Stories: os recados do dia, com os mesmos números das telas
  const stories = (() => {
    const out = []
    const melhor = d.dias14.reduce((m, x) => (x.v > m.v ? x : m), { v: 0 })
    out.push({ id: 'vendas', nome: 'Vendas', icone: Ic.vendas({ size: 22 }), tema: 'ouro', sobre: 'Últimos 14 dias', grande: brlCurto(d.tot14),
      texto: d.tot14 ? `${var14 !== null ? `${var14 >= 0 ? 'Subiu' : 'Caiu'} ${pct(Math.abs(var14), 0)} em relação às duas semanas anteriores. ` : ''}O dia mais forte foi ${fmtD(melhor.iso)}, com ${brl(melhor.v)}.` : 'Nenhuma venda nos últimos 14 dias. Que tal chamar um cliente antigo?',
      acao: 'Ver painel', to: '/painel' })
    if (d.rec.length) out.push({ id: 'recompra', nome: 'Recompra', icone: Ic.recompra({ size: 22 }), tema: 'verde', tom: 'alerta', sobre: d.rec.length > 1 ? `${d.rec.length} clientes para chamar` : 'Cliente para chamar', grande: primeiro(d.rec[0].cliente.nome),
      texto: `${lista(d.rec.map((r) => primeiro(r.cliente.nome)), 3)}: o perfume deve estar acabando. Bom momento para oferecer reposição.`, acao: 'Ver clientes', to: '/clientes' })
    else if (d.proxRec.length) out.push({ id: 'recompra', nome: 'Recompra', icone: Ic.recompra({ size: 22 }), tema: 'verde', sobre: 'Próxima recompra', grande: primeiro(d.proxRec[0].nome),
      texto: `O perfume de ${primeiro(d.proxRec[0].nome)} deve acabar em cerca de ${d.proxRec[0].dias} dias${d.proxRec[0].perf ? ` (${d.proxRec[0].perf})` : ''}.`, acao: 'Ver clientes', to: '/clientes' })
    if (fin) {
      const fs = faturasCartao(F, hojeISO()).filter((x) => x.comp === fin.comp)
      const venc = fs.map((x) => x.vencimento).filter(Boolean).sort()[0]
      const terc = fs.reduce((a, x) => a + x.terceiros, 0)
      out.push({ id: 'fatura', nome: 'Fatura', icone: Ic.financas({ size: 22 }), tema: 'terra', tom: fin.seu > fin.teto ? 'alerta' : '', sobre: `Fatura aberta · ${nomeMes(fin.comp)}`, grande: brlCurto(fin.total),
        texto: `${venc ? `Vence em ${fmtD(venc)}. ` : ''}Sua parte: ${brl(fin.seu)}. ${fin.seu > fin.teto ? `Está ${brl(fin.seu - fin.teto)} acima do teto de ${brl(fin.teto)}.` : `Cabem ${brl(fin.teto - fin.seu)} até o teto de ${brl(fin.teto)}.`}${terc > 0.009 ? ` ${brl(terc)} são de outras pessoas.` : ''}`,
        acao: 'Ver cartões', to: '/financas/cartoes' })
    }
    const alertaEst = d.tarefas.find((t) => t.to === '/estoque')
    out.push({ id: 'estoque', nome: 'Estoque', icone: Ic.estoque({ size: 22 }), tema: 'escuro', tom: alertaEst ? 'alerta' : '', sobre: alertaEst ? 'Atenção no estoque' : 'Prontos para vender', grande: `${int(d.frascosProntos)} pronto${d.frascosProntos === 1 ? '' : 's'}`,
      texto: [alertaEst ? `${alertaEst.t}: ${alertaEst.s}.` : null, d.chegando.length ? `${d.chegando.length} produção(ões) ficam prontas nas próximas semanas.` : null].filter(Boolean).join(' ') || 'Estoque em dia.',
      acao: 'Ver estoque', to: '/estoque' })
    if (d.tarefas.length) out.push({ id: 'hoje', nome: 'Para hoje', icone: Ic.alerta({ size: 22 }), tema: 'ouro', tom: 'alerta', sobre: `${d.tarefas.length} pendência${d.tarefas.length > 1 ? 's' : ''}`, grande: d.tarefas[0].t,
      texto: d.tarefas.slice(0, 3).map((t) => `${t.t}${t.s ? ` (${t.s})` : ''}`).join(' · '), acao: 'Resolver agora', to: d.tarefas[0].to })
    return out
  })()
  return (
    <div className="hoje">
      <header className="hoje-hero">
        <div className="hoje-hero-in">
          <div className="hoje-top"><div className="hoje-marca"><Mono size={30} /><span>PYSK</span></div><Link to="/painel" className="hero-btn" aria-label="Painel e números">{Ic.painel({ size: 20 })}</Link></div>
          <div className="hoje-data">{data}</div>
          <div className="hoje-saud">
            <h1>{saud}, Guilherme</h1>
            <div className="hoje-mini">
              <Link to="/estoque"><b>{int(d.frascosProntos)}</b><span>prontos para vender</span></Link>
              <Link to="/producao"><b>{int(M.pa.reduce((a, x) => a + x.em_processo, 0))}</b><span>em maceração</span></Link>
              <Link to="/clientes"><b>{int(new Set(M.vendas.filter((v) => !v.cancel && v.cliente_id && v.cliente_id !== 'CLI-0001').map((v) => v.cliente_id)).size)}</b><span>clientes</span></Link>
            </div>
          </div>
          <Stories itens={stories} />
        </div>
      </header>
      <section className="hoje-kpis" aria-label="Resumo do mês">
        <div><span className="l">Vendas · {MESES[agora.getMonth()].slice(0, 3)}</span><strong><Num>{int(d.n)}</Num></strong><span className="s ok">{d.novos ? `+${d.novos} na semana` : 'nenhuma na semana'}</span></div>
        <div><span className="l">Faturado no mês</span><strong><Num>{brlCurto(d.fat)}</Num></strong><span className="s">{meta ? `${pct(d.fat / meta, 0)} da meta` : 'sem meta definida'}</span></div>
        <div><span className="l">Lucro do mês</span><strong><Num>{brlCurto(d.lucro)}</Num></strong><span className="s">margem {pct(d.fat ? d.lucro / d.fat : 0, 0)}</span></div>
        <div><span className="l">A receber</span><strong><Num>{brlCurto(d.receber)}</Num></strong><span className={'s' + (d.pendN ? ' warn' : '')}>{d.pendN ? `${d.pendN} pendente(s)` : 'tudo recebido'}</span></div>
      </section>

      <div className="hoje-corpo">
        <div className="hoje-col">
          {meta > 0 && <Link to="/painel" className="hj-card hj-link hj-meta">
            <Frasco valor={d.fat} meta={meta} tam={86} />
            <span className="hj-meta-t"><span className="hj-l">Meta de {MESES[agora.getMonth()]}</span><b className="hj-v">{brl(d.fat)}</b>
              <small>{d.fat >= meta ? `Meta de ${brl(meta)} batida. ${d.fat > meta ? `Passou ${brl(d.fat - meta)}.` : ''}` : `Faltam ${brl(meta - d.fat)} para encher o frasco (${brl(meta)}).`}</small></span>
          </Link>}
          <section className="hoje-lista">
            <div className="hoje-lista-head"><h2>Para hoje</h2><span>{d.tarefas.length ? `${d.tarefas.length} pendência${d.tarefas.length > 1 ? 's' : ''}` : ''}</span></div>
            {d.tarefas.length === 0 && <div className="tarefa vazia">Tudo em dia por aqui. Bom momento para postar no Instagram ou chamar um cliente antigo.</div>}
            {d.tarefas.map((t) => (
              <Link key={t.t} to={t.to} className="tarefa">
                <span className="t-ic">{Ic[t.ic]({ size: 20 })}</span>
                <span className="t-tx"><b>{t.t}</b><small>{t.s}</small></span>
                <span className={'t-n ' + t.tom}>{t.n}</span>
              </Link>
            ))}
          </section>
          <section className="hoje-atalhos">
            <Link to="/vendas?nova=1" className="atalho escuro">{Ic.mais_({ size: 22 })}<span>Nova venda</span></Link>
            <Link to="/producao" className="atalho">{Ic.producao({ size: 22 })}<span>Produção</span></Link>
            <Link to="/estoque" className="atalho">{Ic.estoque({ size: 22 })}<span>Estoque</span></Link>
            <Link to="/clientes" className="atalho">{Ic.clientes({ size: 22 })}<span>Clientes</span></Link>
          </section>
          <section className="hoje-lista">
            <div className="hoje-lista-head"><h2>Dinheiro</h2></div>
            <div className="hoje-duo">
              <Link to="/caixa" className="hj-card hj-link">
                <span className="hj-l">{Ic.caixa({ size: 18 })} Caixa da empresa</span>
                {C.iniciado ? <><b className="hj-v">{brl(C.saldo)}</b><small>Pode virar salário: <b>{brl(C.disponivel)}</b></small></> : <><b className="hj-v sm">Começar controle</b><small>Informe quanto tem hoje e o app acompanha entradas, saídas e o seu salário.</small></>}
              </Link>
              {fin && <Link to="/financas" className="hj-card hj-link">
                <span className="hj-l">{Ic.financas({ size: 18 })} Fatura aberta · {nomeMes(fin.comp)}</span>
                <b className={'hj-v' + (fin.seu > fin.teto ? ' bad' : '')}>{brl(fin.total)}</b>
                <span className="hk-barra"><i className={fin.seu > fin.teto ? 'bad' : ''} style={{ width: Math.min(100, (fin.seu / fin.teto) * 100) + '%' }} /></span>
                <small>sua parte {brl(fin.seu)} · {fin.seu > fin.teto ? `${brl(fin.seu - fin.teto)} acima do teto` : `cabem ${brl(fin.teto - fin.seu)} até o teto de ${brl(fin.teto)}`}</small>
              </Link>}
            </div>
          </section>
        </div>

        <div className="hoje-lado" role="complementary" aria-label="Resumo rápido">
          <section className="hj-card">
            <div className="hj-h"><h3>Vendas · 14 dias</h3><Link to="/painel">painel</Link></div>
            <div className="hj-total"><b>{brl(d.tot14)}</b>{var14 !== null && <span className={var14 >= 0 ? 'ok' : 'bad'}>{var14 >= 0 ? '▲' : '▼'} {pct(Math.abs(var14), 0)} vs. 14 dias antes</span>}</div>
            <div className="hj-barras" role="img" aria-label="Faturamento por dia nos últimos 14 dias">
              {d.dias14.map((x) => <div key={x.iso} title={`${fmtD(x.iso)}: ${brl(x.v)}`}><i className={x.iso === hj ? 'hoje' : ''} style={{ height: x.v ? 6 + (x.v / max14) * 64 : 3 }} /><span>{x.dia}</span></div>)}
            </div>
          </section>

          <section className="hj-card">
            <div className="hj-h"><h3>Últimas vendas</h3><Link to="/vendas">ver todas</Link></div>
            {d.ultimas.length === 0 && <p className="hj-vazio">Nenhuma venda ainda.</p>}
            {d.ultimas.map((v) => (
              <div key={v.id} className="hj-linha">
                <span className="hj-av">{(v.cli || '?').slice(0, 1)}</span>
                <span className="hj-tx"><b>{v.cli === 'Não' ? 'Cliente não informado' : v.cli}</b><small>{v.q}× {v.perf} · {fmtD(v.data)}</small></span>
                <span className="hj-dir"><b>{brl(v.total).replace(',00', '')}</b><small className={v.pago ? 'ok' : 'warn'}>{v.pago ? 'pago' : 'a receber'}</small></span>
              </div>
            ))}
          </section>

          <section className="hj-card">
            <div className="hj-h"><h3>Vitrine</h3><Link to="/estoque">estoque</Link></div>
            <div className="hj-sub">{int(d.frascosProntos)} frasco(s) prontos para vender</div>
            {d.prontos.length ? <div className="hj-chips">{d.prontos.map((x) => <span key={x.nome}>{x.nome}<b>{x.q}</b></span>)}</div> : <p className="hj-vazio">Nenhum perfume pronto no momento.</p>}
            {d.chegando.length > 0 && <>
              <div className="hj-sub" style={{ marginTop: 12 }}>Ficam prontos em breve</div>
              {d.chegando.slice(0, 5).map((o) => <div key={o.id} className="hj-linha mini"><span className={'hj-dot' + (o.pronto ? ' ok' : '')} /><span className="hj-tx"><b>{o.nome}</b><small>{o.q} frasco(s)</small></span><span className="hj-dir"><small className={o.pronto ? 'ok' : ''}>{o.pronto ? 'pronto para envase' : fmtD(o.data)}</small></span></div>)}
            </>}
          </section>

          {d.proxRec.length > 0 && <section className="hj-card">
            <div className="hj-h"><h3>Recompra nas próximas semanas</h3><Link to="/clientes">clientes</Link></div>
            {d.proxRec.map((r) => <div key={r.id} className="hj-linha mini"><span className="hj-av">{r.nome.slice(0, 1)}</span><span className="hj-tx"><b>{r.nome}</b><small>{r.perf}</small></span><span className="hj-dir"><small>em {r.dias} dias</small></span></div>)}
          </section>}
        </div>
      </div>
    </div>
  )
}
