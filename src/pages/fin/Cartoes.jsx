import React, { useMemo, useState } from 'react'
import { useStore, Modal, Field, Input, Select, Table, avisar } from '../../components/ui.jsx'
import { salvarPorChave } from '../../lib/db.js'
import { brl, dt, pct } from '../../lib/format.js'
import { EU, nomeMes, nomeMesLongo, faturasCartao, faturaAberta, datasFatura, hojeISO, gasto, natureza, ehCartao, CATEGORIAS, parcelasFuturas } from '../../lib/financas.js'
import { reais, curto, St, corCartao, proximoId, efeitoCartao } from './comum.jsx'
import { EditLanc } from './Lancamentos.jsx'

export default function Cartoes() {
  const { F, acesso, run } = useStore()
  const hoje = hojeISO()
  const ativos = F.cartoes.filter((c) => c.ativo !== false)
  const [conta, setConta] = useState(ativos[0]?.conta || 'Itaú – cartão')
  const c = F.cartoes.find((x) => x.conta === conta) || ativos[0]
  const fats = useMemo(() => faturasCartao(F, hoje), [F, hoje])
  const doCartao = fats.filter((f) => f.conta === conta)
  const aberta = c ? faturaAberta(c, hoje) : null
  const [comp, setComp] = useState(aberta)
  const [filtro, setFiltro] = useState({ pessoa: '', natureza: '', categoria: '' })
  const [edit, setEdit] = useState(null)
  const [cfg, setCfg] = useState(false)
  const [verParc, setVerParc] = useState(false)
  const fat = doCartao.find((f) => f.comp === comp) || { comp, total: 0, seu: 0, terceiros: 0, status: 'Aberta', ...(c ? datasFatura(c, comp) : {}) }
  const linhas = F.L.filter((l) => l.conta === conta && l.competencia === comp && gasto(l) !== 0
    && (!filtro.pessoa || (l.pessoa || EU) === filtro.pessoa) && (!filtro.natureza || natureza(l) === filtro.natureza) && (!filtro.categoria || l.categoria === filtro.categoria))
    .sort((a, b) => b.data.localeCompare(a.data))
  const projetadas = parcelasFuturas(F.L).filter((p) => p.comp === comp).flatMap((p) => p.itens.filter((i) => i.conta === conta).map((i) => ({ ...i, id: i.id + '-p', parcela: i.parcelaFutura, projetada: true })))
  const pessoas = [...new Set(F.L.filter((l) => l.conta === conta && l.competencia === comp).map((l) => l.pessoa || EU))]
  const comps = [...new Set([...doCartao.map((f) => f.comp), aberta])].sort()
  const naoPagas = doCartao.filter((f) => !['Paga'].includes(f.status) && f.comp >= (aberta || '')).reduce((a, f) => a + f.total, 0)
  const marcar = (status) => run(() => salvarPorChave('fin_faturas', { id: `${conta}|${comp}`, conta, competencia: comp, status, pago_em: status === 'Paga' ? hoje : null, valor_pago: status === 'Paga' ? Math.round(fat.total * 100) / 100 : null, obs: 'Marcado no app' }),
    status === 'Paga' ? 'Fatura marcada como paga. (Pagamento de fatura não entra como despesa.)' : 'Status da fatura atualizado.')
  const i = comps.indexOf(comp)
  const etapas = [
    { n: 1, t: 'Compras', d: fat.inicio ? `${dt(fat.inicio).slice(0, 5)} a ${dt(somaDia(fat.fechamento, -1)).slice(0, 5)}` : '—', feito: true },
    { n: 2, t: 'Fechamento', d: fat.fechamento ? dt(fat.fechamento) : '—', feito: fat.fechamento && hoje >= fat.fechamento },
    { n: 3, t: 'Fatura', d: `${nomeMes(comp)} · ${reais(fat.total)}`, feito: fat.fechamento && hoje >= fat.fechamento },
    { n: 4, t: 'Vencimento', d: fat.vencimento ? dt(fat.vencimento) : '—', feito: fat.vencimento && hoje > fat.vencimento },
    { n: 5, t: 'Pagamento', d: fat.status === 'Paga' ? (fat.pagoEm ? `pago ${dt(fat.pagoEm)}` : 'paga') : fat.status === 'Vencida' ? 'sem pagamento registrado' : 'pendente', feito: fat.status === 'Paga' },
  ]
  return (
    <div className="fc-pagina">
      <div className="fc-cab">
        <div><div className="fc-eyebrow">Fatura atual, próximas e parcelas</div><h1>Cartões e faturas</h1></div>
        {acesso.fin && <button className="fc-pill" onClick={() => setCfg(true)}>Configurar cartões</button>}
      </div>
      <div className="fc-cartoes">
        {ativos.map((x) => {
          const k = faturaAberta(x, hoje); const fa = fats.find((f) => f.conta === x.conta && f.comp === k)
          const usado = fats.filter((f) => f.conta === x.conta && f.status !== 'Paga' && f.comp >= k).reduce((a, f) => a + f.total, 0)
          const prox = fats.find((f) => f.conta === x.conta && f.comp > k)
          const d = datasFatura(x, k); const [c1, c2, c3] = corCartao(x)
          return (
            <button key={x.id} className={'fc-cartao grande' + (x.conta === conta ? ' on' : '')} style={{ '--c1': c1, '--c2': c2, '--c3': c3 }} onClick={() => { setConta(x.conta); setComp(k) }} aria-pressed={x.conta === conta} {...efeitoCartao}>
              <div className="fc-cartao-top"><b>{x.nome}</b><span>{x.final ? `•••• ${x.final}` : ''}</span></div>
              <div className="fc-chip" />
              <div className="fc-cartao-l">Fatura aberta · {nomeMes(k)}</div>
              <div className="fc-cartao-v">{reais(fa?.total || 0)}</div>
              <div className="fc-cartao-info"><span>Fecha <b>{dt(d.fechamento).slice(0, 5)}</b></span><span>Vence <b>{dt(d.vencimento).slice(0, 5)}</b></span><span>Próxima já tem <b>{reais(prox?.total || 0)}</b></span></div>
              {x.limite > 0 && <div className="fc-cartao-barra"><i style={{ width: Math.min(100, (usado / x.limite) * 100) + '%' }} /><small>Limite usado {reais(usado)} de {reais(x.limite)} ({pct(usado / x.limite, 0)})</small></div>}
            </button>
          )
        })}
      </div>

      <section className="fc-card">
        <div className="fc-card-h"><h2>Ciclo da fatura · {c?.nome} · {nomeMesLongo(comp)}</h2><St s={fat.status} /></div>
        <small className="muted">Compra no dia do fechamento (dia {c?.dia_fechamento}): {c?.compra_no_fechamento === 'atual' ? 'entra na fatura atual' : 'vai para a fatura seguinte'}. A competência é o mês da fatura, não o da compra.</small>
        <div className="fc-linha">{etapas.map((e) => <div key={e.n} className={'fc-etapa' + (e.feito ? ' feito' : '')}><span>{e.n}</span><b>{e.t}</b><small>{e.d}</small></div>)}</div>
        <div className="fc-fat-resumo">
          <div><small>Total</small><b>{brl(fat.total)}</b></div><div><small>Seu</small><b>{brl(fat.seu)}</b></div><div><small>De terceiros</small><b>{brl(fat.terceiros)}</b></div>
          {acesso.fin && <div className="fc-fat-acao">{fat.status === 'Paga' ? <button className="ghost small" onClick={() => marcar('Fechada')}>Desfazer pagamento</button> : <button className="primary small" onClick={() => marcar('Paga')} disabled={!F.tem2} title={F.tem2 ? '' : 'Rode a migração 2.0 para registrar pagamentos'}>Marcar como paga</button>}</div>}
        </div>
      </section>

      <section className="fc-card">
        <div className="fc-filtros">
          <div className="fin-mes">
            <button className="secondary small" disabled={i <= 0} onClick={() => setComp(comps[i - 1])} aria-label="Fatura anterior">‹</button>
            <select value={comp} onChange={(e) => setComp(e.target.value)} aria-label="Fatura">{[...comps].reverse().map((x) => <option key={x} value={x}>Fatura de {nomeMesLongo(x)}{x === aberta ? ' (aberta)' : ''}</option>)}</select>
            <button className="secondary small" disabled={i >= comps.length - 1} onClick={() => setComp(comps[i + 1])} aria-label="Próxima fatura">›</button>
          </div>
          <div className="fc-chips">
            <button className={comp === aberta ? 'on' : ''} onClick={() => setComp(aberta)}>Fatura aberta</button>
            {comps.includes(somaM(aberta, 1)) && <button className={comp === somaM(aberta, 1) ? 'on' : ''} onClick={() => setComp(somaM(aberta, 1))}>Próxima</button>}
            <button className={verParc ? 'on' : ''} onClick={() => setVerParc(!verParc)}>Parcelamentos futuros</button>
          </div>
          <Select value={filtro.pessoa} onChange={(v) => setFiltro({ ...filtro, pessoa: v || '' })} options={[{ v: '', l: 'Todas as pessoas' }, ...pessoas]} aria-label="Pessoa" />
          <Select value={filtro.natureza} onChange={(v) => setFiltro({ ...filtro, natureza: v || '' })} options={[{ v: '', l: 'Seu e de terceiros' }, { v: 'pessoal', l: 'Só seu' }, { v: 'terceiro', l: 'Só de terceiros' }]} aria-label="De quem" />
          <Select value={filtro.categoria} onChange={(v) => setFiltro({ ...filtro, categoria: v || '' })} options={[{ v: '', l: 'Todas as categorias' }, ...Object.keys(CATEGORIAS)]} aria-label="Categoria" />
        </div>
        {verParc ? <Parcelamentos conta={conta} /> : <>
          <p className="fc-nota">{linhas.length} compra(s) lançada(s){projetadas.length ? ` + ${projetadas.length} parcela(s) prevista(s) de compras antigas` : ''} · vence em {fat.vencimento ? dt(fat.vencimento) : '—'}</p>
          <Table keyField="id" rows={[...linhas, ...projetadas.filter((p) => (!filtro.pessoa || (p.pessoa || EU) === filtro.pessoa) && (!filtro.natureza || natureza(p) === filtro.natureza))]} onRow={acesso.fin ? (l) => !l.projetada && setEdit(l) : undefined} empty="Nenhuma compra nesta fatura ainda." cols={[
            { h: 'Compra', r: (l) => <div className="cel-desc"><b>{l.descricao}</b><div className="muted">{l.categoria}{l.subcategoria ? ' · ' + l.subcategoria : ''}{l.parcela ? ` · parcela ${l.parcela}` : ''}{l.projetada ? ' · prevista' : ''}</div></div> },
            { h: 'Data da compra', r: (l) => dt(l.data) },
            { h: 'Quem', r: (l) => natureza(l) === 'terceiro' ? <span className="fc-st gold">Terceiro · {l.pessoa}</span> : <span className="fc-st muted">Seu</span> },
            { h: 'Valor', r: (l) => <b className={l.tipo === 'Estorno' ? 'pos' : ''}>{l.tipo === 'Estorno' ? '− ' : ''}{brl(l.valor)}</b>, n: 1 },
          ]} />
        </>}
      </section>

      <section className="fc-card">
        <div className="fc-card-h"><h2>Faturas · {c?.nome}</h2><span className="muted">não pagas a partir da aberta: {reais(naoPagas)}</span></div>
        <Table keyField="comp" rows={[...doCartao].reverse().slice(0, 18)} onRow={(f) => setComp(f.comp)} cols={[
          { h: 'Fatura', r: (f) => <b>{nomeMesLongo(f.comp)}</b> }, { h: 'Vence', r: (f) => dt(f.vencimento) }, { h: 'Status', r: (f) => <St s={f.status} /> },
          { h: 'Seu', r: (f) => brl(f.seu), n: 1 }, { h: 'Terceiros', r: (f) => brl(f.terceiros), n: 1 }, { h: 'Total', r: (f) => <b>{brl(f.total)}</b>, n: 1 },
        ]} />
      </section>
      {edit && <EditLanc l={edit} onClose={() => setEdit(null)} />}
      {cfg && <ConfigCartoes onClose={() => setCfg(false)} />}
    </div>
  )
}
const somaDia = (iso, k) => { const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + k); return d.toISOString().slice(0, 10) }
const somaM = (comp, k) => { if (!comp) return comp; let y = +comp.slice(0, 4), m = +comp.slice(5, 7) + k; while (m > 12) { m -= 12; y++ } return `${y}-${String(m).padStart(2, '0')}` }

