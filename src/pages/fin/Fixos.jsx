// Assinaturas e contas fixas: repetem todo mês até você cancelar; mudança de preço vale do mês da mudança pra frente
import React, { useMemo, useState } from 'react'
import { useStore, Modal, Field, Input, Select, Badge } from '../../components/ui.jsx'
import { inserir, atualizar, proximoId } from '../../lib/db.js'
import { brl, dt } from '../../lib/format.js'
import { EU, CATEGORIAS, CONTAS, nomeMes, nomeMesLongo, recorrentesMeses, sugestoesAssinaturas, valorRecorrente, hojeISO, somaMes, ehCartao } from '../../lib/financas.js'
import { reais, novoIdLanc } from './comum.jsx'

const ROT = { cobrado: 'cobrado', previsto: 'previsto', cancelado: 'cancelado', nao_cobrado: 'não veio', antes: '' }

export default function Fixos() {
  const { F, db, run, acesso } = useStore()
  const hoje = hojeISO()
  const R = useMemo(() => recorrentesMeses(F, hoje, 5, 7), [F, hoje])
  const sug = useMemo(() => sugestoesAssinaturas(F, hoje), [F, hoje])
  const [filtro, setFiltro] = useState('ativas')
  const [edit, setEdit] = useState(null)
  const [preco, setPreco] = useState(null)
  const [cancel, setCancel] = useState(null)
  const ativas = R.filter((r) => r.ativoAgora)
  const lista = filtro === 'ativas' ? ativas : filtro === 'canceladas' ? R.filter((r) => !r.ativoAgora) : R
  const tot = (tipo) => ativas.filter((r) => (r.tipo || 'Conta fixa') === tipo && (r.pessoa || EU) === EU).reduce((a, r) => a + r.valorAtual, 0)
  const avisos = R.filter((r) => r.mudou)
  const pode = acesso.fin && F.tem2
  const salvar = async (r) => {
    const reg = { descricao: r.descricao, tipo: r.tipo, palavra: (r.palavra || '').trim() || null, valor: Number(r.valor), dia: Number(r.dia) || null, conta: r.conta, categoria: r.categoria, subcategoria: r.subcategoria || null, pessoa: r.pessoa || EU, inicio: r.inicio || null, ativo: true }
    if (await run(() => (r.id ? atualizar('fin_recorrentes', r.id, reg) : inserir('fin_recorrentes', { ...reg, id: proximoId(F.recorrentes, 'id', 'RC-', 3), historico: [] })), r.id ? 'Salvo.' : `${r.tipo} cadastrada. Ela vai aparecer nos próximos meses até você cancelar.`)) setEdit(null)
  }
  const mudarPreco = async () => {
    const r = preco.r
    const hist = [...(r.historico || []).filter((h) => h.desde !== preco.desde), { desde: preco.desde, valor: Number(preco.valor) }].sort((a, b) => a.desde.localeCompare(b.desde))
    if (await run(() => atualizar('fin_recorrentes', r.id, { historico: hist }), `Novo valor ${brl(Number(preco.valor))} a partir de ${nomeMesLongo(preco.desde)}. Os meses anteriores continuam com o valor antigo.`)) setPreco(null)
  }
  const fixarPreco = (r) => { const hist = [...(r.historico || []).filter((h) => h.desde !== r.mudou.comp), { desde: r.mudou.comp, valor: r.mudou.para }].sort((a, b) => a.desde.localeCompare(b.desde)); return run(() => atualizar('fin_recorrentes', r.id, { historico: hist }), `${r.descricao}: ${brl(r.mudou.para)} registrado como valor a partir de ${nomeMesLongo(r.mudou.comp)}.`) }
  const ignorar = (r) => run(() => atualizar('fin_recorrentes', r.id, { ignorar_aviso: [r.ignorar_aviso, r.mudou.comp].filter(Boolean).join(',') }), 'Ok: os próximos meses voltam ao valor anterior.')
  const cancelar = async () => { if (await run(() => atualizar('fin_recorrentes', cancel.r.id, { cancelado_em: cancel.desde }), `Cancelada a partir de ${nomeMesLongo(cancel.desde)}. O histórico fica guardado.`)) setCancel(null) }
  const reativar = (r) => run(() => atualizar('fin_recorrentes', r.id, { cancelado_em: null }), 'Reativada.')
  const [pago, setPago] = useState(null)
  const confirmar = async (r, m, valor) => {
    const data = `${m.comp}-${String(Math.min(Number(r.dia) || 1, 28)).padStart(2, '0')}`
    const l = { id: novoIdLanc(db.fin_lancamentos)[0], data, competencia: m.comp, conta: r.conta || 'Itaú – conta', tipo: 'Despesa', categoria: r.categoria || 'Outros', subcategoria: r.subcategoria || null, descricao: r.descricao, valor: Number(valor), pessoa: r.pessoa || EU, origem: 'manual', revisar: false, recorrente_id: r.id }
    if (!F.tem3) delete l.recorrente_id
    await run(() => inserir('fin_lancamentos', l), `${r.descricao} de ${nomeMes(m.comp)} lançada como paga (${brl(Number(valor))}). Os próximos meses passam a prever esse valor.`)
    setPago(null)
  }
  const novaDeSug = (s) => setEdit({ tipo: 'Assinatura', descricao: s.nome, palavra: s.palavra, valor: s.valor, conta: s.conta, pessoa: s.pessoa, categoria: s.categoria || 'Lazer', subcategoria: s.subcategoria || '', dia: '', inicio: s.desde })
  return (
    <div className="fc-pagina">
      <div className="fc-cab">
        <div><div className="fc-eyebrow">Repetem todo mês até você cancelar</div><h1>Assinaturas e contas fixas</h1></div>
        {pode && <div className="fc-acoes"><button className="secondary" onClick={() => setEdit({ tipo: 'Conta fixa', descricao: '', palavra: '', valor: '', dia: 10, conta: 'Itaú – conta', categoria: 'Moradia', subcategoria: '', pessoa: EU, inicio: hoje.slice(0, 7) })}>+ Conta fixa</button><button className="primary" onClick={() => setEdit({ tipo: 'Assinatura', descricao: '', palavra: '', valor: '', dia: '', conta: F.cartoes[0]?.conta || 'Itaú – cartão', categoria: 'Lazer', subcategoria: 'Streaming', pessoa: EU, inicio: hoje.slice(0, 7) })}>+ Assinatura</button></div>}
      </div>
      {!F.tem3 && acesso.fin && <div className="fc-aviso">Para salvar histórico de preço, cancelamento e as contas, rode no Supabase o arquivo <b>migracao_2026-12-24_fixos_contas.sql</b>.</div>}
      <div className="fc-kpis4">
        <div className="fc-kpi"><span className="l">Assinaturas por mês</span><strong>{reais(tot('Assinatura'))}</strong><small>{ativas.filter((r) => r.tipo === 'Assinatura').length} ativas · só as suas</small></div>
        <div className="fc-kpi"><span className="l">Contas fixas por mês</span><strong>{reais(tot('Conta fixa'))}</strong><small>{ativas.filter((r) => (r.tipo || 'Conta fixa') === 'Conta fixa').length} ativas</small></div>
        <div className="fc-kpi"><span className="l">Total fixo por ano</span><strong>{reais((tot('Assinatura') + tot('Conta fixa')) * 12)}</strong><small>no valor de hoje</small></div>
        <div className="fc-kpi"><span className="l">Canceladas</span><strong>{R.filter((r) => !r.ativoAgora).length}</strong><small>histórico guardado</small></div>
      </div>

      {avisos.length > 0 && <section className="fc-card">
        <div className="fc-card-h"><h2>Valores que mudaram</h2><span className="muted">os próximos meses já usam o valor novo</span></div>
        {avisos.map((r) => (
          <div key={r.id} className="fc-aviso-linha">
            <span><b>{r.descricao}</b> veio <b>{brl(r.mudou.para)}</b> {r.cartao ? 'na fatura' : 'em'} {nomeMesLongo(r.mudou.comp)} (antes {brl(r.mudou.de)}). A previsão dos próximos meses passou para {brl(r.mudou.para)}.</span>
            {pode && <span className="fc-acoes"><button className="primary small" onClick={() => fixarPreco(r)}>Ok, é o valor novo</button><button className="ghost small" onClick={() => ignorar(r)}>Foi só desta vez</button></span>}
          </div>
        ))}
      </section>}

      {sug.length > 0 && pode && <section className="fc-card">
        <div className="fc-card-h"><h2>Encontrei nas suas faturas</h2><span className="muted">assinaturas que ainda não estão cadastradas</span></div>
        <div className="fc-sugs">{sug.map((s) => (
          <button key={s.nome + s.conta} className="fc-sug" onClick={() => novaDeSug(s)}>
            <b>{s.nome}</b><span>{brl(s.valor)} · {s.conta.replace(' – ', ' ')}{s.pessoa !== EU ? ` · ${s.pessoa}` : ''}</span><small>em {s.nMeses} dos últimos meses · cadastrar</small>
          </button>
        ))}</div>
      </section>}

      <section className="fc-card">
        <div className="fc-card-h"><h2>Seus fixos</h2><div className="fc-chips">{[['ativas', 'Ativas'], ['canceladas', 'Canceladas'], ['todas', 'Todas']].map(([k, l]) => <button key={k} className={filtro === k ? 'on' : ''} onClick={() => setFiltro(k)}>{l}</button>)}</div></div>
        {lista.length === 0 && <p className="muted">Nada aqui ainda. Cadastre suas assinaturas (Netflix, HBO, Disney+, Meli+…) e contas fixas (aluguel, internet, celular, academia).</p>}
        <div className="fc-fixos">{lista.map((r) => (
          <div key={r.id} className={'fc-fixo' + (r.ativoAgora ? '' : ' off')}>
            <div className="fc-fixo-top">
              <div className="fc-fixo-n"><b>{r.descricao}</b><small>{r.tipo || 'Conta fixa'} · {r.conta}{r.dia ? ` · dia ${r.dia}` : ''}{(r.pessoa || EU) !== EU ? ` · ${r.pessoa}` : ''}{r.palavra ? ` · aparece como “${r.palavra}”` : ''}</small></div>
              <div className="fc-fixo-v"><b>{brl(r.valorAtual)}</b><small>{r.ativoAgora ? (Math.abs(r.valorProximo - r.valorAtual) > 0.009 ? `${nomeMes(r.atualComp)} · próximos ${brl(r.valorProximo)}` : `${nomeMes(r.atualComp)} e próximos`) : `cancelada em ${nomeMes(r.cancelado_em)}`}</small></div>
            </div>
            <div className="fc-tl">{r.meses.map((m) => (
              <div key={m.comp} className={'fc-tl-m ' + m.estado + (m.comp === r.atualComp ? ' atual' : '')} title={`${nomeMesLongo(m.comp)}: ${ROT[m.estado]} ${m.estado !== 'antes' ? brl(m.valor) : ''}`}>
                <span>{nomeMes(m.comp).slice(0, 3)}</span><i />{m.estado !== 'antes' && m.estado !== 'cancelado' && <em>{Math.round(m.valor)}</em>}
              </div>
            ))}</div>
            {(r.historico || []).length > 0 && <div className="fc-hist-preco">Preços: {[{ desde: r.inicio || 'início', valor: r.valor }, ...r.historico].map((h, i) => <span key={i}>{h.desde === 'início' ? 'início' : nomeMes(h.desde)} {brl(h.valor)}</span>)}</div>}
            {pode && <div className="fc-fixo-b">
              <button className="ghost small" onClick={() => setEdit({ ...r })}>Editar</button>
              {r.ativoAgora && <button className="ghost small" onClick={() => setPreco({ r, desde: somaMes(r.atualComp, 0), valor: r.valorAtual })}>Mudou o valor</button>}
              {r.ativoAgora ? <button className="ghost small" onClick={() => setCancel({ r, desde: somaMes(r.atualComp, 1) })}>Cancelei</button> : <button className="ghost small" onClick={() => reativar(r)}>Reativar</button>}
              {!r.cartao && r.ativoAgora && (() => { const m = r.meses.find((x) => x.comp === hoje.slice(0, 7)); return m && m.estado === 'previsto' ? <button className="primary small" onClick={() => setPago({ r, m, valor: m.esperado.toFixed(2) })}>Paguei a de {nomeMes(m.comp)}</button> : null })()}
            </div>}
          </div>
        ))}</div>
        <p className="fc-nota">Assinatura no cartão: aparece como prevista nas próximas faturas e some da previsão quando a cobrança real chega na fatura importada (sem duplicar). Conta fixa paga pela conta: use “Paguei” no mês, com o valor real; esse valor vira a previsão dos meses seguintes. Para mudar só a previsão, use “Mudou o valor”.</p>
      </section>

      {edit && <Modal title={edit.id ? edit.descricao : `Nova ${edit.tipo === 'Assinatura' ? 'assinatura' : 'conta fixa'}`} onClose={() => setEdit(null)}>
        <div className="form">
          <Field label="Nome" span={2}><Input value={edit.descricao} onChange={(v) => setEdit({ ...edit, descricao: v })} placeholder="ex.: Netflix, Aluguel, Internet" autoFocus /></Field>
          <Field label="Tipo"><Select value={edit.tipo || 'Conta fixa'} onChange={(v) => setEdit({ ...edit, tipo: v })} options={['Assinatura', 'Conta fixa']} /></Field>
          <Field label={edit.id ? 'Valor inicial (R$)' : 'Valor por mês (R$)'} hint={edit.id ? 'Para mudar o preço daqui pra frente use “Mudou o valor”.' : ''}><Input type="number" step="0.01" value={edit.valor} onChange={(v) => setEdit({ ...edit, valor: v })} /></Field>
          <Field label="Paga com"><Select value={edit.conta} onChange={(v) => setEdit({ ...edit, conta: v })} options={[...new Set([...F.cartoes.filter((c) => c.ativo !== false).map((c) => c.conta), ...CONTAS, edit.conta].filter(Boolean))]} /></Field>
          <Field label="Dia que cobra / vence"><Input type="number" min="1" max="31" value={edit.dia} onChange={(v) => setEdit({ ...edit, dia: v })} /></Field>
          <Field label="Como aparece na fatura ou extrato" span={2} hint="Uma palavra que sempre vem na descrição, ex.: NETFLIX, MELIMAIS, HBOMAX. É assim que o app reconhece a cobrança e não duplica."><Input value={edit.palavra} onChange={(v) => setEdit({ ...edit, palavra: v.toUpperCase() })} /></Field>
          <Field label="Categoria"><Select value={edit.categoria} onChange={(v) => setEdit({ ...edit, categoria: v, subcategoria: (CATEGORIAS[v] || [''])[0] })} options={[...new Set([...Object.keys(CATEGORIAS), edit.categoria].filter(Boolean))]} /></Field>
          <Field label="Subcategoria"><Select value={edit.subcategoria} onChange={(v) => setEdit({ ...edit, subcategoria: v })} options={[...new Set([...(CATEGORIAS[edit.categoria] || []), edit.subcategoria].filter(Boolean))]} /></Field>
          <Field label="De quem"><Select value={edit.pessoa || EU} onChange={(v) => setEdit({ ...edit, pessoa: v })} options={[...new Set([EU, ...F.pessoasLista, edit.pessoa].filter(Boolean))].map((p) => ({ v: p, l: p === EU ? 'Minha' : `De ${p} (terceiro)` }))} /></Field>
          <Field label="Começou em"><Input type="month" value={edit.inicio || ''} onChange={(v) => setEdit({ ...edit, inicio: v })} /></Field>
        </div>
        <div className="modal-foot"><button className="ghost" onClick={() => setEdit(null)}>Cancelar</button><button className="primary" disabled={!edit.descricao || !(Number(edit.valor) > 0)} onClick={() => salvar(edit)}>Salvar</button></div>
      </Modal>}

      {preco && <Modal title={`Mudou o valor · ${preco.r.descricao}`} onClose={() => setPreco(null)}>
        <p className="note">O novo valor vale do mês escolhido em diante. Os meses anteriores continuam com o valor antigo ({brl(valorRecorrente(preco.r, somaMes(preco.desde, -1)))}).</p>
        <div className="form">
          <Field label="Novo valor (R$)"><Input type="number" step="0.01" value={preco.valor} onChange={(v) => setPreco({ ...preco, valor: v })} /></Field>
          <Field label={preco.r.cartao ? 'A partir da fatura de' : 'A partir de'}><Input type="month" value={preco.desde} onChange={(v) => setPreco({ ...preco, desde: v })} /></Field>
        </div>
        <div className="modal-foot"><button className="ghost" onClick={() => setPreco(null)}>Cancelar</button><button className="primary" disabled={!(Number(preco.valor) > 0) || !preco.desde} onClick={mudarPreco}>Salvar novo valor</button></div>
      </Modal>}

      {pago && <Modal title={`Paguei · ${pago.r.descricao} de ${nomeMesLongo(pago.m.comp)}`} onClose={() => setPago(null)}>
        <p className="note">Digite o valor que você pagou neste mês. Ele sai da {pago.r.conta} e passa a ser a previsão dos próximos meses (os meses anteriores não mudam).</p>
        <Field label="Valor pago (R$)"><Input type="number" step="0.01" value={pago.valor} onChange={(v) => setPago({ ...pago, valor: v })} autoFocus /></Field>
        <div className="modal-foot"><button className="ghost" onClick={() => setPago(null)}>Cancelar</button><button className="primary" disabled={!(Number(pago.valor) > 0)} onClick={() => confirmar(pago.r, pago.m, pago.valor)}>Lançar pagamento</button></div>
      </Modal>}

      {cancel && <Modal title={`Cancelei · ${cancel.r.descricao}`} onClose={() => setCancel(null)}>
        <p className="note">A partir de qual {cancel.r.cartao ? 'fatura' : 'mês'} ela <b>não cobra mais</b>? Os meses anteriores ficam no histórico.</p>
        <Field label="Não cobra mais a partir de"><Input type="month" value={cancel.desde} onChange={(v) => setCancel({ ...cancel, desde: v })} /></Field>
        <div className="modal-foot"><button className="ghost" onClick={() => setCancel(null)}>Voltar</button><button className="danger" disabled={!cancel.desde} onClick={cancelar}>Confirmar cancelamento</button></div>
      </Modal>}
    </div>
  )
}
