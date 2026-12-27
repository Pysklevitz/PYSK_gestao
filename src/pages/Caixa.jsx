import React, { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Page, Card, Table, Modal, Field, Input, Select, useStore, confirmar } from '../components/ui.jsx'
import { Ic } from '../components/icons.jsx'
import { caixa, CAIXA_TIPOS, today } from '../lib/calc.js'
import { proximoId, inserir, atualizar, excluir } from '../lib/db.js'
import { EU, CONTAS, gerarParcelas } from '../lib/financas.js'
import { novoIdLanc } from './fin/comum.jsx'
import { brl, dt, pct } from '../lib/format.js'

const TIPOS_FORM = ['Retirada (salário)', 'Aporte do sócio', 'Saída avulsa', 'Entrada avulsa', 'Ajuste (+)', 'Ajuste (−)', 'Saldo inicial']
const AJUDA = {
  'Retirada (salário)': 'Dinheiro que sai da empresa para você. Não entra como despesa no lucro: é a sua parte do lucro.',
  'Aporte do sócio': 'Dinheiro seu que você coloca na empresa (por exemplo, para pagar uma compra).',
  'Saída avulsa': 'Use só para o que não é compra nem despesa cadastrada. Compras e despesas lance em Compras e financeiro: elas já descontam daqui quando pagas.',
  'Entrada avulsa': 'Dinheiro que entrou fora das vendas registradas.',
  'Ajuste (+)': 'Correção quando, ao conferir, tem mais dinheiro do que o app mostra.',
  'Ajuste (−)': 'Correção quando, ao conferir, tem menos dinheiro do que o app mostra.',
  'Saldo inicial': 'Recomeça a contagem: o app passa a contar a partir desta data e deste valor (o que veio antes é ignorado).',
}