function Parcelamentos({ conta }) {
  const { F } = useStore()
  const hoje = hojeISO()
  const c = F.cartoes.find((x) => x.conta === conta)
  const aberta = c ? faturaAberta(c, hoje) : hoje.slice(0, 7)
  // compras parceladas com parcelas daqui pra frente (lançadas ou previstas)
  const grupos = {}
  for (const l of F.L) if (l.conta === conta && l.parcela && l.competencia >= aberta && gasto(l) > 0) { const k = l.grupo || String(l.descricao).replace(/\s*-?\s*\d+\/\d+$/, '') + '|' + l.valor; (grupos[k] = grupos[k] || { desc: String(l.descricao).replace(/\s*-?\s*\d+\/\d+$/, ''), valor: l.valor, pessoa: l.pessoa, itens: [] }).itens.push({ comp: l.competencia, parcela: l.parcela }) }
  for (const p of parcelasFuturas(F.L)) for (const it of p.itens) if (it.conta === conta && p.comp >= aberta) { const k = String(it.descricao).replace(/\s*-?\s*\d+\/\d+$/, '') + '|' + it.valor; (grupos[k] = grupos[k] || { desc: String(it.descricao).replace(/\s*-?\s*\d+\/\d+$/, ''), valor: it.valor, pessoa: it.pessoa, itens: [] }).itens.push({ comp: p.comp, parcela: it.parcelaFutura }) }
  const lista = Object.values(grupos).map((g) => ({ ...g, faltam: g.itens.length, ate: g.itens.map((i) => i.comp).sort().pop(), total: g.valor * g.itens.length })).sort((a, b) => b.total - a.total)
  return <>
    <p className="fc-nota">Cada parcela aparece só na fatura dela. Aqui você vê quanto ainda falta pagar de cada compra parcelada (a partir da fatura aberta).</p>
    <Table keyField="desc" rows={lista} empty="Nenhuma parcela futura." cols={[
      { h: 'Compra', r: (g) => <b>{g.desc}</b> }, { h: 'Quem', r: (g) => g.pessoa && g.pessoa !== EU ? <span className="fc-st gold">{g.pessoa}</span> : 'Seu' },
      { h: 'Parcela', r: (g) => brl(g.valor), n: 1 }, { h: 'Faltam', r: (g) => `${g.faltam}x`, n: 1 }, { h: 'Até', r: (g) => nomeMes(g.ate) }, { h: 'Ainda a pagar', r: (g) => <b>{brl(g.total)}</b>, n: 1 },
    ]} foot={['Total', '', '', '', '', brl(lista.reduce((a, g) => a + g.total, 0))]} />
  </>
}

