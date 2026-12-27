// Finance Control 2.0 — casca: abas, tema claro/escuro, lançamento rápido e exportação
import React, { useEffect, useState } from 'react'
import { useNavigate, useParams, useLocation } from 'react-router-dom'
import { useStore, useTema, TemaBotao } from '../components/ui.jsx'
import { tabelasPlanilha } from '../lib/financas.js'
import Dashboard from './fin/Dashboard.jsx'
import Cartoes from './fin/Cartoes.jsx'
import Lancamentos, { NovoLanc } from './fin/Lancamentos.jsx'
import Terceiros from './fin/Terceiros.jsx'
import Inteligencia from './fin/Inteligencia.jsx'
import Planejamento from './fin/Planejamento.jsx'
import Fixos from './fin/Fixos.jsx'
import Contas from './fin/Contas.jsx'
import Agenda from './fin/Agenda.jsx'
import Categorias from './fin/Categorias.jsx'
import RelatoriosFin from './fin/RelatoriosFin.jsx'

const ABAS = [['visao', 'Dashboard'], ['agenda', 'Calendário'], ['contas', 'Contas'], ['cartoes', 'Cartões'], ['lancamentos', 'Lançamentos'], ['categorias', 'Categorias'], ['relatorios', 'Relatórios'], ['fixos', 'Fixos e assinaturas'], ['terceiros', 'Terceiros'], ['inteligencia', 'Inteligência'], ['planejamento', 'Planejamento']]
const ALIAS = { pessoas: 'terceiros', metas: 'planejamento' }

export default function Financas() {
  const { F, acesso, notify } = useStore()
  const { aba: abaUrl } = useParams()
  const nav = useNavigate()
  const [tema] = useTema()
  const [novo, setNovo] = useState(false)
  const locF = useLocation()
  useEffect(() => { if (new URLSearchParams(locF.search).get('novo') === '1') setNovo(true) }, [locF.search])   // botão + da barra do celular
  const abas = acesso.fin ? ABAS : ABAS.filter(([k]) => k === 'cartoes')
  const pedida = ALIAS[abaUrl] || abaUrl
  const aba = abas.find(([k]) => k === pedida)?.[0] || abas[0][0]
  if (!F) return null
  const exportar = async () => {
    const XLSX = await import('xlsx')
    const wb = XLSX.utils.book_new()
    for (const [nome, linhas] of Object.entries(tabelasPlanilha(F))) XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(linhas.length ? linhas : [{ vazio: '' }]), nome.slice(0, 31))
    XLSX.writeFile(wb, `Finance_Control_${new Date().toISOString().slice(0, 10)}.xlsx`)
    notify('Planilha gerada com os mesmos dados do app.')
  }
  return (
    <div className={'fin fc ' + tema}>
      <div className="fin-top fc-top">
        <div className="fin-tabs" role="tablist">{abas.map(([k, l]) => <button key={k} role="tab" aria-selected={aba === k} className={aba === k ? 'on' : ''} onClick={() => nav('/financas/' + k)}>{l}</button>)}</div>
        <div className="fc-top-acoes">
          {acesso.fin && <button className="fc-btn-ic" onClick={exportar} title="Exportar planilha (.xlsx)" aria-label="Exportar planilha"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3v12M7 10l5 5 5-5M5 21h14" /></svg></button>}
          <TemaBotao />
          {acesso.fin && <button className="fc-btn-novo" onClick={() => setNovo(true)}>+ Lançamento</button>}
        </div>
      </div>
      {acesso.fin && !F.tem2 && <div className="fc-aviso">Para ativar status das faturas, lixeira, histórico de alterações e as regras dos cartões salvas no banco, rode no Supabase o arquivo <b>migracao_2026-12-23_finance2.sql</b>. Enquanto isso, o app usa as regras padrão (Itaú fecha 13, Nubank fecha 14).</div>}
      {F.L.length === 0 && aba !== 'lancamentos' && <div className="fc-pagina"><div className="fc-card"><p style={{ margin: 0 }}>Ainda não há lançamentos. Importe uma fatura ou extrato em Lançamentos.</p></div></div>}
      {F.L.length > 0 && aba === 'visao' && <Dashboard />}
      {F.L.length > 0 && aba === 'cartoes' && <Cartoes />}
      {aba === 'lancamentos' && <Lancamentos onNovo={() => setNovo(true)} />}
      {F.L.length > 0 && aba === 'terceiros' && <Terceiros />}
      {F.L.length > 0 && aba === 'inteligencia' && <Inteligencia />}
      {aba === 'planejamento' && <Planejamento />}
      {aba === 'fixos' && <Fixos />}
      {aba === 'contas' && <Contas />}
      {aba === 'agenda' && <Agenda />}
      {aba === 'categorias' && <Categorias />}
      {aba === 'relatorios' && <RelatoriosFin />}
      {novo && <NovoLanc onClose={() => setNovo(false)} />}
    </div>
  )
}
