import React, { useMemo, useState } from 'react'
import { Page, Card, Table, Modal, Field, Input, Select, Badge, Tabs, useStore, LISTAS } from '../components/ui.jsx'
import { fluxoMensal, today } from '../lib/calc.js'
import { inserir, proximoId } from '../lib/db.js'
import { brl, dt, num } from '../lib/format.js'

export default function Financeiro() {
  const { M, db, upd, run } = useStore()
  const [tab, setTab] = useState('Contas a pagar')
  const [compra, setCompra] = useState(null)
  const [conta, setConta] = useState(null)
  const [forF, setForF] = useState(null)
  const fluxo = useMemo(() => fluxoMensal(M), [M])
  const forn = Object.fromEntries(db.fornecedores.map((f) => [f.id, f.nome]))
  const salvarCompra = async () => {
    const id = proximoId(db.compras, 'id', 'C', 3)
    const seq = Math.max(0, ...db.compras.map((c) => c.seq)) + 1
    const c = { ...compra, id, seq, quantidade: Number(compra.quantidade), conteudo: Number(compra.conteudo || 1), valor_unitario: Number(compra.valor_unitario), frete_manual: Number(compra.frete_manual || 0),
      impostos_destacados: 0, impostos_nao_recup: 0, nf: null, origem: 'App', unidade_estoque: compra.tipo === 'Equipamento' ? 'un' : (db.insumos.find((i) => i.codigo === compra.codigo)?.unidade || 'un') }
    delete c.parcelas; delete c.vencimento1; delete c.pago; delete c.vida_util
    const total = Math.round((c.quantidade * c.valor_unitario + c.frete_manual) * 100) / 100
    const n = Math.max(1, Number(compra.parcelas || 1))
    const ok = await run(async () => {
      await inserir('compras', c)
      if (c.tipo === 'Matéria-prima' || c.tipo === 'Embalagem') await inserir('movimentos', { data: c.data, tipo: 'Entrada-Compra', codigo: c.codigo, documento: id, quantidade: c.quantidade * c.conteudo, unidade: c.unidade_estoque, lote: c.lote || null, observacao: `Entrada da compra ${id}`, custo_informado: null })
      if (c.tipo === 'Equipamento') await inserir('ativos', { compra_id: id, vida_util_meses: Number(compra.vida_util || 24), status: 'Em uso' })
      const base = proximoId(db.contas_pagar, 'id', 'P', 3)
      const parc = Math.floor((total / n) * 100) / 100
      await inserir('contas_pagar', Array.from({ length: n }, (_, k) => {
        const d = new Date((compra.vencimento1 || c.data) + 'T12:00:00'); d.setMonth(d.getMonth() + k)
        return { id: 'P' + String(Number(base.slice(1)) + k).padStart(3, '0'), credor: forn[c.fornecedor_id] || 'Fornecedor', descricao: `${c.descricao} (${id}) ${k + 1}/${n}`, categoria: c.tipo, referencia: id, parcela: `${k + 1}/${n}`,
          competencia: c.data, vencimento: d.toISOString().slice(0, 10), valor: k === n - 1 ? Math.round((total - parc * (n - 1)) * 100) / 100 : parc, data_pagamento: compra.pago && k === 0 ? c.data : null, forma_pagamento: c.forma_pagamento, observacoes: '' }
      }))
    }, `Compra ${id} lançada: ${c.tipo === 'Equipamento' ? 'ativo criado' : 'entrada no estoque'} e contas a pagar geradas.`)
    if (ok) setCompra(null)
  }
  const salvarConta = async () => {
    const ok = conta.id ? await upd('contas_pagar', conta.id, conta) : await run(() => inserir('contas_pagar', { ...conta, id: proximoId(db.contas_pagar, 'id', 'P', 3), valor: Number(conta.valor) }), 'Conta lançada.')
    if (ok) setConta(null)
  }
  const receber = M.vendas.filter((v) => v.saldo_receber > 0)
  return (
    <Page title="Compras e financeiro" sub="Compras (NF), investimentos, contas a pagar e receber, fluxo de caixa e DRE — caixa e competência separados."
      actions={<><button className="secondary" onClick={() => setConta({ credor: '', descricao: '', categoria: 'Despesa operacional', referencia: '', parcela: '1/1', competencia: today(), vencimento: today(), valor: '', data_pagamento: null, forma_pagamento: 'Pix', observacoes: '' })}>+ Despesa</button>
        <button className="secondary" onClick={() => { setTab('Fornecedores'); setForF({ nome: '', cnpj: '', contato: '' }) }}>+ Fornecedor</button>
        <button className="primary" onClick={() => setCompra({ data: today(), fornecedor_id: 'F001', codigo: '', descricao: '', categoria: 'Essência', tipo: 'Matéria-prima', quantidade: 1, unidade: 'un', conteudo: 100, valor_unitario: '', frete_manual: 0, forma_pagamento: 'Pix', parcelas: 1, lote: '', observacoes: '', pago: true, vida_util: 24 })}>+ Compra</button></>}>
      <Tabs tabs={['Contas a pagar', 'Contas a receber', 'Fluxo de caixa', 'DRE', 'Compras', 'Fornecedores', 'Investimentos']} value={tab} onChange={setTab} />
      {tab === 'Contas a pagar' && <Card right={<b>Em aberto: {brl(M.contas.reduce((a, c) => a + c.saldo, 0))}</b>}>
        <Table keyField="id" rows={M.contas} onRow={(c) => setConta({ ...db.contas_pagar.find((x) => x.id === c.id) })} cols={[
          { h: 'Credor', r: (c) => <><b>{c.credor}</b><div className="muted">{c.descricao}</div></> }, { h: 'Categoria', k: 'categoria' }, { h: 'Vencimento', r: (c) => dt(c.vencimento) },
          { h: 'Valor', r: (c) => brl(c.valor), n: 1 }, { h: 'Pagamento', r: (c) => dt(c.data_pagamento) }, { h: 'Status', r: (c) => <Badge>{c.status}</Badge> },
          { h: '', r: (c) => !c.data_pagamento && <button className="secondary small" onClick={(e) => { e.stopPropagation(); upd('contas_pagar', c.id, { data_pagamento: today() }, 'Marcada como paga.') }}>Pagar hoje</button> },
        ]} /></Card>}
      {tab === 'Contas a receber' && <Card right={<b>Total: {brl(receber.reduce((a, v) => a + v.saldo_receber, 0))}</b>}>
        <Table keyField="id" rows={receber} cols={[
          { h: 'Pedido', k: 'pedido' }, { h: 'Cliente', r: (v) => M.clientes.find((c) => c.id === v.cliente_id)?.nome }, { h: 'Venda', r: (v) => dt(v.data) }, { h: 'Previsto', r: (v) => dt(v.prevista) },
          { h: 'Valor', r: (v) => brl(v.saldo_receber), n: 1 }, { h: 'Parcelas', k: 'parcelas', n: 1 },
          { h: 'Alerta', r: (v) => <Badge tone={v.prevista < today() ? 'bad' : 'ok'}>{v.prevista < today() ? 'Atrasado' : 'No prazo'}</Badge> },
          { h: '', r: (v) => <button className="secondary small" onClick={() => upd('vendas', v.id, { status_pagamento: 'Recebido', data_recebimento: today() }, 'Recebimento registrado.')}>Recebido</button> },
        ]} empty="Nada a receber." /></Card>}
      {tab === 'Fluxo de caixa' && <Card title="Regime de caixa (parcelas mês a mês)"><Table rows={fluxo} cols={[
        { h: 'Mês', k: 'label' }, { h: 'Saldo inicial', r: (m) => brl(m.saldo_ini), n: 1 }, { h: 'Recebimentos', r: (m) => brl(m.receb), n: 1 }, { h: 'Compras', r: (m) => brl(m.compras), n: 1 },
        { h: 'Investimentos', r: (m) => brl(m.invest), n: 1 }, { h: 'Despesas', r: (m) => brl(m.desp + m.fin + m.frete), n: 1 }, { h: 'Saldo do mês', r: (m) => brl(m.mes), n: 1 }, { h: 'Saldo final', r: (m) => <b style={{ color: m.saldo_fim < 0 ? '#a12b2b' : '' }}>{brl(m.saldo_fim)}</b>, n: 1 },
      ]} /><p className="note">Saldo negativo = compras pagas com recursos pessoais sem aporte registrado. Títulos sem data não aparecem até receberem vencimento.</p></Card>}
      {tab === 'DRE' && <Card title="DRE — regime de competência"><Table rows={fluxo.filter((m) => m.fl || m.dep || m.desp_comp || m.consumo_proprio)} cols={[
        { h: 'Mês', k: 'label' }, { h: 'Receita bruta', r: (m) => brl(m.rb), n: 1 }, { h: 'Descontos', r: (m) => brl(m.descontos), n: 1 }, { h: 'Fat. líquido', r: (m) => brl(m.fl), n: 1 },
        { h: 'CPV', r: (m) => brl(m.cpv), n: 1 }, { h: 'Lucro bruto', r: (m) => brl(m.lb), n: 1 }, { h: 'Taxas/com.', r: (m) => brl(m.taxas + m.comissoes), n: 1 },
        { h: 'Desp. + deprec. + uso próprio', r: (m) => brl(m.desp_comp + m.dep + m.consumo_proprio), n: 1 }, { h: 'Lucro líquido', r: (m) => <b>{brl(m.ll)}</b>, n: 1 },
      ]} /></Card>}
      {tab === 'Compras' && <Card><Table keyField="id" rows={[...M.compras].reverse()} cols={[
        { h: 'ID', k: 'id' }, { h: 'Data', r: (c) => dt(c.data) }, { h: 'NF', r: (c) => c.nf || 'S/NF' }, { h: 'Fornecedor', r: (c) => forn[c.fornecedor_id] }, { h: 'Descrição', k: 'descricao' },
        { h: 'Tipo', r: (c) => <Badge tone={c.tipo === 'Equipamento' ? 'gold' : 'muted'}>{c.tipo}</Badge> }, { h: 'Valor', r: (c) => brl(c.valor_total), n: 1 }, { h: 'Frete', r: (c) => brl(c.frete), n: 1 },
        { h: 'Custo total', r: (c) => brl(c.custo_total), n: 1 }, { h: 'Custo unit. real', r: (c) => `${brl(c.custo_unit)}/${c.unidade_estoque}`, n: 1 },
      ]} foot={['Total', '', '', '', '', '', brl(M.compras.reduce((a, c) => a + c.valor_total, 0)), brl(M.compras.reduce((a, c) => a + c.frete, 0)), brl(M.compras.reduce((a, c) => a + c.custo_total, 0)), '']} /></Card>}
      {tab === 'Fornecedores' && <Card right={<button className="secondary small" onClick={() => setForF({ nome: '', cnpj: '', contato: '' })}>+ Novo fornecedor</button>}>
        <Table keyField="id" rows={db.fornecedores} onRow={(f) => setForF({ ...f })} cols={[
          { h: 'ID', k: 'id' }, { h: 'Fornecedor', r: (f) => <b>{f.nome}</b> }, { h: 'CNPJ', k: 'cnpj' }, { h: 'Contato', k: 'contato' },
          { h: 'Compras', r: (f) => M.compras.filter((c) => c.fornecedor_id === f.id).length, n: 1 }, { h: 'Total comprado', r: (f) => brl(M.compras.filter((c) => c.fornecedor_id === f.id).reduce((a, c) => a + c.custo_total, 0)), n: 1 },
        ]} /></Card>}
      {forF && <Modal title={forF.id ? `Fornecedor ${forF.id}` : 'Novo fornecedor'} onClose={() => setForF(null)}>
        <div className="form">
          <Field label="Nome" span={2}><Input value={forF.nome} onChange={(v) => setForF({ ...forF, nome: v })} /></Field>
          <Field label="CNPJ"><Input value={forF.cnpj} onChange={(v) => setForF({ ...forF, cnpj: v })} /></Field>
          <Field label="Contato (telefone, site, endereço)" span={4}><Input value={forF.contato} onChange={(v) => setForF({ ...forF, contato: v })} /></Field>
        </div>
        <div className="modal-foot"><button className="primary" disabled={!forF.nome} onClick={async () => {
          const ok = forF.id ? await upd('fornecedores', forF.id, { nome: forF.nome, cnpj: forF.cnpj || null, contato: forF.contato || null })
            : await run(() => inserir('fornecedores', { id: proximoId(db.fornecedores, 'id', 'F', 3), nome: forF.nome, cnpj: forF.cnpj || null, contato: forF.contato || null }), 'Fornecedor cadastrado.')
          if (ok) setForF(null)
        }}>Salvar</button></div>
      </Modal>}
      {tab === 'Investimentos' && <Card><Table keyField="compra_id" rows={M.ativos} cols={[
        { h: 'Ativo', r: (a) => <><b>{a.descricao}</b><div className="muted">{a.compra_id}</div></> }, { h: 'Qtd', k: 'quantidade', n: 1 }, { h: 'Aquisição', r: (a) => dt(a.data) },
        { h: 'Valor', r: (a) => brl(a.valor), n: 1 }, { h: 'Vida útil', r: (a) => a.vida_util_meses + ' m', n: 1 }, { h: 'Deprec./mês', r: (a) => brl(a.mensal), n: 1 },
        { h: 'Acumulada', r: (a) => brl(a.acum), n: 1 }, { h: 'Valor contábil', r: (a) => brl(a.contabil), n: 1 }, { h: 'Status', r: (a) => <Badge>{a.status}</Badge> },
      ]} /><p className="note">Equipamentos não entram no custo de matéria-prima. A depreciação vai para a DRE como despesa; o rateio no preço é opcional (Configurações).</p></Card>}
      {compra && <Modal title="Nova compra" onClose={() => setCompra(null)} wide>
        <div className="form">
          <Field label="Data"><Input type="date" value={compra.data} onChange={(v) => setCompra({ ...compra, data: v })} /></Field>
          <Field label="Fornecedor"><Select value={compra.fornecedor_id} onChange={(v) => setCompra({ ...compra, fornecedor_id: v })} options={db.fornecedores.map((f) => ({ v: f.id, l: f.nome }))} /></Field>
          <Field label="Tipo"><Select value={compra.tipo} onChange={(v) => setCompra({ ...compra, tipo: v })} options={LISTAS.tipoCompra.filter((t) => t !== 'Despesa operacional')} /></Field>
          {compra.tipo !== 'Equipamento'
            ? <Field label="Insumo"><Select value={compra.codigo} placeholder="Selecione…" onChange={(v) => { const i = db.insumos.find((x) => x.codigo === v); setCompra({ ...compra, codigo: v, descricao: i?.descricao, categoria: i?.categoria, conteudo: i?.unidade === 'un' ? 1 : compra.conteudo }) }} options={db.insumos.map((i) => ({ v: i.codigo, l: i.descricao }))} /></Field>
            : <Field label="Código do ativo"><Input value={compra.codigo} onChange={(v) => setCompra({ ...compra, codigo: v.toUpperCase(), categoria: 'Equipamento' })} placeholder="EQ-..." /></Field>}
          <Field label="Descrição" span={2}><Input value={compra.descricao} onChange={(v) => setCompra({ ...compra, descricao: v })} /></Field>
          <Field label="Quantidade comprada"><Input type="number" value={compra.quantidade} onChange={(v) => setCompra({ ...compra, quantidade: v })} /></Field>
          <Field label="Conteúdo por unidade" hint={`em ${db.insumos.find((i) => i.codigo === compra.codigo)?.unidade || 'un'} (ex.: 100 g, 1000 mL)`}><Input type="number" value={compra.conteudo} onChange={(v) => setCompra({ ...compra, conteudo: v })} /></Field>
          <Field label="Valor unitário (R$)"><Input type="number" step="0.01" value={compra.valor_unitario} onChange={(v) => setCompra({ ...compra, valor_unitario: v })} /></Field>
          <Field label="Frete (R$)"><Input type="number" step="0.01" value={compra.frete_manual} onChange={(v) => setCompra({ ...compra, frete_manual: v })} /></Field>
          <Field label="Forma de pagamento"><Select value={compra.forma_pagamento} onChange={(v) => setCompra({ ...compra, forma_pagamento: v })} options={db.formas_pagamento.map((f) => f.nome)} /></Field>
          <Field label="Parcelas"><Input type="number" min={1} value={compra.parcelas} onChange={(v) => setCompra({ ...compra, parcelas: v })} /></Field>
          <Field label="1º vencimento"><Input type="date" value={compra.vencimento1 || compra.data} onChange={(v) => setCompra({ ...compra, vencimento1: v })} /></Field>
          <Field label="Lote vinculado"><Input value={compra.lote} onChange={(v) => setCompra({ ...compra, lote: v.toUpperCase() })} /></Field>
          {compra.tipo === 'Equipamento' && <Field label="Vida útil (meses)"><Input type="number" value={compra.vida_util} onChange={(v) => setCompra({ ...compra, vida_util: v })} /></Field>}
          <Field label="1ª parcela já paga?"><Select value={compra.pago ? 'SIM' : 'NÃO'} onChange={(v) => setCompra({ ...compra, pago: v === 'SIM' })} options={['SIM', 'NÃO']} /></Field>
        </div>
        <p className="note">Total: {brl(Number(compra.quantidade || 0) * Number(compra.valor_unitario || 0) + Number(compra.frete_manual || 0))} · custo por {db.insumos.find((i) => i.codigo === compra.codigo)?.unidade || 'un'}: {brl((Number(compra.quantidade || 0) * Number(compra.valor_unitario || 0) + Number(compra.frete_manual || 0)) / Math.max(1e-9, Number(compra.quantidade || 0) * Number(compra.conteudo || 1)))}. Compras com NF de vários itens: lance item a item e informe o frete rateado de cada um (ou use a planilha, aba 03B).</p>
        <div className="modal-foot"><button className="primary" disabled={!compra.codigo || !compra.valor_unitario} onClick={salvarCompra}>Lançar compra</button></div>
      </Modal>}
      {conta && <Modal title={conta.id ? `Conta ${conta.id}` : 'Nova despesa / conta a pagar'} onClose={() => setConta(null)}>
        <div className="form">
          <Field label="Credor" span={2}><Input value={conta.credor} onChange={(v) => setConta({ ...conta, credor: v })} /></Field>
          <Field label="Categoria" span={2}><Select value={conta.categoria} onChange={(v) => setConta({ ...conta, categoria: v })} options={LISTAS.catPagar} /></Field>
          <Field label="Descrição" span={4}><Input value={conta.descricao} onChange={(v) => setConta({ ...conta, descricao: v })} /></Field>
          <Field label="Competência"><Input type="date" value={conta.competencia} onChange={(v) => setConta({ ...conta, competencia: v })} /></Field>
          <Field label="Vencimento"><Input type="date" value={conta.vencimento} onChange={(v) => setConta({ ...conta, vencimento: v || null })} /></Field>
          <Field label="Valor (R$)"><Input type="number" step="0.01" value={conta.valor} onChange={(v) => setConta({ ...conta, valor: v })} /></Field>
          <Field label="Data de pagamento"><Input type="date" value={conta.data_pagamento} onChange={(v) => setConta({ ...conta, data_pagamento: v || null })} /></Field>
          <Field label="Observações" span={4}><Input value={conta.observacoes} onChange={(v) => setConta({ ...conta, observacoes: v })} /></Field>
        </div>
        <div className="modal-foot"><button className="primary" disabled={!conta.valor} onClick={salvarConta}>Salvar</button></div>
      </Modal>}
    </Page>
  )
}
