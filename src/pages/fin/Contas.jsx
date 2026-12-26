// Minhas contas: quanto tenho em cada conta e quanto está investido
import React, { useMemo, useState } from 'react'
import { useStore, Modal, Field, Input, Select, Table } from '../../components/ui.jsx'
import { inserir, atualizar, salvarPorChave, proximoId } from '../../lib/db.js'
import { brl, dt } from '../../lib/format.js'
import { EU, saldosContas, hojeISO, nomeMesLongo, resumo, natureza, gasto, faturasCartao, faturaAberta, previsoesRecorrentes, ehCartao } from '../../lib/financas.js'
import { reais, novoIdLanc } from './comum.jsx'

const TIPOS_CONTA = ['Conta corrente', 'Investimento', 'Poupança', 'Dinheiro']

export default function Contas() {
  const { F, db, run, acesso } = useStore()
  const hoje = hojeISO()
  const S = useMemo(() => saldosContas(F, hoje), [F, hoje])
  const [ajuste, setAjuste] = useState(null)
  const [nova, setNova] = useState(null)
  const [mov, setMov] = useState(null)
  const [ver, setVer] = useState(null)
  const [todos, setTodos] = useState(null)
  const disp = S.filter((c) => ['Conta corrente', 'Dinheiro'].includes(c.tipo))
  const inv = S.filter((c) => ['Investimento', 'Poupança'].includes(c.tipo))
  const soma = (xs) => xs.reduce((a, c) => a + (c.saldo || 0), 0)
  const semSaldo = S.filter((c) => c.saldo == null)
  // o que ainda vai sair da conta neste mês: faturas abertas/fechadas que vencem até o fim do mês + contas fixas previstas
  const fimMes = (() => { const d = new Date(hoje + 'T12:00:00'); d.setDate(d.getDate() + 30); return d.toISOString().slice(0, 10) })()
  const fats = faturasCartao(F, hoje).filter((f) => f.vencimento && f.vencimento >= hoje && f.vencimento <= fimMes && f.status !== 'Paga')
  const fixos = previsoesRecorrentes(F, hoje, 2).filter((p) => !ehCartao(p) && (p.pessoa || EU) === EU).filter((p) => { const d = `${p.competencia}-${String(Math.min(p.dia || 28, 28)).padStart(2, '0')}`; return d >= hoje && d <= fimMes })
  const aSair = fats.reduce((a, f) => a + f.total, 0) + fixos.reduce((a, p) => a + p.valor, 0)
  const mes = resumo(F.L.filter((l) => l.competencia === hoje.slice(0, 7)))
  const investidoMes = F.L.filter((l) => l.data.slice(0, 7) === hoje.slice(0, 7) && l.tipo === 'Investimento').reduce((a, l) => a + l.valor, 0)
  const pode = acesso.fin && F.tem3
  const maxId = () => [...(db.fin_lancamentos || []).map((l) => String(l.id))].sort().pop() || null
  const salvarAjuste = async () => {
    if (await run(() => atualizar('fin_contas', ajuste.c.id, { saldo_inicial: Number(ajuste.valor), data_inicial: ajuste.data, ultimo_id: maxId() }), 'Saldo atualizado. Daqui pra frente o app soma e desconta os lançamentos desta conta.')) setAjuste(null)
  }
  const salvarNova = async () => {
    if (await run(() => inserir('fin_contas', { id: proximoId(F.contas, 'id', 'CC-', 2), nome: nova.nome, tipo: nova.tipo, saldo_inicial: nova.valor === '' ? null : Number(nova.valor), data_inicial: nova.valor === '' ? null : hoje, ultimo_id: maxId(), ativo: true, ordem: F.contas.length + 1 }), 'Conta criada.')) setNova(null)
  }
  const salvarMov = async () => {
    const l = { id: novoIdLanc(db.fin_lancamentos)[0], data: mov.data, competencia: mov.data.slice(0, 7), conta: mov.de, conta_destino: mov.para, tipo: mov.tipo, categoria: mov.tipo === 'Investimento' ? 'Investimentos' : mov.tipo === 'Resgate' ? 'Investimentos' : 'Transferência', subcategoria: mov.tipo, descricao: mov.desc || `${mov.tipo}: ${mov.de} → ${mov.para}`, valor: Number(mov.valor), pessoa: EU, origem: 'manual', revisar: false }
    if (await run(() => inserir('fin_lancamentos', l), mov.tipo === 'Investimento' ? 'Aporte registrado: saiu da conta e entrou no investimento.' : 'Movimentação registrada.')) setMov(null)
  }
  return (
    <div className="fc-pagina">
      <div className="fc-cab">
        <div><div className="fc-eyebrow">Quanto você tem de verdade</div><h1>Minhas contas</h1></div>
        {pode && <div className="fc-acoes">
          <button className="secondary" onClick={() => setMov({ tipo: 'Transferência', de: 'Itaú – conta', para: 'Nubank – conta', valor: '', data: hoje, desc: '' })}>Transferir</button>
          <button className="primary" onClick={() => setMov({ tipo: 'Investimento', de: 'Itaú – conta', para: inv[0]?.nome || 'Nubank – caixinha', valor: '', data: hoje, desc: '' })}>+ Investir</button>
        </div>}
      </div>
      {!F.tem3 && acesso.fin && <div className="fc-aviso">Rode no Supabase o arquivo <b>migracao_2026-12-24_fixos_contas.sql</b> para ativar o saldo das contas.</div>}
      {F.tem3 && semSaldo.length > 0 && <div className="fc-explica fc-explica-acao"><span><b>Primeiro passo:</b> abra o app de cada banco e informe quanto tem hoje em {semSaldo.map((c) => c.nome).join(', ')}. A partir daí o app soma salário e entradas, e desconta gastos, faturas pagas e investimentos lançados.</span>{pode && <button className="primary" onClick={() => setTodos({ data: hoje, valores: Object.fromEntries(S.map((c) => [c.id, c.saldo == null ? '' : c.saldo.toFixed(2)])) })}>Informar saldos de hoje</button>}</div>}

      <div className="fc-grade fc-g-hero">
        <section className="fc-hero">
          <div className="fc-hero-l">Disponível nas contas</div>
          <div className="fc-hero-v">{reais(soma(disp))}</div>
          <div className="fc-hero-chips"><span>sai nos próximos 30 dias {reais(aSair)}</span><span>sobra {reais(soma(disp) - aSair)}</span></div>
          <small className="fc-hero-nota">Faturas que vencem nos próximos 30 dias e contas fixas ainda não pagas.</small>
        </section>
        <div className="fc-kpis2">
          <div className="fc-kpi"><span className="l">Investido</span><strong>{reais(soma(inv))}</strong><small>{investidoMes ? `+ ${reais(investidoMes)} aportados neste mês` : 'nenhum aporte neste mês'}</small></div>
          <div className="fc-kpi"><span className="l">Patrimônio líquido em conta</span><strong>{reais(soma(disp) + soma(inv))}</strong><small>contas + investimentos (sem o financiamento)</small></div>
        </div>
        <section className="fc-card">
          <div className="fc-card-h"><h2>{nomeMesLongo(hoje.slice(0, 7)).replace(/^./, (x) => x.toUpperCase())}</h2></div>
          <div className="fc-conta-linhas"><div><span>Entrou</span><b className="pos">{reais(mes.receita)}</b></div><div><span>Seus gastos</span><b>{reais(mes.despesa)}</b></div><div><span>Investiu</span><b>{reais(investidoMes)}</b></div></div>
          <h3 className="fc-sub">Sai nos próximos 30 dias</h3>
          {[...fats.map((f) => ({ k: f.conta + f.comp, n: `Fatura ${f.cartao?.nome || f.conta}`, d: f.vencimento, v: f.total })), ...fixos.map((p) => ({ k: p.id, n: p.descricao, d: `${p.competencia}-${String(p.dia || 28).padStart(2, '0')}`, v: p.valor }))].sort((a, b) => a.d.localeCompare(b.d)).map((x) => <div key={x.k} className="fc-ult"><span>{x.n} <small>· {dt(x.d)}</small></span><b>{reais(x.v)}</b></div>)}
          {fats.length + fixos.length === 0 && <p className="muted" style={{ margin: 0 }}>Nada vencendo nos próximos 30 dias.</p>}
        </section>
      </div>

      <div className="fc-contas">
        {S.map((c) => (
          <section key={c.id} className={'fc-card fc-conta ' + (['Investimento', 'Poupança'].includes(c.tipo) ? 'inv' : '')}>
            <div className="fc-card-h"><h2>{c.nome}</h2><span className="fc-st muted">{c.tipo}</span></div>
            {c.saldo == null ? <p className="muted">Saldo ainda não informado.</p> : <>
              <div className="fc-conta-v">{reais(c.saldo)}</div>
              <small className="muted">informado {brl(c.saldo_inicial)} em {dt(c.data_inicial)} · {c.movsDesde} lançamento(s) depois</small>
            </>}
            <div className="fc-conta-linhas">
              <div><span>Entrou no mês</span><b className="pos">{reais(c.entrou)}</b></div>
              <div><span>Saiu no mês</span><b>{reais(c.saiu)}</b></div>
              <div><span>Último lançamento</span><b>{c.ultimo ? dt(c.ultimo) : '—'}</b></div>
            </div>
            {pode && <div className="fc-fixo-b"><button className={c.saldo == null ? 'primary small' : 'ghost small'} onClick={() => setAjuste({ c, valor: c.saldo == null ? '' : c.saldo.toFixed(2), data: hoje })}>{c.saldo == null ? 'Informar saldo' : 'Conferir com o banco'}</button><button className="ghost small" onClick={() => setVer(c)}>Movimentos</button></div>}
          </section>
        ))}
        {pode && <button className="fc-card fc-conta-nova" onClick={() => setNova({ nome: '', tipo: 'Investimento', valor: '' })}>+ Nova conta ou investimento</button>}
      </div>

      {ajuste && <Modal title={`Saldo · ${ajuste.c.nome}`} onClose={() => setAjuste(null)}>
        <p className="note">Abra o app do banco e digite o saldo exato. O app passa a partir deste valor: tudo que você lançar ou importar depois desta data soma ou desconta.{ajuste.c.saldo != null ? ` Hoje o app calcula ${brl(ajuste.c.saldo)}.` : ''}</p>
        <div className="form">
          <Field label="Saldo no banco (R$)"><Input type="number" step="0.01" value={ajuste.valor} onChange={(v) => setAjuste({ ...ajuste, valor: v })} autoFocus /></Field>
          <Field label="Data do saldo" hint="Lançamentos até esta data já estão dentro do saldo."><Input type="date" value={ajuste.data} onChange={(v) => setAjuste({ ...ajuste, data: v })} /></Field>
        </div>
        {ajuste.c.saldo != null && ajuste.valor !== '' && Math.abs(Number(ajuste.valor) - ajuste.c.saldo) > 0.009 && <p className="fc-explica">Diferença de {brl(Number(ajuste.valor) - ajuste.c.saldo)}: provavelmente algum gasto ou entrada não foi lançado. O saldo do banco passa a valer.</p>}
        <div className="modal-foot"><button className="ghost" onClick={() => setAjuste(null)}>Cancelar</button><button className="primary" disabled={ajuste.valor === '' || !ajuste.data} onClick={salvarAjuste}>Salvar saldo</button></div>
      </Modal>}

      {todos && <Modal title="Saldos de hoje" onClose={() => setTodos(null)}>
        <p className="note">Digite quanto tem agora em cada conta (abra o app do banco e conte o dinheiro da carteira). É o ponto de partida: tudo que você lançar ou importar depois disso soma ou desconta. Deixe em branco a conta que não usa.</p>
        <div className="form">
          {S.map((c) => <Field key={c.id} label={`${c.nome} (R$)`}><Input type="number" step="0.01" inputMode="decimal" value={todos.valores[c.id]} onChange={(v) => setTodos({ ...todos, valores: { ...todos.valores, [c.id]: v } })} /></Field>)}
          <Field label="Data dos saldos"><Input type="date" value={todos.data} onChange={(v) => setTodos({ ...todos, data: v })} /></Field>
        </div>
        <div className="modal-foot"><button className="ghost" onClick={() => setTodos(null)}>Cancelar</button><button className="primary" disabled={!S.some((c) => todos.valores[c.id] !== '')} onClick={async () => {
          const ult = maxId()
          const ok = await run(async () => { for (const c of S) if (todos.valores[c.id] !== '' && todos.valores[c.id] != null) await atualizar('fin_contas', c.id, { saldo_inicial: Number(todos.valores[c.id]), data_inicial: todos.data, ultimo_id: ult }) }, 'Saldos salvos. A partir de agora o app acompanha cada conta.')
          if (ok) setTodos(null)
        }}>Salvar saldos</button></div>
      </Modal>}

      {nova && <Modal title="Nova conta ou investimento" onClose={() => setNova(null)}>
        <div className="form">
          <Field label="Nome" span={2} hint="ex.: Nubank – caixinha, Tesouro Selic, Inter – conta"><Input value={nova.nome} onChange={(v) => setNova({ ...nova, nome: v })} autoFocus /></Field>
          <Field label="Tipo"><Select value={nova.tipo} onChange={(v) => setNova({ ...nova, tipo: v })} options={TIPOS_CONTA} /></Field>
          <Field label="Saldo hoje (R$)"><Input type="number" step="0.01" value={nova.valor} onChange={(v) => setNova({ ...nova, valor: v })} /></Field>
        </div>
        <div className="modal-foot"><button className="ghost" onClick={() => setNova(null)}>Cancelar</button><button className="primary" disabled={!nova.nome || F.contas.some((c) => c.nome === nova.nome)} onClick={salvarNova}>Criar</button></div>
      </Modal>}

      {mov && <Modal title={mov.tipo === 'Investimento' ? 'Investir' : mov.tipo === 'Resgate' ? 'Resgatar investimento' : 'Transferir entre contas'} onClose={() => setMov(null)}>
        <div className="form">
          <Field label="O que é"><Select value={mov.tipo} onChange={(v) => setMov({ ...mov, tipo: v })} options={[{ v: 'Investimento', l: 'Investir (aporte)' }, { v: 'Resgate', l: 'Resgatar investimento' }, { v: 'Transferência', l: 'Transferir entre minhas contas' }]} /></Field>
          <Field label="Valor (R$)"><Input type="number" step="0.01" value={mov.valor} onChange={(v) => setMov({ ...mov, valor: v })} autoFocus /></Field>
          <Field label="Sai de"><Select value={mov.de} onChange={(v) => setMov({ ...mov, de: v })} options={F.contas.map((c) => c.nome)} /></Field>
          <Field label="Entra em"><Select value={mov.para} onChange={(v) => setMov({ ...mov, para: v })} options={F.contas.map((c) => c.nome)} /></Field>
          <Field label="Data"><Input type="date" value={mov.data} onChange={(v) => setMov({ ...mov, data: v })} /></Field>
          <Field label="Descrição (opcional)"><Input value={mov.desc} onChange={(v) => setMov({ ...mov, desc: v })} /></Field>
        </div>
        <p className="note">Não é gasto nem receita: o dinheiro só muda de lugar. Aporte entra no total investido.</p>
        <div className="modal-foot"><button className="ghost" onClick={() => setMov(null)}>Cancelar</button><button className="primary" disabled={!(Number(mov.valor) > 0) || mov.de === mov.para} onClick={salvarMov}>Salvar</button></div>
      </Modal>}

      {ver && <Modal title={`Movimentos · ${ver.nome}`} onClose={() => setVer(null)} wide>
        <Table keyField="id" rows={ver.ultimos} empty="Sem movimentos." cols={[
          { h: 'Data', r: (l) => dt(l.data) }, { h: 'Descrição', r: (l) => <><b>{l.descricao}</b><div className="muted">{l.tipo}{l.categoria ? ` · ${l.categoria}` : ''}</div></> },
          { h: 'Valor', r: (l) => <b className={l.efeito > 0 ? 'pos' : ''}>{l.efeito > 0 ? '+ ' : '− '}{brl(Math.abs(l.efeito))}</b>, n: 1 },
        ]} />
        <p className="note">Últimos 8 movimentos. A lista completa fica em Lançamentos (filtre pela conta).</p>
      </Modal>}
    </div>
  )
}
