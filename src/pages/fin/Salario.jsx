// Salário previsto com "vale a partir de": mudar o valor sem mexer nos meses anteriores.
import React, { useState } from 'react'
import { useStore, Modal, Field, Input, Select } from '../../components/ui.jsx'
import { salvarPorChave } from '../../lib/db.js'
import { brl } from '../../lib/format.js'
import { historicoSalario, salarioPrevisto, hojeISO, somaMes, nomeMes, nomeMesLongo } from '../../lib/financas.js'

export function SalarioPrevisto({ comp }) {
  const { F, run } = useStore()
  const hoje = hojeISO().slice(0, 7)
  const [ed, setEd] = useState(null)
  const hist = historicoSalario(F)
  const base = Number(F.config.salario_previsto) || 0
  const agora = salarioPrevisto(F, comp || hoje), prox = salarioPrevisto(F, somaMes(comp || hoje, 1))
  const gravar = (h, msg) => run(() => salvarPorChave('fin_config', { chave: 'salario_hist', valor: JSON.stringify(h) }), msg)
  const salvar = async () => {
    const v = Number(ed.valor); if (!(v > 0)) return
    let h = hist.length ? [...hist] : [{ desde: '0000-00', valor: base }]
    h = [...h.filter((x) => x.desde !== ed.desde), { desde: ed.desde, valor: v }].sort((a, b) => a.desde.localeCompare(b.desde))
    if (await gravar(h, `Salário previsto: ${brl(v)} a partir de ${nomeMesLongo(ed.desde)}. Os meses anteriores continuam com o valor de antes.`)) setEd(null)
  }
  const meses = Array.from({ length: 16 }, (_, i) => somaMes(hoje, i - 3))
  return <>
    <div className="sal-prev">
      <span>Salário previsto: <b>{brl(agora)}</b>{prox !== agora ? <> · a partir de {nomeMes(somaMes(comp || hoje, 1))}: <b>{brl(prox)}</b></> : null}</span>
      <button className="secondary small" disabled={!F.tem2} onClick={() => setEd({ valor: '', desde: somaMes(hoje, 1) })}>Mudar valor</button>
    </div>
    {ed && <Modal title="Salário previsto" onClose={() => setEd(null)}>
      <div className="form">
        <Field label="Valor (R$)"><Input type="number" step="0.01" inputMode="decimal" value={ed.valor} onChange={(v) => setEd({ ...ed, valor: v })} autoFocus /></Field>
        <Field label="Vale a partir de"><Select value={ed.desde} onChange={(v) => setEd({ ...ed, desde: v })} options={meses.map((m) => ({ v: m, l: nomeMesLongo(m) }))} /></Field>
      </div>
      <p className="note">Os meses antes do escolhido continuam com o valor anterior. Ex.: para dezembro com o valor antigo e janeiro com o novo, coloque o valor antigo “a partir de dezembro” e depois o novo “a partir de janeiro”. A previsão some sozinha quando o salário do mês é lançado.</p>
      {hist.length > 0 && <div className="sal-hist">
        <div className="fc-sub">Histórico</div>
        {hist.map((h) => <div key={h.desde}><span>{h.desde === '0000-00' ? 'Antes' : `A partir de ${nomeMesLongo(h.desde)}`}</span><b>{brl(h.valor)}</b>
          {h.desde !== '0000-00' && <button className="ghost small" onClick={() => gravar(hist.filter((x) => x.desde !== h.desde), 'Valor removido do histórico.')}>remover</button>}</div>)}
      </div>}
      <div className="modal-foot"><button className="ghost" onClick={() => setEd(null)}>Cancelar</button><button className="primary" disabled={!(Number(ed.valor) > 0)} onClick={salvar}>Salvar</button></div>
    </Modal>}
  </>
}