export default function Caixa() {
  const { M, db, add, del, F, acesso, run } = useStore()
  const podeFin = !!(acesso?.fin && F)
  const contasFin = podeFin ? [...new Set([...F.contas.filter((c) => c.ativo !== false).map((c) => c.nome), ...CONTAS.filter((c) => !/cart[aã]o/i.test(c) && c !== 'Conta PJ')])] : []
  const contaPadrao = contasFin.includes('Itaú – conta') ? 'Itaú – conta' : contasFin[0]
  // lançamento das Finanças criado junto com uma retirada do caixa (para apagar os dois juntos)
  const ligadoFin = (cxId) => (podeFin ? F.L.find((l) => l.origem === 'manual' && String(l.obs || '').includes(`[${cxId}]`)) : null)
  const C = useMemo(() => caixa(M), [M])
  const [lanc, setLanc] = useState(null)
  const [ini, setIni] = useState({ valor: '', data: today() })
  const novo = (tipo) => setLanc({ tipo, valor: '', data: today(), descricao: '', fin: podeFin, conta: contaPadrao })
  const salvar = async (m) => {
    const cx = { id: proximoId(db.caixa_movimentos || [], 'id', 'CX-'), data: m.data, tipo: m.tipo, valor: Math.abs(Number(m.valor)), descricao: m.descricao || null }
    // Retirada de salário: entra também como receita na sua conta das Finanças (um lançamento só, sem digitar duas vezes)
    if (m.tipo === 'Retirada (salário)' && m.fin && podeFin && m.conta) {
      const base = { data: m.data, conta: m.conta, tipo: 'Receita', categoria: 'Salário', subcategoria: 'PJ', descricao: m.descricao ? `Salário PYSK · ${m.descricao}` : 'Salário PYSK (retirada do caixa)',
        valor: cx.valor, pessoa: EU, origem: 'manual', revisar: false, obs: `Retirada do Caixa da PYSK [${cx.id}]` }
      const [l] = gerarParcelas(base, 1, null)
      const r = { ...l, id: novoIdLanc(db.fin_lancamentos || [])[0] }
      if (!F.tem2) { delete r.vencimento; delete r.competencia_manual; delete r.justificativa; delete r.grupo }
      const ok = await run(async () => { await inserir('caixa_movimentos', cx); await inserir('fin_lancamentos', r) }, `Salário registrado no caixa e lançado em ${m.conta}.`)
      if (ok) setLanc(null)
      return ok
    }
    const ok = await add('caixa_movimentos', cx, 'Lançamento registrado no caixa.')
    if (ok) setLanc(null)
    return ok
  }
  const apagar = async (l) => {
    const f = l.tipo === 'Retirada (salário)' ? ligadoFin(l.id) : null
    if (!(await confirmar(`Apagar o lançamento "${l.tipo}" de ${brl(Math.abs(l.valor))}?${f ? `\n\nO salário lançado em ${f.conta} (Finanças) também ${F.tem2 ? 'vai para a lixeira' : 'será apagado'}.` : ''}`, { perigo: true, ok: 'Apagar' }))) return
    if (!f) return del('caixa_movimentos', l.id, 'Lançamento apagado.')
    run(async () => { await excluir('caixa_movimentos', l.id); if (F.tem2) await atualizar('fin_lancamentos', f.id, { excluido_em: new Date().toISOString() }); else await excluir('fin_lancamentos', f.id) }, `Lançamento apagado no caixa e em ${f.conta}.`)
  }

  if (!C.iniciado) return (
    <Page title="Caixa da empresa" sub="Quanto dinheiro a PYSK tem, o que entra, o que sai e quanto você pode tirar de salário.">
      <Card title="Vamos começar">
        <p style={{ marginTop: 0 }}>Conte quanto dinheiro <b>da empresa</b> você tem hoje (conta, Pix, dinheiro vivo separado para a PYSK). A partir daí o app soma as vendas recebidas e desconta as compras e despesas pagas, sozinho.</p>
        <div className="form" style={{ maxWidth: 520 }}>
          <Field label="Valor em caixa hoje (R$)"><Input type="number" step="0.01" value={ini.valor} onChange={(v) => setIni({ ...ini, valor: v })} /></Field>
          <Field label="Data"><Input type="date" value={ini.data} onChange={(v) => setIni({ ...ini, data: v })} /></Field>
        </div>
        <div className="actions mt"><button className="primary" disabled={ini.valor === '' || !ini.data} onClick={() => salvar({ tipo: 'Saldo inicial', valor: ini.valor, data: ini.data, descricao: 'Início do controle de caixa' })}>Começar controle do caixa</button></div>
        <p className="note">Vendas e compras de antes dessa data não entram na conta: o valor que você informar já considera tudo o que aconteceu até hoje.</p>
      </Card>
    </Page>
  )

  const pctRet = C.lucroMes > 0 ? C.retiradoMes / C.lucroMes : 0
  return (
    <Page title="Caixa da empresa" sub={`Contando desde ${dt(C.inicio)} · vendas recebidas entram e contas pagas saem sozinhas.`}
      actions={<button className="secondary" onClick={() => novo('Saída avulsa')}>+ Outro lançamento</button>}>
      <div className="caixa-hero">
        <div className="cx-saldo"><span>Saldo em caixa</span><strong className={C.saldo < 0 ? 'neg' : ''}>{brl(C.saldo)}</strong><small>hoje</small></div>
        <div className="cx-disp"><span>Disponível para o seu salário</span><strong>{brl(C.disponivel)}</strong>
          <small>saldo − contas dos próximos 30 dias ({brl(C.comprometido)}) − reserva ({brl(C.reserva)})</small></div>
        <div className="cx-acoes">
          <button className="cx-btn ouro" onClick={() => novo('Retirada (salário)')}>{Ic.sair({ size: 18 })} Retirar salário</button>
          <button className="cx-btn" onClick={() => novo('Aporte do sócio')}>{Ic.mais_({ size: 18 })} Colocar dinheiro</button>
        </div>
      </div>

      <div className="kpis mt">
        <div className="kpi"><span className="kpi-l">Entrou no mês</span><strong className="kpi-v">{brl(C.entradasMes)}</strong><span className="kpi-s">vendas recebidas e aportes</span></div>
        <div className="kpi"><span className="kpi-l">Saiu no mês</span><strong className="kpi-v">{brl(C.saidasMes)}</strong><span className="kpi-s">compras, despesas e fretes</span></div>
        <div className="kpi"><span className="kpi-l">Seu salário no mês</span><strong className="kpi-v">{brl(C.retiradoMes)}</strong><span className="kpi-s">{C.lucroMes > 0 ? `${pct(pctRet, 0)} do lucro das vendas do mês (${brl(C.lucroMes)})` : 'sem lucro de vendas no mês ainda'}</span></div>
        <div className="kpi"><span className="kpi-l">A receber</span><strong className="kpi-v">{brl(C.aReceber)}</strong><span className="kpi-s">entra no caixa quando você marcar como recebido</span></div>
      </div>

      {C.aPagar.length > 0 && <Card title="Vai sair nos próximos 30 dias" right={<Link to="/financeiro" className="btn-link">ver contas</Link>}>
        <Table keyField="id" rows={[...C.aPagar].sort((a, b) => String(a.vencimento).localeCompare(String(b.vencimento)))} cols={[
          { h: 'Vencimento', r: (c) => dt(c.vencimento) }, { h: 'Conta', r: (c) => <><b>{c.credor}</b><div className="muted">{c.descricao}{c.parcela && c.parcela !== '1/1' ? ` · ${c.parcela}` : ''}</div></> },
          { h: 'Valor', r: (c) => brl(c.valor), n: 1 },
        ]} />
      </Card>}

      <Card title="Extrato do caixa">
        <Table keyField="id" rows={C.linhas} empty="Nenhum movimento ainda." cols={[
          { h: 'Data', r: (l) => dt(l.data) },
          { h: 'Movimento', r: (l) => <><b>{l.tipo}</b>{l.desc && <div className="muted">{l.desc}</div>}</> },
          { h: 'Valor', r: (l) => <b className={l.valor < 0 ? 'neg' : 'pos'}>{l.valor < 0 ? '− ' : '+ '}{brl(Math.abs(l.valor))}</b>, n: 1 },
          { h: 'Saldo', r: (l) => brl(l.saldo), n: 1 },
          { h: '', r: (l) => l.manual && <button className="ghost small" title="Apagar lançamento" onClick={() => apagar(l)}>Apagar</button> },
        ]} />
        <p className="note">Entram sozinhos: vendas marcadas como <b>Recebido</b> (valor já sem a taxa da maquininha; parceladas, uma parcela por mês), contas marcadas como <b>pagas</b> em Compras e financeiro e o frete pago por você nas vendas. A reserva mínima muda em Configurações (caixa_reserva).</p>
      </Card>

      {lanc && <Modal title="Lançamento no caixa" onClose={() => setLanc(null)}>
        <div className="form">
          <Field label="Tipo" span={2}><Select value={lanc.tipo} onChange={(v) => setLanc({ ...lanc, tipo: v })} options={TIPOS_FORM} /></Field>
          <Field label="Valor (R$)"><Input type="number" step="0.01" min="0" value={lanc.valor} onChange={(v) => setLanc({ ...lanc, valor: v })} /></Field>
          <Field label="Data"><Input type="date" value={lanc.data} onChange={(v) => setLanc({ ...lanc, data: v })} /></Field>
          <Field label="Descrição (opcional)" span={2}><Input value={lanc.descricao} onChange={(v) => setLanc({ ...lanc, descricao: v })} /></Field>
        </div>
        <p className="note">{AJUDA[lanc.tipo]}</p>
        {lanc.tipo === 'Retirada (salário)' && podeFin && <div className="cx-fin">
          <label className="chk"><input type="checkbox" checked={!!lanc.fin} onChange={(e) => setLanc({ ...lanc, fin: e.target.checked })} /> Lançar também como entrada nas Finanças pessoais</label>
          {lanc.fin && <Field label="Cai na conta"><Select value={lanc.conta} onChange={(v) => setLanc({ ...lanc, conta: v })} options={contasFin} /></Field>}
          {lanc.fin && <p className="note" style={{ margin: 0 }}>Entra como Salário · PJ, na mesma data. Se depois você importar o extrato do banco, o Pix da PYSK substitui este lançamento, sem duplicar.</p>}
        </div>}
        {lanc.tipo === 'Retirada (salário)' && Number(lanc.valor) > C.disponivel && <div className="alert warn">Esse valor passa do disponível ({brl(C.disponivel)}). Pode faltar dinheiro para as contas dos próximos 30 dias ou para a reserva.</div>}
        <div className="modal-foot"><button className="ghost" onClick={() => setLanc(null)}>Cancelar</button>
          <button className="primary" disabled={!(Number(lanc.valor) > 0) || !lanc.data} onClick={() => salvar(lanc)}>{CAIXA_TIPOS[lanc.tipo] < 0 ? 'Registrar saída' : 'Registrar entrada'}</button></div>
      </Modal>}
    </Page>
  )
}
