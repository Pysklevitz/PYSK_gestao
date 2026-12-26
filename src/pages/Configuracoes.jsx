import React, { useState } from 'react'
import { Page, Card, Table, Field, Input, useStore } from '../components/ui.jsx'
import { MODO } from '../lib/db.js'
import { pct } from '../lib/format.js'

const PCTS = ['perda_padrao', 'taxa_sim', 'imposto_venda', 'comissao', 'margem_alvo']
const BOOLS = ['usar_acess_est', 'deprec_rateio']

export default function Configuracoes() {
  const { db, upd } = useStore()
  const [ed, setEd] = useState({})
  const val = (p) => (p.chave in ed ? ed[p.chave] : PCTS.includes(p.chave) ? Math.round(Number(p.valor) * 10000) / 100 : p.valor)
  const salvar = async (p) => {
    let v = ed[p.chave]
    if (PCTS.includes(p.chave)) v = Number(v) / 100
    else if (BOOLS.includes(p.chave)) v = v === true || v === 'true'
    else v = Number(v)
    if (await upd('parametros', p.chave, { valor: v })) setEd(({ [p.chave]: _, ...r }) => r)
  }
  return (
    <Page title="Configurações" sub="Parâmetros centralizados — os mesmos da aba 14 da planilha. Alterar aqui recalcula todo o app.">
      <div className="grid g2">
        <Card title="Parâmetros">
          <Table keyField="chave" rows={db.parametros} cols={[
            { h: 'Parâmetro', r: (p) => <><b>{p.descricao}</b><div className="muted">{p.chave}{PCTS.includes(p.chave) ? ' (%)' : ''}</div></> },
            { h: 'Valor', r: (p) => BOOLS.includes(p.chave)
              ? <select value={String(val(p))} onChange={(e) => setEd({ ...ed, [p.chave]: e.target.value })}><option value="true">SIM</option><option value="false">NÃO</option></select>
              : <Input type="number" step="any" value={val(p)} onChange={(v) => setEd({ ...ed, [p.chave]: v })} style={{ width: 120 }} /> },
            { h: '', r: (p) => p.chave in ed && <button className="primary small" onClick={() => salvar(p)}>Salvar</button> },
          ]} />
        </Card>
        <div>
          <Card title="Formas de pagamento">
            <Table keyField="nome" rows={db.formas_pagamento} cols={[
              { h: 'Forma', k: 'nome' }, { h: 'Taxa atual', r: (f) => (f.taxa == null ? <span className="badge warn">PENDENTE</span> : pct(f.taxa, 2)) },
              { h: 'Nova taxa (%)', r: (f) => <Input type="number" step="0.01" value={ed['fp:' + f.nome] ?? ''} onChange={(v) => setEd({ ...ed, ['fp:' + f.nome]: v })} style={{ width: 90 }} /> },
              { h: 'Prazo (dias)', k: 'prazo_dias', n: 1 },
              { h: '', r: (f) => ed['fp:' + f.nome] != null && <button className="primary small" onClick={async () => { if (await upd('formas_pagamento', f.nome, { taxa: Number(ed['fp:' + f.nome]) / 100 })) setEd(({ ['fp:' + f.nome]: _, ...r }) => r) }}>Salvar</button> },
            ]} />
          </Card>
          <Card title="Usuários e acesso">
            {MODO === 'supabase'
              ? <p>Usuários entram com e-mail e senha (qualquer provedor). O primeiro usuário é <b>admin</b>; os demais entram como <b>operador</b> (lança, não exclui). Para mudar papéis: Supabase → Table editor → <code>perfis</code>.</p>
              : <p>Modo local: sem login. Configure o Supabase (.env) para ter usuários, banco centralizado e acesso pelo celular.</p>}
          </Card>
        </div>
      </div>
    </Page>
  )
}