function ConfigCartoes({ onClose }) {
  const { F, run } = useStore()
  const [lista, setLista] = useState(F.cartoes.map((c) => ({ ...c })))
  const set = (i, k, v) => setLista(lista.map((c, j) => (j === i ? { ...c, [k]: v } : c)))
  const novo = () => setLista([...lista, { id: proximoId(lista, 'id', 'CT-', 2), nome: '', conta: '', dia_fechamento: 1, dia_vencimento: 10, compra_no_fechamento: 'proxima', limite: 0, cor: 'creme', ativo: true, ordem: lista.length + 1, novo: true }])
  const salvar = async () => {
    for (const c of lista) if (!c.nome || !c.conta || !(c.dia_fechamento >= 1 && c.dia_fechamento <= 31) || !(c.dia_vencimento >= 1 && c.dia_vencimento <= 31)) { await avisar('Preencha nome, conta e dias (1 a 31) de todos os cartões.'); return }
    const ok = await run(async () => { for (const { novo: _n, ...c } of lista) await salvarPorChave('fin_cartoes', { ...c, dia_fechamento: Number(c.dia_fechamento), dia_vencimento: Number(c.dia_vencimento), limite: Number(c.limite) || null }) }, 'Cartões salvos. As próximas compras já usam as regras novas.')
    if (ok) onClose()
  }
  return (
    <Modal title="Configurar cartões" onClose={onClose} wide>
      {!F.tem2 && <p className="fc-aviso">Rode a migração 2.0 no Supabase para salvar as regras dos cartões.</p>}
      <p className="note">Mudar o dia de fechamento vale para os <b>próximos lançamentos</b>. Lançamentos já feitos e faturas importadas não mudam.</p>
      {lista.map((c, i) => (
        <div key={c.id} className="fc-cfg">
          <div className="form">
            <Field label="Nome"><Input value={c.nome} onChange={(v) => set(i, 'nome', v)} /></Field>
            <Field label="Conta (como aparece nos lançamentos)" hint={c.novo ? 'ex.: Inter – cartão (precisa ter “cartão” no nome)' : ''}><Input value={c.conta} onChange={(v) => set(i, 'conta', v)} disabled={!c.novo} /></Field>
            <Field label="Dia do fechamento"><Input type="number" min="1" max="31" value={c.dia_fechamento} onChange={(v) => set(i, 'dia_fechamento', v)} /></Field>
            <Field label="Dia do vencimento"><Input type="number" min="1" max="31" value={c.dia_vencimento} onChange={(v) => set(i, 'dia_vencimento', v)} /></Field>
            <Field label="Compra no dia do fechamento"><Select value={c.compra_no_fechamento} onChange={(v) => set(i, 'compra_no_fechamento', v)} options={[{ v: 'proxima', l: 'Vai para a fatura seguinte' }, { v: 'atual', l: 'Entra na fatura atual' }]} /></Field>
            <Field label="Limite (R$)"><Input type="number" value={c.limite} onChange={(v) => set(i, 'limite', v)} /></Field>
            <Field label="Final do cartão"><Input value={c.final} onChange={(v) => set(i, 'final', v)} placeholder="opcional" maxLength={4} /></Field>
            <Field label="Cor"><Select value={c.cor} onChange={(v) => set(i, 'cor', v)} options={[{ v: 'grafite', l: 'Grafite e dourado' }, { v: 'bronze', l: 'Bronze' }, { v: 'creme', l: 'Creme' }, { v: 'vinho', l: 'Vinho' }, { v: 'azul', l: 'Azul noite' }]} /></Field>
          </div>
          <label className="chk"><input type="checkbox" checked={c.ativo !== false} onChange={(e) => set(i, 'ativo', e.target.checked)} /> Cartão ativo</label>
        </div>
      ))}
      <div className="modal-foot"><button className="ghost" onClick={novo}>+ Novo cartão</button><span style={{ flex: 1 }} /><button className="ghost" onClick={onClose}>Cancelar</button><button className="primary" onClick={salvar} disabled={!F.tem2}>Salvar</button></div>
    </Modal>
  )
}
