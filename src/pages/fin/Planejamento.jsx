import React, { useMemo, useState } from 'react'
import { useStore, Page, Card, Table, Modal, Field, Input, Select, Badge, confirmar } from '../../components/ui.jsx'
import { inserir, atualizar, proximoId, salvarPorChave } from '../../lib/db.js'
import { brl, pct, dt } from '../../lib/format.js'
import { valorRecorrente, EU, CONTAS, CATEGORIAS, nomeMes, nomeMesLongo, projecao, progressoMetas, faturasCartao, gerarParcelas, hojeISO, cartaoDaConta, tetoCartao, historicoTeto, faturaAberta, somaMes } from '../../lib/financas.js'
import { reais, curto, Barras } from './comum.jsx'
import { SalarioPrevisto } from './Salario.jsx'

export default function Planejamento() {
  const { F, run, acesso } = useStore()
  const hoje = hojeISO()
  const [cen, setCen] = useState('base')
  const fator = { otimista: 0.9, base: 1, pessimista: 1.15 }[cen]
  const P = useMemo(() => projecao(F, 6, fator, hoje), [F, fator, hoje])
  const teto = tetoCartao(F, F.cartoes[0] ? faturaAberta(F.cartoes[0], hoje) : hoje.slice(0, 7))
  const [sim, setSim] = useState({ valor: 2400, parcelas: 6, conta: F.cartoes[0]?.conta || 'Itaú – cartão' })
  const [rc, setRc] = useState(null)
  const fats = useMemo(() => faturasCartao(F, hoje), [F, hoje])
  const cart = cartaoDaConta(F, sim.conta)
  const simP = Number(sim.valor) > 0 ? gerarParcelas({ data: hoje, valor: Number(sim.valor), descricao: 'Simulação' }, Number(sim.parcelas) || 1, cart) : []
  const comps = [...new Set([...P.map((p) => p.comp), ...simP.map((p) => p.competencia)])].sort().slice(0, 8)
  const totComp = (c) => fats.filter((f) => f.comp === c).reduce((a, f) => a + f.total, 0)
  return (
    <div className="fc-pagina">
      <div className="fc-cab"><div><div className="fc-eyebrow">Projeções, contas fixas, metas e simulação</div><h1>Planejamento</h1></div></div>
      <section className="fc-card">
        <div className="fc-card-h"><h2>Próximos 6 meses</h2>
          <div className="fc-chips">{['otimista', 'base', 'pessimista'].map((k) => <button key={k} className={cen === k ? 'on' : ''} onClick={() => setCen(k)}>{k[0].toUpperCase() + k.slice(1)}</button>)}</div></div>
        <SalarioPrevisto />
        <small className="muted">Receita = salário previsto de cada mês. Gastos do dia a dia = média dos seus últimos 6 meses (sem parcelas, moradia, fixos e assinaturas){cen === 'otimista' ? ' − 10%' : cen === 'pessimista' ? ' + 15%' : ''}. Terceiros não entram.</small>
        <Table keyField="comp" rows={P} cols={[
          { h: 'Mês', r: (p) => <b>{nomeMesLongo(p.comp)}</b> }, { h: 'Receita', r: (p) => brl(p.receita), n: 1 }, { h: 'Moradia', r: (p) => brl(p.moradia), n: 1 },
          { h: 'Parcelas já feitas', r: (p) => brl(p.parcelas), n: 1 }, { h: 'Fixos e assinaturas', r: (p) => brl(p.fixos), n: 1 }, { h: 'Dia a dia (prev.)', r: (p) => brl(p.variaveis), n: 1 }, { h: 'Sobra', r: (p) => <b className={p.sobra < 1000 ? 'bad' : 'pos'}>{brl(p.sobra)}</b>, n: 1 },
        ]} />
        <p className="fc-nota">É uma estimativa: muda conforme você lança e importa as faturas.</p>
      </section>

      <div className="fc-grade fc-g-2">
        <section className="fc-card">
          <div className="fc-card-h"><h2>Simular compra parcelada</h2></div>
          <div className="form">
            <Field label="Valor (R$)"><Input type="number" value={sim.valor} onChange={(v) => setSim({ ...sim, valor: v })} /></Field>
            <Field label="Parcelas"><Select value={String(sim.parcelas)} onChange={(v) => setSim({ ...sim, parcelas: Number(v) })} options={Array.from({ length: 12 }, (_, i) => ({ v: String(i + 1), l: i ? `${i + 1}x` : 'À vista' }))} /></Field>
            <Field label="Cartão"><Select value={sim.conta} onChange={(v) => setSim({ ...sim, conta: v })} options={F.cartoes.filter((c) => c.ativo !== false).map((c) => c.conta)} /></Field>
          </div>
          <Barras altura={170} teto={teto} rotTeto={teto ? `teto ${curto(teto)}` : ''} itens={comps.map((c) => { const nova = simP.filter((p) => p.competencia === c).reduce((a, p) => a + p.valor, 0); const atual = totComp(c); return { rot: nomeMes(c), dica: `${nomeMesLongo(c)}: fatura ${brl(atual)} + nova ${brl(nova)}`, partes: [{ v: atual, cor: 'var(--fc-tx)' }, { v: nova, cor: teto && atual + nova > teto ? 'var(--fc-neg)' : '#E7C98F' }] } })} />
          <p className="fc-nota">Compra feita hoje entra a partir da fatura de {simP[0] ? nomeMesLongo(simP[0].competencia) : '—'}. Escuro = faturas previstas · dourado = nova compra · vermelho = passa do teto.</p>
        </section>
        <section className="fc-card">
          <div className="fc-card-h"><h2>Fixos e assinaturas</h2><a className="fc-link" href="#/financas/fixos">gerenciar</a></div>
          <small className="muted">Entram em todos os meses da projeção até você cancelar, com o preço de cada mês.</small>
          {F.recorrentes.filter((r) => !r.cancelado_em).slice(0, 8).map((r) => <div key={r.id} className="fc-ult"><span>{r.descricao} <small>· {r.tipo || 'Conta fixa'}</small></span><b>{brl(valorRecorrente(r, hoje.slice(0, 7)))}</b></div>)}
          {F.recorrentes.length === 0 && <p className="muted">Nenhum cadastrado. Cadastre em Fixos e assinaturas.</p>}
        </section>
      </div>
      <Metas />
    </div>
  )
}

