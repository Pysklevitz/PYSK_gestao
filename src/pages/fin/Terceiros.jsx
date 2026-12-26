import React, { useMemo, useState } from 'react'
import { useStore, Modal, Field, Input, Select, Table, confirmar, perguntar } from '../../components/ui.jsx'
import { inserir, salvarPorChave, atualizar } from '../../lib/db.js'
import { brl, dt } from '../../lib/format.js'
import { EU, CONTAS, nomeMes, nomeMesLongo, terceiros, hojeISO, somaMes } from '../../lib/financas.js'
import { reais, St, novoIdLanc } from './comum.jsx'
import CobrancaMes from './CobrancaMes.jsx'

export default function Terceiros() {
  const { F, db, run, notify } = useStore()
  const hoje = hojeISO()
  const T = useMemo(() => terceiros(F, hoje), [F, hoje])
  const [sel, setSel] = useState(null)
  const [pag, setPag] = useState(null)
  const [corte, setCorte] = useState(null)
  const [verHist, setVerHist] = useState(false)
  const [cob, setCob] = useState(null)   // cobrança do mês (imagem para o WhatsApp)
  const corteAtual = F.config.terceiros_corte
  const emAberto = T.reduce((a, p) => a + p.emAberto, 0)
  const recMes = F.L.filter((l) => (l.tipo === 'Recebimento de terceiro' || l.categoria === 'Reembolso de pessoas') && l.data.slice(0, 7) === hoje.slice(0, 7) && l.competencia >= corteAtual).reduce((a, l) => a + l.valor, 0)
  const hist = T.reduce((a, p) => a + p.historico, 0)
  const maisAntigo = Math.max(0, ...T.map((p) => p.diasAberto))
  const ativos = T.filter((p) => p.aReceber > 0 || p.emAberto > 0 || p.recebido > 0 || p.previsto > 0)
  const historicos = T.filter((p) => !(p.aReceber > 0 || p.emAberto > 0 || p.recebido > 0 || p.previsto > 0))
  const previsto = T.reduce((a, p) => a + p.previsto, 0)
  const p = sel && T.find((x) => x.pessoa === sel)
  const salvarPag = async () => {
    const r = { id: novoIdLanc(db.fin_lancamentos)[0], data: pag.data, competencia: pag.data.slice(0, 7) < corteAtual ? corteAtual : pag.data.slice(0, 7), conta: pag.conta, tipo: F.tem2 ? 'Recebimento de terceiro' : 'Receita', categoria: 'Reembolso de pessoas',
      subcategoria: pag.conta === 'Dinheiro' ? 'Dinheiro' : 'Pix recebido', descricao: `Recebido de ${pag.pessoa}${pag.obs ? ' · ' + pag.obs : ''}`, valor: Number(pag.valor), pessoa: pag.pessoa, origem: 'manual', revisar: false }
    if (await run(() => inserir('fin_lancamentos', r), 'Recebimento registrado. Não entra como receita: abate o que a pessoa deve.')) setPag(null)
  }
  const cobranca = (x) => {
    const abertos = x.itens.filter((i) => i.abertoItem > 0.009)
    const txt = `Oi, ${x.pessoa}! Segue o que ficou no meu cartão:\n` + abertos.map((i) => `• ${dt(i.data)} ${i.descricao}: ${brl(i.abertoItem)}${i.status === 'Parcialmente recebido' ? ' (restante)' : ''}`).join('\n') + `\nTotal: ${brl(x.emAberto)}. Obrigado!`
    navigator.clipboard?.writeText(txt).then(() => notify('Mensagem de cobrança copiada. É só colar no WhatsApp.'), () => perguntar('Não consegui copiar sozinho. Selecione o texto e copie:', { titulo: 'Mensagem de cobrança', padrao: txt, multilinha: true, somenteLeitura: true }))
  }
  const mudarStatus = (item, status) => run(() => atualizar('fin_lancamentos', item.id, { status_terceiro: status }), status ? `Marcado como ${status.toLowerCase()}.` : 'Voltou para o cálculo automático.')
  return (
    <div className="fc-pagina">
      <div className="fc-cab">
        <div><div className="fc-eyebrow">Quem te deve, o que já voltou e o que é histórico</div><h1>Controle de terceiros</h1></div>
        <div className="fc-acoes"><button className="secondary" onClick={() => setCorte(corteAtual)}>Data de corte: {nomeMes(corteAtual)}</button><button className="primary" onClick={() => setPag({ pessoa: ativos[0]?.pessoa || T[0]?.pessoa || '', valor: '', data: hoje, conta: 'Itaú – conta', obs: '' })}>+ Registrar recebimento</button></div>
      </div>
      <div className="fc-kpis4">
        <div className="fc-kpi"><span className="l">Em aberto</span><strong className={emAberto ? 'warn' : ''}>{reais(emAberto)}</strong><small>{previsto > 0 ? `+ ${reais(previsto)} previstos em parcelas que ainda vão cair` : `compras a partir da fatura de ${nomeMes(corteAtual)}`}</small></div>
        <div className="fc-kpi"><span className="l">Recebido neste mês</span><strong className="pos">{reais(recMes)}</strong><small>não conta como receita sua</small></div>
        <div className="fc-kpi"><span className="l">Histórico conciliado</span><strong>{reais(hist)}</strong><small>antes de {nomeMes(corteAtual)} · não é dívida</small></div>
        <div className="fc-kpi"><span className="l">Mais antigo em aberto</span><strong className={maisAntigo > 30 ? 'bad' : ''}>{maisAntigo} dias</strong><small>meta: ninguém acima de 30 dias</small></div>
      </div>
      <div className="fc-explica"><b>Como funciona:</b> compras de outras pessoas no seu cartão até a fatura de {nomeMesLongo(somaMes(corteAtual, -1))} ficam como <b>Conciliado (ajuste de saldo inicial)</b>: continuam no histórico, mas não aparecem como dívida. Da fatura de {nomeMesLongo(corteAtual)} em diante, tudo vira “a receber” e cada Pix que a pessoa te manda abate primeiro as compras mais antigas. Recebimento de terceiro nunca entra como receita sua.</div>

      {ativos.length === 0 && <section className="fc-card"><p style={{ margin: 0 }}>Ninguém com compras a partir da fatura de {nomeMesLongo(corteAtual)} ainda. Quando você lançar uma compra marcando “Terceiro · nome”, ela aparece aqui.</p></section>}
      <div className="fc-pessoas">
        {ativos.map((x) => (
          <section key={x.pessoa} className="fc-card fc-pessoa">
            <div className="fc-pessoa-top"><span className="fc-avatar">{x.pessoa.slice(0, 2).toUpperCase()}</span><div><b>{x.pessoa}</b><small>{x.itens.filter((i) => !['Conciliado', 'Cancelado'].includes(i.status)).length} compra(s) desde {nomeMes(corteAtual)}</small></div><St s={x.status} /></div>
            <div className="fc-pessoa-n"><div><small>A receber</small><b>{reais(x.aReceber)}</b></div><div><small>Recebido</small><b className="pos">{reais(x.recebido)}</b></div><div><small>Em aberto</small><b className={x.emAberto ? 'warn' : ''}>{reais(x.emAberto)}</b></div></div>
            <div className="fc-barra"><i style={{ width: (x.aReceber ? Math.min(1, x.recebido / x.aReceber) * 100 : 100) + '%' }} /></div>
            {x.previsto > 0 && <small className="muted">Previsto em parcelas: <b>{brl(x.previsto)}</b> até {nomeMes(x.previstoItens[x.previstoItens.length - 1].comp)} (entra como “a receber” quando a fatura for importada)</small>}
            {x.credito > 0 && <small className="pos">Crédito de {brl(x.credito)} (pagou a mais)</small>}
            {x.diasAberto > 30 && <small className="bad">Em aberto há {x.diasAberto} dias</small>}
            <div className="fc-pessoa-b"><button className="primary small" onClick={() => setPag({ pessoa: x.pessoa, valor: x.emAberto ? x.emAberto.toFixed(2) : '', data: hoje, conta: 'Itaú – conta', obs: '' })}>Registrar recebimento</button><button className="ghost small" onClick={() => setSel(x.pessoa)}>Extrato</button><button className="ghost small" onClick={() => setCob(x.pessoa)}>Cobrança do mês</button>{x.emAberto > 0 && <button className="ghost small" onClick={() => cobranca(x)}>Copiar cobrança</button>}</div>
          </section>
        ))}
      </div>

      <section className="fc-card">
        <div className="fc-card-h"><h2>Histórico conciliado</h2><button className="fc-link" onClick={() => setVerHist(!verHist)}>{verHist ? 'esconder' : 'ver'}</button></div>
        <small className="muted">Antes de {nomeMesLongo(corteAtual)}. Fica guardado para consulta, sem virar dívida.</small>
        {verHist && <Table keyField="pessoa" rows={T.filter((x) => x.historico || x.recebidoHist)} onRow={(x) => setSel(x.pessoa)} cols={[
          { h: 'Pessoa', r: (x) => <b>{x.pessoa}</b> }, { h: 'Comprado no seu cartão (histórico)', r: (x) => brl(x.historico), n: 1 }, { h: 'Pix recebidos (histórico)', r: (x) => brl(x.recebidoHist), n: 1 },
        ]} />}
        {historicos.length > 0 && !verHist && <p className="fc-nota">{historicos.length} pessoa(s) só com histórico.</p>}
      </section>

      {p && <Modal title={`Extrato · ${p.pessoa}`} onClose={() => setSel(null)} wide>
        <div className="fc-pessoa-n"><div><small>A receber</small><b>{brl(p.aReceber)}</b></div><div><small>Recebido</small><b>{brl(p.recebido)}</b></div><div><small>Em aberto</small><b>{brl(p.emAberto)}</b></div><div><small>Histórico</small><b>{brl(p.historico)}</b></div></div>
        <h3 className="fc-sub">Compras</h3>
        <Table keyField="id" rows={p.itens.slice(0, 200)} cols={[
          { h: 'Compra', r: (i) => <><b>{i.descricao}</b><div className="muted">{i.conta} · fatura {nomeMes(i.competencia)}</div></> }, { h: 'Data', r: (i) => dt(i.data) }, { h: 'Situação', r: (i) => <St s={i.status} /> },
          { h: 'Valor', r: (i) => brl(i.g), n: 1 }, { h: 'Recebido', r: (i) => i.status === 'Conciliado' ? <span className="muted">ajuste saldo inicial</span> : brl(i.recebidoItem || 0), n: 1 },
          { h: '', r: (i) => F.tem2 ? (i.status_terceiro ? <button className="ghost small" onClick={() => mudarStatus(i, null)}>Automático</button> : i.competencia >= corteAtual ? <button className="ghost small" onClick={async () => (await confirmar('Cancelar esta compra de terceiro? (ex.: estornada ou acertada de outro jeito)', { ok: 'Cancelar compra', cancelar: 'Voltar' })) && mudarStatus(i, 'Cancelado')}>Cancelar</button> : null) : null },
        ]} />
        {p.previsto > 0 && <><h3 className="fc-sub">Parcelas previstas (ainda não lançadas)</h3>
        <Table keyField="id" rows={p.previstoItens.map((i, k) => ({ ...i, id: i.id + '-' + k }))} cols={[{ h: 'Compra', r: (i) => <b>{i.descricao}</b> }, { h: 'Fatura', r: (i) => nomeMes(i.comp) }, { h: 'Parcela', r: (i) => i.parcelaFutura }, { h: 'Valor', r: (i) => brl(i.valor), n: 1 }]} /></>}
        <h3 className="fc-sub">Recebimentos</h3>
        <Table keyField="id" rows={p.recebimentos} empty="Nenhum recebimento." cols={[
          { h: 'Data', r: (r) => dt(r.data) }, { h: 'Descrição', r: (r) => r.descricao }, { h: 'Conta', r: (r) => r.conta }, { h: '', r: (r) => r.hist ? <St s="Conciliado" /> : null }, { h: 'Valor', r: (r) => <b className="pos">{brl(r.valor)}</b>, n: 1 },
        ]} />
      </Modal>}

      {cob && T.find((y) => y.pessoa === cob) && <CobrancaMes x={T.find((y) => y.pessoa === cob)} onFechar={() => setCob(null)} />}

      {pag && <Modal title="Registrar recebimento" onClose={() => setPag(null)}>
        <div className="form">
          <Field label="Pessoa"><Select value={pag.pessoa} onChange={(v) => setPag({ ...pag, pessoa: v })} options={F.pessoasLista.filter((x) => x !== EU)} /></Field>
          <Field label="Valor (R$)"><Input type="number" step="0.01" value={pag.valor} onChange={(v) => setPag({ ...pag, valor: v })} /></Field>
          <Field label="Data"><Input type="date" value={pag.data} onChange={(v) => setPag({ ...pag, data: v })} /></Field>
          <Field label="Recebido em"><Select value={pag.conta} onChange={(v) => setPag({ ...pag, conta: v })} options={CONTAS.filter((c) => !/cartão/.test(c))} /></Field>
          <Field label="Observação" span={2}><Input value={pag.obs} onChange={(v) => setPag({ ...pag, obs: v })} /></Field>
        </div>
        <p className="note">Só registre o que você realmente recebeu. Se esse Pix já veio no extrato importado, não registre de novo: abra o Pix em Lançamentos e mude o tipo para “Recebimento de terceiro” com o nome da pessoa.</p>
        <div className="modal-foot"><button className="ghost" onClick={() => setPag(null)}>Cancelar</button><button className="primary" disabled={!(Number(pag.valor) > 0) || !pag.pessoa} onClick={salvarPag}>Salvar</button></div>
      </Modal>}

      {corte && <Modal title="Data de corte dos terceiros" onClose={() => setCorte(null)}>
        <p className="note">A partir de qual fatura as compras de outras pessoas viram “a receber”? Tudo antes disso fica como histórico conciliado (ajuste de saldo inicial). Hoje: <b>{nomeMesLongo(corteAtual)}</b>.</p>
        <Field label="Primeira fatura a receber"><Input type="month" value={corte} onChange={setCorte} /></Field>
        <div className="modal-foot"><button className="ghost" onClick={() => setCorte(null)}>Cancelar</button><button className="primary" disabled={!corte || !F.tem2} onClick={async () => { if (await run(() => salvarPorChave('fin_config', { chave: 'terceiros_corte', valor: corte }), 'Data de corte atualizada.')) setCorte(null) }}>Salvar</button></div>
        {!F.tem2 && <p className="fc-aviso">Rode a migração 2.0 para salvar.</p>}
      </Modal>}
    </div>
  )
}