// ======================= Metas =======================
export function Metas() {
  const { F, db, add, upd, del, run } = useStore()
  const compAberta = F.cartoes[0] ? faturaAberta(F.cartoes[0], hojeISO()) : hojeISO().slice(0, 7)
  const histTeto = historicoTeto(F)
  const comp = hojeISO().slice(0, 7)
  const M = progressoMetas(F, comp)
  const [ed, setEd] = useState(null)
  const [pt, setPt] = useState(null)
  const [ap, setAp] = useState(null)
  const ativos = F.patrimonio.filter((p) => p.tipo !== 'Dívida')
  const dividas = F.patrimonio.filter((p) => p.tipo === 'Dívida')
  const ult = (lista) => Object.values(lista.reduce((a, p) => { if (!a[p.nome] || p.data > a[p.nome].data) a[p.nome] = p; return a }, {}))
  const totAtivo = ult(ativos).reduce((a, p) => a + p.valor, 0) + F.L.filter((l) => l.tipo === 'Investimento' && l.data > (ult(ativos).map((p) => p.data).sort().pop() || '')).reduce((a, l) => a + l.valor, 0)
  const totDiv = ult(dividas).reduce((a, p) => a + p.valor, 0)
  const TIPO = { aporte_mensal: 'Guardar por mês', saldo_alvo: 'Chegar a um valor', teto_cartao: 'Teto do cartão', percentual_poupanca: '% do salário' }
  return (
    <Page title="Metas e patrimônio" sub="Suas metas SMART: o que, quanto, até quando — e como está indo."
      actions={<><button className="secondary" onClick={() => setAp({ meta: 'Reserva de emergência', valor: '', data: new Date().toISOString().slice(0, 10) })}>+ Registrar aporte</button><button className="primary" onClick={() => setEd({ novo: true, nome: '', tipo: 'aporte_mensal', valor: '', inicio: '', prazo: '', prioridade: F.metas.length + 1, obs: '' })}>+ Meta</button></>}>
      <div className="metas">
        {M.map((m) => (
          <button key={m.id} className="meta" onClick={() => setEd({ ...m })}>
            <div className="meta-top"><span className="meta-n">{m.prioridade}</span><div><b>{m.nome}</b><small>{TIPO[m.tipo]} · {m.tipo === 'percentual_poupanca' ? pct(m.valor, 0) : m.teto ? brl(m.alvo) : brl(m.valor)}{m.teto && histTeto.find((h) => h.desde > compAberta) ? ` → ${brl(histTeto.find((h) => h.desde > compAberta).valor)} a partir de ${nomeMes(histTeto.find((h) => h.desde > compAberta).desde)}` : ''}{m.prazo ? ` · até ${dt(String(m.prazo).slice(0, 10))}` : ''}</small></div>
              <Badge tone={!m.comecou ? '' : m.ok ? 'ok' : m.teto ? 'bad' : 'warn'}>{!m.comecou ? 'começa ' + nomeMes(String(m.inicio).slice(0, 7)) : m.ok ? 'no ritmo' : m.teto ? 'acima' : 'atrás'}</Badge></div>
            <span className="bar"><i className={m.teto && m.pct > 1 ? 'bad' : ''} style={{ width: Math.min(100, (m.pct || 0) * 100) + '%' }} /></span>
            <small>{m.linha}</small>
            {m.obs && <small className="muted">{m.obs}</small>}
          </button>
        ))}
      </div>
      <div className="fin-grid mt">
        <Card title="Patrimônio" right={<button className="secondary small" onClick={() => setPt({ nome: '', tipo: 'Investimento', valor: '', data: new Date().toISOString().slice(0, 10), obs: '' })}>+ Atualizar saldo</button>}>
          <div className="kpis">
            <div className="kpi"><span className="kpi-l">Investido</span><strong className="kpi-v">{brl(totAtivo)}</strong></div>
            <div className="kpi"><span className="kpi-l">Dívidas</span><strong className="kpi-v">{brl(totDiv)}</strong></div>
          </div>
          <Table keyField="id" rows={[...F.patrimonio].sort((a, b) => b.data.localeCompare(a.data))} cols={[
            { h: 'Data', r: (p) => dt(p.data) }, { h: 'Item', r: (p) => <><b>{p.nome}</b>{p.obs && <div className="muted">{p.obs}</div>}</> }, { h: 'Tipo', r: (p) => p.tipo },
            { h: 'Saldo', r: (p) => <b className={p.tipo === 'Dívida' ? 'neg' : ''}>{brl(p.valor)}</b>, n: 1 },
            { h: '', r: (p) => <button className="ghost small" onClick={async () => (await confirmar('Apagar este registro de patrimônio?', { perigo: true, ok: 'Apagar' })) && del('fin_patrimonio', p.id, 'Registro apagado.')}>Apagar</button> },
          ]} />
          <p className="note">Atualize o saldo da caixinha e do financiamento uma vez por mês. Aportes lançados como “Investimento” somam no investido até a próxima atualização.</p>
        </Card>
      </div>
      {ed && <Modal title={ed.novo ? 'Nova meta' : ed.nome} onClose={() => setEd(null)}>
        <div className="form">
          <Field label="Nome" span={2}><Input value={ed.nome} onChange={(v) => setEd({ ...ed, nome: v })} /></Field>
          <Field label="Tipo"><Select value={ed.tipo} onChange={(v) => setEd({ ...ed, tipo: v })} options={Object.entries(TIPO).map(([v, l]) => ({ v, l }))} /></Field>
          <Field label={ed.tipo === 'percentual_poupanca' ? 'Percentual (0,20 = 20%)' : 'Valor (R$)'}><Input type="number" step="0.01" value={ed.valor} onChange={(v) => setEd({ ...ed, valor: v })} /></Field>
          {!ed.novo && ed.tipo === 'teto_cartao' && <Field label="O valor novo vale a partir da fatura de" span={2}><Select value={ed.desde || compAberta} onChange={(v) => setEd({ ...ed, desde: v })} options={Array.from({ length: 13 }, (_, i) => somaMes(compAberta, i - 1)).map((c) => ({ v: c, l: nomeMesLongo(c) }))} /></Field>}
          {!ed.novo && ed.tipo === 'teto_cartao' && <p className="note" style={{ gridColumn: '1 / -1', margin: 0 }}>O teto vale só para a <b>sua parte</b> da fatura (sem compras de outras pessoas). Mudar o valor aqui não altera os meses anteriores.{histTeto.length > 0 && <> Histórico: {histTeto.map((h) => `${h.desde === '0000-00' ? 'antes' : 'desde ' + nomeMes(h.desde)}: ${brl(h.valor)}`).join(' · ')}.</>}</p>}
          <Field label="Começa em"><Input type="date" value={String(ed.inicio || '').slice(0, 10)} onChange={(v) => setEd({ ...ed, inicio: v })} /></Field>
          <Field label="Prazo"><Input type="date" value={String(ed.prazo || '').slice(0, 10)} onChange={(v) => setEd({ ...ed, prazo: v })} /></Field>
          <Field label="Prioridade"><Input type="number" value={ed.prioridade} onChange={(v) => setEd({ ...ed, prioridade: v })} /></Field>
          <Field label="Observação" span={2}><Input value={ed.obs} onChange={(v) => setEd({ ...ed, obs: v })} /></Field>
        </div>
        <div className="modal-foot">
          {!ed.novo && <button className="danger" onClick={async () => (await confirmar('Excluir esta meta?', { perigo: true, ok: 'Excluir' })) && del('fin_metas', ed.id, 'Meta excluída.').then((ok) => ok && setEd(null))}>Excluir</button>}
          <button className="ghost" onClick={() => setEd(null)}>Cancelar</button>
          <button className="primary" disabled={!ed.nome || !(Number(ed.valor) > 0)} onClick={async () => {
            const r = { nome: ed.nome, tipo: ed.tipo, valor: Number(ed.valor), inicio: ed.inicio || null, prazo: ed.prazo || null, prioridade: Number(ed.prioridade) || 1, obs: ed.obs || null, ativa: true }
            // teto do cartão: o valor novo entra no histórico a partir do mês escolhido (meses anteriores não mudam)
            const antes = (db.fin_metas || []).find((x) => x.id === ed.id)
            if (!ed.novo && ed.tipo === 'teto_cartao' && antes && Number(antes.valor) !== r.valor) {
              const desde = ed.desde || compAberta
              let h = historicoTeto(F)
              if (!h.length) h = [{ desde: '0000-00', valor: Number(antes.valor) }]
              h = [...h.filter((x) => x.desde !== desde), { desde, valor: r.valor }].sort((a, b) => a.desde.localeCompare(b.desde))
              const ok = await run(async () => { await salvarPorChave('fin_config', { chave: 'teto_cartao_hist', valor: JSON.stringify(h) }); await atualizar('fin_metas', ed.id, r) }, `Teto do cartão: ${brl(r.valor)} a partir da fatura de ${nomeMesLongo(desde)}.`)
              if (ok) setEd(null)
              return
            }
            const ok = ed.novo ? await add('fin_metas', { ...r, id: proximoId(db.fin_metas || [], 'id', 'MT-', 2) }, 'Meta criada.') : await upd('fin_metas', ed.id, r, 'Meta atualizada.')
            if (ok) setEd(null)
          }}>Salvar</button>
        </div>
      </Modal>}
      {pt && <Modal title="Atualizar saldo" onClose={() => setPt(null)}>
        <div className="form">
          <Field label="Item" span={2}><Input value={pt.nome} onChange={(v) => setPt({ ...pt, nome: v })} list="pt-nomes" /><datalist id="pt-nomes">{[...new Set(F.patrimonio.map((p) => p.nome))].map((x) => <option key={x} value={x} />)}</datalist></Field>
          <Field label="Tipo"><Select value={pt.tipo} onChange={(v) => setPt({ ...pt, tipo: v })} options={['Investimento', 'Conta', 'Dívida', 'Bem']} /></Field>
          <Field label="Saldo (R$)"><Input type="number" step="0.01" value={pt.valor} onChange={(v) => setPt({ ...pt, valor: v })} /></Field>
          <Field label="Data"><Input type="date" value={pt.data} onChange={(v) => setPt({ ...pt, data: v })} /></Field>
          <Field label="Observação"><Input value={pt.obs} onChange={(v) => setPt({ ...pt, obs: v })} /></Field>
        </div>
        <div className="modal-foot"><button className="ghost" onClick={() => setPt(null)}>Cancelar</button><button className="primary" disabled={!pt.nome || pt.valor === ''} onClick={async () => { if (await add('fin_patrimonio', { ...pt, valor: Number(pt.valor), id: proximoId(F.patrimonio, 'id', 'PT-') }, 'Saldo atualizado.')) setPt(null) }}>Salvar</button></div>
      </Modal>}
      {ap && <Modal title="Registrar aporte" onClose={() => setAp(null)}>
        <div className="form">
          <Field label="Meta"><Select value={ap.meta} onChange={(v) => setAp({ ...ap, meta: v })} options={F.metas.filter((m) => m.tipo === 'aporte_mensal').map((m) => m.nome)} /></Field>
          <Field label="Valor (R$)"><Input type="number" step="0.01" value={ap.valor} onChange={(v) => setAp({ ...ap, valor: v })} /></Field>
          <Field label="Data"><Input type="date" value={ap.data} onChange={(v) => setAp({ ...ap, data: v })} /></Field>
        </div>
        <p className="note">Entra como “Investimento”: não conta como gasto, soma no patrimônio e na meta.</p>
        <div className="modal-foot"><button className="ghost" onClick={() => setAp(null)}>Cancelar</button><button className="primary" disabled={!(Number(ap.valor) > 0)} onClick={async () => {
          if (await add('fin_lancamentos', { id: proximoId(db.fin_lancamentos, 'id', 'FL-', 5), data: ap.data, competencia: ap.data.slice(0, 7), conta: 'Nubank – conta', tipo: 'Investimento', categoria: 'Investimento', subcategoria: ap.meta, descricao: `Aporte · ${ap.meta}`, valor: Number(ap.valor), pessoa: EU, origem: 'manual', revisar: false }, 'Aporte registrado.')) setAp(null)
        }}>Salvar</button></div>
      </Modal>}
    </Page>
  )
}
