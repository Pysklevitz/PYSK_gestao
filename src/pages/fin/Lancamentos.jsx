import React, { useEffect, useMemo, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { useStore, Modal, Field, Input, Select, Table, Badge, confirmar, perguntar, avisar } from '../../components/ui.jsx'
import { inserir, atualizar, atualizarVarios, historicoDe, proximoId, excluir as excluirDb } from '../../lib/db.js'
import { brl, dt, int } from '../../lib/format.js'
import {
  EU, CATEGORIAS, TIPOS, CONTAS, nomeMes, nomeMesLongo, gasto, ehCartao, natureza, lerOFX, lerFaturaItau, prepararImportacao,
  faturaDaCompra, gerarParcelas, cartaoDaConta, hojeISO, datasFatura, classificar, proximasParcelas, ehFixo,
} from '../../lib/financas.js'
import { CatIcone } from './catIcone.jsx'
import { Deslizante, useArrasto, vibrar } from '../../components/gestos.jsx'
import FolhaCategoria from './FolhaCategoria.jsx'
import { reais, novoIdLanc, St } from './comum.jsx'
import Revisao from './Revisao.jsx'

const NAT = { pessoal: 'Seu', terceiro: 'Terceiro', neutro: 'Neutro' }
const ENTRADAS = ['Receita', 'Estorno', 'Recebimento de terceiro']
const sinal = (l) => (ENTRADAS.includes(l.tipo) ? 1 : l.tipo === 'Despesa' ? -1 : 0)   // neutros (fatura, transferência, investimento) não somam no dia
const somaDia = (iso, k) => { const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + k); return d.toISOString().slice(0, 10) }
const VAZIO = { texto: '', comp: '', conta: '', tipo: '', categoria: '', pessoa: '', natureza: '', revisar: false, seg: '' }
function rotuloDia(d, hoje) {
  if (d === hoje) return 'Hoje'
  if (d === somaDia(hoje, -1)) return 'Ontem'
  const t = new Date(d + 'T12:00:00').toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', ...(d.slice(0, 4) !== hoje.slice(0, 4) ? { year: 'numeric' } : {}) })
  return t.charAt(0).toUpperCase() + t.slice(1)
}

// ======================= Lista =======================
export default function Lancamentos({ onNovo }) {
  const { F, db, run, notify, acesso } = useStore()
  const acessoFin = !!acesso?.fin
  const q0 = new URLSearchParams(window.location.hash.split('?')[1] || '')
  const [f, setF] = useState({ ...VAZIO, texto: q0.get('busca') || '', revisar: q0.get('revisar') === '1' })
  const [maisFiltros, setMaisFiltros] = useState(false)
  const [sel, setSel] = useState(() => new Set())
  const ultimoSel = useRef(null)
  const arqRef = useRef(null)
  const [massa, setMassa] = useState({ categoria: '', subcategoria: '', pessoa: '' })
  const hoje = hojeISO()
  const loc = useLocation()
  useEffect(() => { const q = new URLSearchParams(loc.search); const b = q.get('busca'); if (b != null) { setF((o) => ({ ...o, texto: b })); setLixo(false) } if (q.get('revisao') === '1') setRevisao(true) }, [loc.search])
  const [revisao, setRevisao] = useState(false)
  const nRevisar = F.L.filter((l) => l.revisar).length
  // Filtros salvos (ficam neste aparelho/navegador)
  const [salvos, setSalvos] = useState(() => { try { return JSON.parse(localStorage.getItem('pysk-filtros-lanc')) || [] } catch (e) { return [] } })
  const gravarSalvos = (l) => { setSalvos(l); try { localStorage.setItem('pysk-filtros-lanc', JSON.stringify(l)) } catch (e) { /* noop */ } }
  const temFiltro = Object.entries(f).some(([, v]) => v)
  const salvarFiltro = async () => { const nome = await perguntar('Nome deste filtro', { titulo: 'Salvar filtro', dica: 'Ex.: Uber do mês, Gastos da Maria' }); if (nome) { gravarSalvos([...salvos.filter((x) => x.nome !== nome), { nome, f }]); notify(`Filtro “${nome}” salvo.`) } }
  const [modo, setModo] = useState('lista')
  const [lixo, setLixo] = useState(false)
  const [edit, setEdit] = useState(null)
  const [imp, setImp] = useState(null)
  const [lendo, setLendo] = useState(false)
  const [etapa, setEtapa] = useState(null)   // importação: gravando → conferindo → pronto
  const [folha, setFolha] = useState(null)   // lançamento com a escolha de categoria aberta
  const [limite, setLimite] = useState(150)
  const base = lixo ? F.lixeira : F.L
  const rows = useMemo(() => base.filter((l) => (!f.comp || l.competencia === f.comp) && (!f.conta || l.conta === f.conta) && (!f.tipo || l.tipo === f.tipo) && (!f.categoria || l.categoria === f.categoria)
    && (!f.pessoa || (l.pessoa || EU) === f.pessoa) && (!f.natureza || natureza(l) === f.natureza) && (!f.revisar || l.revisar) && (!f.seg || (f.seg === 'saidas' ? l.tipo === 'Despesa' : ENTRADAS.includes(l.tipo)))
    && (!f.texto || `${l.descricao || ''} ${l.categoria || ''} ${l.subcategoria || ''}`.toLowerCase().includes(f.texto.toLowerCase())))
    .sort((a, b) => b.data.localeCompare(a.data) || String(b.id).localeCompare(String(a.id))), [base, f])
  const lerArquivo = async (file) => {
    setLendo(true)
    try {
      let lidos
      if (/\.ofx$/i.test(file.name)) lidos = lerOFX(await file.text())
      else if (/\.xlsx?$/i.test(file.name)) { const XLSX = await import('xlsx'); const wb = XLSX.read(await file.arrayBuffer(), { cellDates: true }); lidos = lerFaturaItau(XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: true })) }
      else if (/\.csv$/i.test(file.name)) {
        const linhas = (await file.text()).split(/\r?\n/).filter(Boolean); const h = linhas.shift().toLowerCase().split(/[;,]/)
        const iD = h.findIndex((x) => /data|date/.test(x)), iV = h.findIndex((x) => /valor|amount/.test(x)), iT = h.findIndex((x) => /descri|title|hist/.test(x))
        lidos = { conta: 'Nubank – cartão', cartao: true, linhas: linhas.map((s) => s.split(/[;,](?=(?:[^"]*"[^"]*")*[^"]*$)/)).map((c) => ({ data: c[iD].includes('/') ? c[iD].split('/').reverse().join('-') : c[iD], descricao: (c[iT] || '').replace(/"/g, ''), valorBruto: Number(String(c[iV]).replace(/"/g, '').replace(',', '.')), cartao: true })) }
      }
      if (!lidos || !lidos.linhas.length) return notify('Não reconheci esse arquivo. Use o .xlsx da fatura Itaú, o .ofx do Nubank/Itaú ou um .csv.', 'erro')
      setImp({ nome: file.name, lidos, conta: lidos.conta, competencia: lidos.competencia || '' })
    } catch (e) { notify('Erro ao ler o arquivo: ' + e.message, 'erro') } finally { setLendo(false) }
  }
  // fatura do Nubank (OFX) sem mês: calcula pela regra do cartão
  const lidosComComp = imp ? (() => {
    const c = cartaoDaConta(F, imp.conta)
    if (!imp.lidos.cartao || imp.competencia || !c) return { ...imp.lidos, conta: imp.conta }
    return { ...imp.lidos, conta: imp.conta, linhas: imp.lidos.linhas.map((x) => ({ ...x, competencia: x.competencia || faturaDaCompra(c, x.data).competencia })) }
  })() : null
  const previa = imp?.fixa || (imp ? prepararImportacao(lidosComComp, { competencia: imp.competencia, regras: F.regras, existentes: [...F.L, ...F.lixeira] }) : [])
  const importar = async () => {
    if (etapa) return
    const novos = previa.filter((l) => !l.duplicado)
    setImp({ ...imp, fixa: previa }); setEtapa('gravando')   // a prévia fica parada enquanto grava
    const ids = novoIdLanc(db.fin_lancamentos, novos.length)
    const c = cartaoDaConta(F, imp.conta)
    const reg = novos.map(({ duplicado, substitui, ...l }, i) => ({ ...l, id: ids[i], vencimento: c ? datasFatura(c, l.competencia).vencimento : l.data,
      ...(substitui ? { obs: `Substitui ${substitui} (lançado à mão)` } : {}) }))
    const subst = novos.filter((l) => l.substitui).map((l) => l.substitui)
    const ok = await run(async () => {
      for (let i = 0; i < reg.length; i += 500) await inserir('fin_lancamentos', reg.slice(i, i + 500))
      if (subst.length) await atualizarVarios('fin_lancamentos', subst, { excluido_em: new Date().toISOString(), obs: 'Substituído pela fatura importada' })
      setEtapa('conferindo')
    }, `${reg.length} lançamentos importados${subst.length ? ` · ${subst.length} lançados à mão foram substituídos pelos do banco (sem duplicar)` : ''}.`)
    if (!ok) { setEtapa(null); setImp((o) => (o ? { ...o, fixa: undefined } : o)); return }
    setEtapa('pronto'); vibrar(20)
    setTimeout(() => { setImp(null); setEtapa(null) }, 1300)
  }
  // Arrastar na lista (celular): → revisado, ← escolher a categoria. As duas ações têm Desfazer.
  const semCategoria = (l) => !l.categoria || l.subcategoria === 'A classificar'
  const revisado = async (l) => {
    if (semCategoria(l)) { setFolha(l); return false }                // ainda sem categoria: pede antes de dar por revisado
    const ok = await run(() => atualizar('fin_lancamentos', l.id, { revisar: false }), null)
    if (ok) notify(`Revisado: ${String(l.descricao || '').slice(0, 28)}`, 'ok', { rotulo: 'Desfazer', fn: () => run(() => atualizar('fin_lancamentos', l.id, { revisar: true }), 'Voltou para “a revisar”.') })
    return ok
  }
  const categorizar = async (l, categoria, subcategoria) => {
    setFolha(null)
    const prox = ehCartao(l) ? proximasParcelas(F.L, l) : []
    const antes = [l, ...prox].map((y) => ({ id: y.id, p: { categoria: y.categoria, subcategoria: y.subcategoria || null, revisar: !!y.revisar } }))
    const ok = await run(async () => {
      await atualizar('fin_lancamentos', l.id, { categoria, subcategoria, revisar: false })
      if (prox.length) await atualizarVarios('fin_lancamentos', prox.map((y) => y.id), { categoria, subcategoria })
    }, null)
    if (ok) { vibrar(12); notify(`${categoria}${subcategoria ? ` · ${subcategoria}` : ''}${prox.length ? ` (+${prox.length} parcela${prox.length > 1 ? 's' : ''})` : ''}`, 'ok', { rotulo: 'Desfazer', fn: () => run(async () => { for (const a of antes) await atualizar('fin_lancamentos', a.id, a.p) }, 'Desfeito.') }) }
  }
  const restaurar = (l) => run(() => atualizar('fin_lancamentos', l.id, { excluido_em: null }), 'Lançamento restaurado.')
  const grupos = useMemo(() => {
    if (modo === 'lista') return []
    const g = {}
    for (const l of rows) { const k = modo === 'fatura' ? `${l.competencia}|${l.conta}` : l.categoria || 'Sem categoria'; (g[k] = g[k] || { k, itens: [], gasto: 0, entrada: 0 }); g[k].itens.push(l); g[k].gasto += gasto(l); if (l.tipo === 'Receita') g[k].entrada += l.valor }
    return Object.values(g).sort((a, b) => (modo === 'fatura' ? b.k.localeCompare(a.k) : b.gasto - a.gasto))
  }, [rows, modo])
  const comps = [...F.comps].reverse()
  const cols = [
    { h: 'Descrição', r: (l) => <div className="cel-desc"><b>{l.descricao}</b><div className="muted">{l.categoria}{l.subcategoria ? ' · ' + l.subcategoria : ''}{l.parcela ? ` · ${l.parcela}` : ''}{l.competencia_manual ? ' · competência ajustada' : ''}</div></div> },
    { h: 'Compra', r: (l) => <>{dt(l.data)}<div className="muted">{ehCartao(l) ? `fatura ${nomeMes(l.competencia)}` : `comp. ${nomeMes(l.competencia)}`}</div></> },
    { h: 'Conta', r: (l) => <span className="muted">{l.conta}</span> },
    { h: 'De quem', r: (l) => natureza(l) === 'terceiro' ? <span className="fc-st gold">{l.pessoa}</span> : natureza(l) === 'neutro' ? <span className="fc-st muted">{l.tipo === 'Recebimento de terceiro' || l.categoria === 'Reembolso de pessoas' ? `de ${l.pessoa}` : 'neutro'}</span> : 'Seu' },
    { h: 'Valor', r: (l) => <b className={l.tipo === 'Receita' || l.tipo === 'Estorno' ? 'pos' : natureza(l) === 'neutro' ? 'muted' : ''}>{l.tipo === 'Receita' || l.tipo === 'Estorno' ? '+ ' : gasto(l) > 0 ? '− ' : ''}{brl(l.valor)}</b>, n: 1 },
    { h: '', r: (l) => lixo ? <button className="secondary small" onClick={(e) => { e.stopPropagation(); restaurar(l) }}>Restaurar</button> : l.revisar ? <Badge tone="warn">revisar</Badge> : null },
  ]
  return (
    <div className="fc-pagina">
      <div className="fc-cab">
        <div><div className="fc-eyebrow">Tudo o que entrou e saiu</div><h1>{lixo ? 'Lixeira' : 'Lançamentos'}</h1></div>
        <div className="fc-acoes">
          {acessoFin && nRevisar > 0 && <button className="secondary rev-abrir" onClick={() => setRevisao(true)}>Revisão rápida <span className="rev-n">{int(nRevisar)}</span></button>}
          <button className="secondary" disabled={lendo} onClick={() => arqRef.current?.click()}>{lendo ? 'Lendo o arquivo…' : 'Importar arquivo'}</button>
          <input ref={arqRef} type="file" hidden accept=".ofx,.xlsx,.xls,.csv" onChange={(e) => { const f0 = e.target.files[0]; e.target.value = ''; if (f0) lerArquivo(f0) }} />
          <button className="primary" onClick={onNovo}>+ Lançamento</button>
        </div>
      </div>
      <div className="lc-barra">
        <Deslizante className="lc-seg" role="group" aria-label="Mostrar">
          {[['', 'Tudo'], ['saidas', 'Saídas'], ['entradas', 'Entradas']].map(([k, l]) => <button key={k} className={!f.revisar && f.seg === k ? 'on' : ''} aria-pressed={!f.revisar && f.seg === k} onClick={() => setF({ ...f, seg: k, revisar: false })}>{l}</button>)}
          <button className={f.revisar ? 'on' : ''} aria-pressed={f.revisar} onClick={() => setF({ ...f, revisar: !f.revisar, seg: '' })}>A revisar · {int(nRevisar)}</button>
        </Deslizante>
        <label className="lc-busca"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
          <input value={f.texto} onChange={(e) => setF({ ...f, texto: e.target.value })} placeholder="Buscar descrição ou categoria" aria-label="Buscar" />
          {f.texto && <button className="lc-x" aria-label="Limpar busca" onClick={() => setF({ ...f, texto: '' })}>×</button>}</label>
        <div className="lc-contas">
        {[...new Set([...F.cartoes.filter((c) => c.ativo !== false).map((c) => c.conta), ...F.L.map((l) => l.conta)])].filter(Boolean).slice(0, 6).map((c) => (
          <button key={c} className={'lc-chip' + (f.conta === c ? ' on' : '')} aria-pressed={f.conta === c} onClick={() => setF({ ...f, conta: f.conta === c ? '' : c })}>{c.replace(' – ', ' ')}</button>))}
        <button className={'lc-chip' + (maisFiltros ? ' on' : '')} aria-expanded={maisFiltros} onClick={() => setMaisFiltros(!maisFiltros)}>Mais filtros{['comp', 'tipo', 'categoria', 'pessoa', 'natureza'].filter((k) => f[k]).length ? ` · ${['comp', 'tipo', 'categoria', 'pessoa', 'natureza'].filter((k) => f[k]).length}` : ''}</button>
        </div>
      </div>
      {maisFiltros && <div className="fc-filtros lc-mais">
        <Field label="Mês (competência)"><Select value={f.comp} onChange={(v) => setF({ ...f, comp: v || '' })} options={[{ v: '', l: 'Todos' }, ...comps.map((c) => ({ v: c, l: nomeMesLongo(c) }))]} /></Field>
        <Field label="Conta ou cartão"><Select value={f.conta} onChange={(v) => setF({ ...f, conta: v || '' })} options={[{ v: '', l: 'Todas' }, ...[...new Set(F.L.map((l) => l.conta))]]} /></Field>
        <Field label="Tipo"><Select value={f.tipo} onChange={(v) => setF({ ...f, tipo: v || '' })} options={[{ v: '', l: 'Todos' }, ...TIPOS]} /></Field>
        <Field label="Categoria"><Select value={f.categoria} onChange={(v) => setF({ ...f, categoria: v || '' })} options={[{ v: '', l: 'Todas' }, ...Object.keys(CATEGORIAS)]} /></Field>
        <Field label="Pessoa"><Select value={f.pessoa} onChange={(v) => setF({ ...f, pessoa: v || '' })} options={[{ v: '', l: 'Todas' }, ...F.pessoasLista]} /></Field>
        <Field label="De quem"><Select value={f.natureza} onChange={(v) => setF({ ...f, natureza: v || '' })} options={[{ v: '', l: 'Tudo' }, { v: 'pessoal', l: 'Seu' }, { v: 'terceiro', l: 'Terceiros' }, { v: 'neutro', l: 'Neutros (fatura, transferência…)' }]} /></Field>
      </div>}
      {(salvos.length > 0 || temFiltro) && <div className="fc-chips filtros-salvos" aria-label="Filtros salvos">
        {salvos.map((x) => <span key={x.nome} className="chip-salvo"><button className={JSON.stringify(x.f) === JSON.stringify(f) ? 'on' : ''} onClick={() => setF({ ...f, ...x.f })}>{x.nome}</button><button className="x" aria-label={`Apagar o filtro ${x.nome}`} title="Apagar filtro" onClick={() => gravarSalvos(salvos.filter((y) => y.nome !== x.nome))}>×</button></span>)}
        {temFiltro && <button className="ghost-chip" onClick={salvarFiltro}>+ Salvar este filtro</button>}
        {temFiltro && <button className="ghost-chip" onClick={() => setF(VAZIO)}>Limpar filtros</button>}
      </div>}
      <div className="fc-chips fc-modos">
        {[['lista', 'Lista'], ['fatura', 'Por fatura'], ['categoria', 'Por categoria']].map(([k, l]) => <button key={k} className={modo === k ? 'on' : ''} onClick={() => setModo(k)}>{l}</button>)}
        <span style={{ flex: 1 }} />
        <button className={lixo ? 'on' : ''} onClick={() => setLixo(!lixo)}>Lixeira ({F.lixeira.length})</button>
      </div>
      <section className="fc-card">
        <div className="fc-card-h"><h2>{int(rows.length)} lançamentos</h2>
          {modo === 'lista' && acessoFin && !lixo && rows.length > 0 && <button className="fc-link" onClick={() => setSel(sel.size ? new Set() : new Set(rows.slice(0, limite).map((l) => l.id)))}>{sel.size ? 'desmarcar todos' : 'selecionar todos'}</button>}<span className="muted">seus gastos {brl(rows.filter((l) => natureza(l) === 'pessoal').reduce((a, l) => a + gasto(l), 0))} · terceiros {brl(rows.filter((l) => natureza(l) === 'terceiro').reduce((a, l) => a + gasto(l), 0))} · entradas {brl(rows.filter((l) => l.tipo === 'Receita').reduce((a, l) => a + l.valor, 0))}</span></div>
        {modo === 'lista' ? <>
          {acessoFin && !lixo && rows.length > 0 && <DicaArrasto />}
          <ListaDias saiAoRevisar={f.revisar} revisado={revisado} pedirCategoria={setFolha} rows={rows.slice(0, limite)} hoje={hoje} lixo={lixo} restaurar={restaurar} abrir={setEdit} sel={sel} podeSel={acessoFin && !lixo}
            marcar={(l, e) => { const n = new Set(sel); const vis = rows.slice(0, limite)
              if (e && e.shiftKey && ultimoSel.current) { const a = vis.findIndex((x) => x.id === ultimoSel.current), b = vis.findIndex((x) => x.id === l.id); if (a >= 0 && b >= 0) vis.slice(Math.min(a, b), Math.max(a, b) + 1).forEach((x) => n.add(x.id)) }
              else if (n.has(l.id)) n.delete(l.id); else n.add(l.id)
              ultimoSel.current = l.id; setSel(n) }} />
          {rows.length > limite && <div className="actions mt"><button className="secondary" onClick={() => setLimite(limite + 300)}>Mostrar mais ({int(rows.length - limite)})</button></div>}
        </> : grupos.slice(0, 40).map((g) => (
          <details key={g.k} className="fc-grupo">
            <summary><b>{modo === 'fatura' ? `Fatura ${nomeMesLongo(g.k.split('|')[0])} · ${g.k.split('|')[1]}` : g.k}</b><span>{g.itens.length} itens · gastos {brl(g.gasto)}{g.entrada ? ` · entradas ${brl(g.entrada)}` : ''}</span></summary>
            <Table keyField="id" rows={g.itens} onRow={(l) => setEdit(l)} cols={cols} />
          </details>
        ))}
        {lixo && <p className="fc-nota">Nada é apagado de verdade: lançamentos excluídos ficam aqui e podem ser restaurados. Cada alteração fica registrada no histórico.</p>}
      </section>
      {sel.size > 0 && (() => {
        const itens = F.L.filter((l) => sel.has(l.id)); const tot = itens.reduce((a, l) => a + sinal(l) * l.valor, 0)
        const aplicar = async (patch, msg) => { if (await run(() => atualizarVarios('fin_lancamentos', [...sel], patch), msg)) { setSel(new Set()); setMassa({ categoria: '', subcategoria: '', pessoa: '' }) } }
        return <div className="lc-massa" role="region" aria-label="Ações nos selecionados">
          <b>{sel.size} selecionado{sel.size > 1 ? 's' : ''}</b><span className="muted">{tot < 0 ? '− ' : ''}{brl(Math.abs(tot))}</span>
          <select value={massa.categoria} onChange={(e) => setMassa({ ...massa, categoria: e.target.value, subcategoria: (CATEGORIAS[e.target.value] || [''])[0] })} aria-label="Categoria"><option value="">Categoria…</option>{Object.keys(CATEGORIAS).map((c) => <option key={c}>{c}</option>)}</select>
          {massa.categoria && <select value={massa.subcategoria} onChange={(e) => setMassa({ ...massa, subcategoria: e.target.value })} aria-label="Subcategoria">{(CATEGORIAS[massa.categoria] || []).map((c) => <option key={c}>{c}</option>)}</select>}
          <button className="primary small" disabled={!massa.categoria} onClick={() => aplicar({ categoria: massa.categoria, subcategoria: massa.subcategoria || null, revisar: false }, `Categoria ${massa.categoria} aplicada em ${sel.size} lançamento(s).`)}>Aplicar categoria</button>
          <select value={massa.pessoa} onChange={(e) => setMassa({ ...massa, pessoa: e.target.value })} aria-label="De quem"><option value="">De quem…</option>{[EU, ...F.pessoasLista.filter((p) => p !== EU)].map((p) => <option key={p} value={p}>{p === EU ? 'Pessoal (meu)' : `Terceiro · ${p}`}</option>)}</select>
          <button className="secondary small" disabled={!massa.pessoa} onClick={() => aplicar({ pessoa: massa.pessoa }, `${sel.size} lançamento(s) marcados como ${massa.pessoa === EU ? 'seus' : 'de ' + massa.pessoa}.`)}>Aplicar</button>
          {itens.some((l) => l.revisar) && <button className="secondary small" onClick={() => aplicar({ revisar: false }, 'Marcados como revisados.')}>Marcar revisado</button>}
          <button className="ghost small" onClick={() => setSel(new Set())}>Cancelar</button>
        </div>
      })()}
      {edit && <EditLanc l={edit} onClose={() => setEdit(null)} />}
      {folha && <FolhaCategoria l={folha} onFechar={() => setFolha(null)} onEscolher={(c, s) => categorizar(folha, c, s)} />}
      {revisao && <Revisao onFechar={() => setRevisao(false)} />}
      {imp && <Modal title={`Importar ${imp.nome}`} onClose={() => !etapa && setImp(null)} wide>
        <div className="form">
          <Field label="Conta"><Select value={imp.conta} onChange={(v) => setImp({ ...imp, conta: v })} options={[...new Set([...CONTAS, ...F.cartoes.map((c) => c.conta)])]} /></Field>
          <Field label="Mês da fatura" hint="Fatura Itaú já traz o mês. Nubank (.ofx): em branco, calcula pela regra do cartão. Extrato de conta: em branco."><Input type="month" value={imp.competencia} onChange={(v) => setImp({ ...imp, competencia: v })} /></Field>
        </div>
        <p className="note">{previa.length} linhas · <b>{previa.filter((l) => !l.duplicado).length} novas</b> · {previa.filter((l) => l.duplicado).length} já estavam no app (ignoradas) · {previa.filter((l) => l.substitui).length} substituem lançamentos feitos à mão · {previa.filter((l) => !l.duplicado && l.revisar).length} sem categoria (ficam “a revisar”).</p>
        <Table keyField="chave" rows={previa.slice(0, 80)} cols={[
          { h: 'Data', r: (l) => dt(l.data) }, { h: 'Descrição', r: (l) => <><b>{l.descricao}</b><div className="muted">{l.categoria} · {l.subcategoria} · fatura {nomeMes(l.competencia)}</div></> },
          { h: 'Tipo', r: (l) => l.tipo }, { h: 'Valor', r: (l) => brl(l.valor), n: 1 }, { h: '', r: (l) => l.duplicado ? <Badge>já existe</Badge> : l.substitui ? <Badge tone="gold">substitui manual</Badge> : <Badge tone="ok">novo</Badge> },
        ]} />
        <div className="modal-foot">{!etapa && <button className="ghost" onClick={() => setImp(null)}>Cancelar</button>}
          <button className={'primary imp-bt' + (etapa ? ' ' + etapa : '')} disabled={!previa.some((l) => !l.duplicado)} aria-disabled={!!etapa} aria-live="polite" onClick={importar}>
            <span className="imp-barra" aria-hidden="true" />
            <span className="imp-txt">{(() => { const q = previa.filter((l) => !l.duplicado).length; return etapa === 'gravando' ? `Gravando ${int(q)}…` : etapa === 'conferindo' ? 'Atualizando os números…' : etapa === 'pronto' ? `✓ ${int(q)} importado${q === 1 ? '' : 's'}` : `Importar ${int(q)} lançamento${q === 1 ? '' : 's'}` })()}</span>
          </button></div>
      </Modal>}
    </div>
  )
}

// Lista agrupada por dia (data da compra), com o total de cada dia. A fatura de cada compra aparece na linha.
function ListaDias({ rows, hoje, lixo, restaurar, abrir, sel, podeSel, marcar, revisado, pedirCategoria, saiAoRevisar }) {
  const { F } = useStore()
  if (!rows.length) return <p className="muted lc-vazio">Nenhum lançamento com esses filtros.</p>
  const dias = []
  for (const l of rows) { const u = dias[dias.length - 1]; if (u && u.d === l.data) u.itens.push(l); else dias.push({ d: l.data, itens: [l] }) }
  return <div className={'lc-lista' + (sel.size ? ' selecionando' : '')}>{dias.map((g) => {
    const tot = g.itens.reduce((a, l) => a + sinal(l) * l.valor, 0)
    return <div key={g.d} className="lc-dia">
      <div className="lc-dia-h"><span>{rotuloDia(g.d, hoje)}</span><span className={tot > 0 ? 'pos' : ''}>{tot > 0 ? '+' : tot < 0 ? '−' : ''}{brl(Math.abs(tot))}</span></div>
      {g.itens.map((l) => {
        const nat = natureza(l), entra = ENTRADAS.includes(l.tipo), on = sel.has(l.id)
        return <Arrastavel key={l.id} ativo={podeSel && !sel.size} l={l} revisado={revisado} pedirCategoria={pedirCategoria} sair={saiAoRevisar}>{(gesto) => <div className={'lc-linha arrasta' + (on ? ' on' : '') + (l.revisar ? ' pend' : '')} {...gesto} role="button" tabIndex={0} onClick={(e) => (sel.size && podeSel ? marcar(l, e) : abrir(l))} onKeyDown={(e) => { if (e.key === 'Enter') abrir(l); if (e.key === ' ' && podeSel) { e.preventDefault(); marcar(l, e) } }}>
          {podeSel && <span className="lc-sel" onClick={(e) => { e.stopPropagation(); marcar(l, e) }}><input type="checkbox" checked={on} readOnly tabIndex={-1} aria-label={`Selecionar ${l.descricao}`} /></span>}
          <CatIcone cat={l.categoria} />
          <span className="lc-meio"><b>{l.descricao || '—'}</b><small>{l.categoria}{l.subcategoria ? ` · ${l.subcategoria}` : ''} · {l.conta.replace(' – ', ' ')}{l.parcela ? ` · ${l.parcela}` : ''}{ehCartao(l) ? ` · fatura ${nomeMes(l.competencia)}` : ''}{l.competencia_manual ? ' · competência ajustada' : ''}</small></span>
          <span className="lc-selos">
            {nat === 'terceiro' && <span className="lc-selo gold">{l.pessoa}</span>}
            {nat === 'neutro' && <span className="lc-selo">{l.tipo === 'Recebimento de terceiro' || l.categoria === 'Reembolso de pessoas' ? `de ${l.pessoa}` : 'neutro'}</span>}
            {(l.recorrente_id || ehFixo(F, l)) && <span className="lc-selo">fixo</span>}
            {l.revisar && <span className="lc-selo warn">revisar</span>}
          </span>
          <b className={'lc-valor' + (entra ? ' pos' : nat === 'neutro' ? ' muted' : '')}>{entra ? '+' : gasto(l) > 0 ? '−' : ''}{brl(l.valor)}</b>
          {lixo && <button className="secondary small" onClick={(e) => { e.stopPropagation(); restaurar(l) }}>Restaurar</button>}
        </div>}</Arrastavel>
      })}
    </div>
  })}</div>
}

// Linha que arrasta: atrás dela aparece o que vai acontecer
function Arrastavel({ ativo, l, revisado, pedirCategoria, sair, children }) {
  const gesto = useArrasto({ dir: ativo && l.revisar ? { fn: () => revisado(l), sair } : null, esq: ativo ? { fn: () => pedirCategoria(l) } : null })
  return <div className="lc-desliza">
    {ativo && <div className="lc-atras" aria-hidden="true"><span className="d">✓ Revisado</span><span className="e">Categoria</span></div>}
    {children(ativo ? gesto : {})}
  </div>
}
// Explica o gesto uma vez só (some ao tocar em "Entendi"; fica guardado neste aparelho)
function DicaArrasto() {
  const [vista, setVista] = useState(() => { try { return localStorage.getItem('pysk-dica-arrasto') === '1' } catch (e) { return true } })
  if (vista) return null
  return <div className="lc-dica so-toque"><span>Arraste um lançamento: <b>→ revisado</b> · <b>← categoria</b></span><button type="button" className="fc-link" onClick={() => { setVista(true); try { localStorage.setItem('pysk-dica-arrasto', '1') } catch (e) { /* noop */ } }}>Entendi</button></div>
}

// ======================= Novo lançamento (calcula a fatura na hora) =======================
export function NovoLanc({ onClose, inicial }) {
  const { F, db, run } = useStore()
  const hoje = hojeISO()
  const [x, setX] = useState({ descricao: '', valor: '', data: hoje, conta: F.cartoes.find((c) => c.ativo !== false)?.conta || 'Itaú – cartão', tipo: 'Despesa', categoria: 'Alimentação', subcategoria: 'Restaurante', pessoa: EU, parcelas: 1, obs: '', manual: false, compManual: '', justificativa: '', destino: '', repete: false, tipoFixo: 'Assinatura', ...(inicial || {}) })
  const [novaP, setNovaP] = useState('')
  const set = (k, v) => setX((o) => ({ ...o, [k]: v }))
  const cartao = cartaoDaConta(F, x.conta)
  const ehCart = !!cartao || /cartão/i.test(x.conta)
  const nParc = ehCart && x.tipo === 'Despesa' ? Math.max(1, Number(x.parcelas) || 1) : 1
  const sug = useMemo(() => (x.descricao.length >= 3 ? classificar(x.descricao, F.regras) : {}), [x.descricao, F.regras])
  const ehDup = !!inicial && !inicial._auto && Object.keys(inicial).length > 0
  const duplicando = useRef(ehDup)   // ao duplicar, mantém a categoria do original (não reclassifica pela descrição)
  useEffect(() => { if (duplicando.current) { duplicando.current = false; return } if (sug.categoria) setX((o) => ({ ...o, categoria: sug.categoria, subcategoria: sug.subcategoria || o.subcategoria, pessoa: sug.pessoa || o.pessoa })) }, [sug.categoria, sug.subcategoria, sug.pessoa])
  const valido = x.descricao && Number(x.valor) > 0 && x.data && (!x.manual || (x.compManual && x.justificativa.trim().length >= 5)) && (x.tipo !== 'Recebimento de terceiro' || (x.pessoa && x.pessoa !== EU))
  const parcelas = valido || Number(x.valor) > 0 ? gerarParcelas({ data: x.data || hoje, valor: Number(x.valor) || 0, descricao: x.descricao || 'Compra', competencia_manual: x.manual && !!x.compManual, competencia: x.compManual }, nParc, cartao) : []
  const fat = cartao && x.data ? faturaDaCompra(cartao, x.data) : null
  const pessoas = [...new Set([EU, ...F.pessoasLista, x.pessoa, novaP].filter(Boolean))]
  const subs = CATEGORIAS[x.categoria] || []
  const terceiro = x.pessoa && x.pessoa !== EU && ['Despesa', 'Estorno'].includes(x.tipo)
  const salvar = async () => {
    const base = { data: x.data, conta: x.conta, tipo: x.tipo, categoria: x.tipo === 'Recebimento de terceiro' ? 'Reembolso de pessoas' : x.categoria, subcategoria: x.tipo === 'Recebimento de terceiro' ? 'Pix recebido' : x.subcategoria,
      descricao: x.descricao, valor: Number(x.valor), pessoa: x.pessoa || EU, origem: 'manual', revisar: false, obs: x.obs || null, competencia_manual: !!(x.manual && x.compManual), justificativa: x.manual ? x.justificativa : null, competencia: x.compManual }
    if (['Investimento', 'Resgate', 'Transferência'].includes(x.tipo) && x.destino) base.conta_destino = x.destino
    let recId = null
    if (x.repete && x.tipo === 'Despesa' && nParc === 1) { recId = proximoId(F.recorrentes, 'id', 'RC-', 3); base.recorrente_id = recId }
    const linhas = gerarParcelas(base, nParc, cartao)
    const ids = novoIdLanc(db.fin_lancamentos, linhas.length)
    const reg = linhas.map((l, i) => {
      const r = { ...l, id: ids[i] }
      if (!F.tem2) { delete r.vencimento; delete r.competencia_manual; delete r.justificativa; delete r.grupo; if (r.tipo === 'Recebimento de terceiro') r.tipo = 'Receita' }
      return r
    })
    const ok = await run(async () => {
      if (recId) await inserir('fin_recorrentes', { id: recId, descricao: x.descricao, tipo: x.tipoFixo, palavra: String(x.descricao).toUpperCase().split(/\s+/)[0], valor: Number(x.valor), dia: Number(x.data.slice(8, 10)), conta: x.conta, categoria: base.categoria, subcategoria: base.subcategoria, pessoa: x.pessoa || EU, inicio: linhas[0].competencia, historico: [], ativo: true })
      await inserir('fin_lancamentos', reg)
    }, recId ? `Salvo e cadastrado em Fixos: ${x.descricao} vai aparecer nos próximos meses até você cancelar.` : nParc > 1 ? `Compra salva em ${nParc} parcelas, uma em cada fatura.` : 'Lançamento salvo.')
    if (ok) onClose()
  }
  return (
    <Modal title={ehDup ? 'Duplicar lançamento' : 'Novo lançamento'} onClose={onClose} wide>
      {ehDup && <p className="note" style={{ marginTop: 0 }}>Cópia do lançamento original com a data de hoje. Confira e ajuste o que precisar antes de salvar.</p>}
      <div className="fc-novo">
        <label className={'lc-valor-hero' + (ENTRADAS.includes(x.tipo) ? ' entra' : '')}><span className="lc-vh-l">{ENTRADAS.includes(x.tipo) ? 'Quanto entrou' : 'Quanto foi'}{nParc > 1 ? ' (valor total)' : ''}</span>
          <span className="lc-vh-v"><span>R$</span><input type="number" step="0.01" min="0" inputMode="decimal" value={x.valor} onChange={(e) => set('valor', e.target.value)} placeholder="0,00" autoFocus aria-label="Valor (R$)" /></span></label>
        <div className="lc-tipos" role="group" aria-label="Tipo rápido">{[['Despesa', 'Saída'], ['Receita', 'Entrada'], ['Recebimento de terceiro', 'Alguém me pagou']].map(([t, l]) => <button type="button" key={t} className={x.tipo === t ? 'on' : ''} onClick={() => set('tipo', t)}>{l}</button>)}</div>
        <div className="form">
          <Field label="Descrição" span={2}><Input value={x.descricao} onChange={(v) => set('descricao', v)} placeholder="ex.: Mercado, Uber, Jaqueta…" /></Field>
          <Field label="Data da compra"><Input type="date" value={x.data} onChange={(v) => set('data', v)} /></Field>
          <Field label="Tipo"><Select value={x.tipo} onChange={(v) => set('tipo', v)} options={TIPOS.filter((t) => t !== 'Pagamento de fatura')} /></Field>
          <Field label="Cartão ou conta"><Select value={x.conta} onChange={(v) => set('conta', v)} options={[...new Set([...F.cartoes.filter((c) => c.ativo !== false).map((c) => c.conta), ...CONTAS])]} /></Field>
          {x.tipo !== 'Recebimento de terceiro' && <>
            <Field label="Categoria"><Select value={x.categoria} onChange={(v) => setX({ ...x, categoria: v, subcategoria: (CATEGORIAS[v] || [''])[0] })} options={Object.keys(CATEGORIAS)} /></Field>
            <Field label="Subcategoria"><Select value={x.subcategoria} onChange={(v) => set('subcategoria', v)} options={[...new Set([...subs, x.subcategoria].filter(Boolean))]} /></Field>
          </>}
          <Field label={x.tipo === 'Recebimento de terceiro' ? 'Quem te pagou' : 'De quem é o gasto'} hint={terceiro ? 'Não entra como despesa sua: vira valor a receber em Terceiros.' : x.tipo === 'Recebimento de terceiro' ? 'Não entra como receita: abate o que a pessoa deve.' : 'Pessoal: conta como despesa sua.'}>
            <Select value={x.pessoa} onChange={async (v) => { if (v === '__nova') { const nome = await perguntar('Nome da pessoa', { titulo: 'Outra pessoa', dica: 'Ex.: Maria' }); if (nome) { setNovaP(nome); set('pessoa', nome) } } else set('pessoa', v) }}
              options={[...pessoas.map((p) => ({ v: p, l: p === EU ? 'Pessoal (meu)' : `Terceiro · ${p}` })), { v: '__nova', l: '+ Outra pessoa…' }]} />
          </Field>
          {ehCart && x.tipo === 'Despesa' && <Field label="Parcelas"><Select value={String(x.parcelas)} onChange={(v) => set('parcelas', Number(v))} options={Array.from({ length: 24 }, (_, i) => ({ v: String(i + 1), l: i ? `${i + 1}x` : 'À vista' }))} /></Field>}
          {['Investimento', 'Resgate', 'Transferência'].includes(x.tipo) && F.tem3 && <Field label="Entra em" hint="O dinheiro sai da conta acima e entra nesta. Não é gasto nem receita."><Select value={x.destino} onChange={(v) => set('destino', v)} options={[{ v: '', l: 'Escolha…' }, ...F.contas.map((c) => c.nome).filter((c) => c !== x.conta)]} /></Field>}
          <Field label="Observação" span={2}><Input value={x.obs} onChange={(v) => set('obs', v)} /></Field>
        </div>
        {x.tipo === 'Despesa' && nParc === 1 && F.tem3 && <label className="chk"><input type="checkbox" checked={x.repete} onChange={(e) => set('repete', e.target.checked)} /> Repete todo mês (assinatura ou conta fixa): o app prevê nos próximos meses até eu cancelar</label>}
        {x.repete && <div className="form"><Field label="É uma"><Select value={x.tipoFixo} onChange={(v) => set('tipoFixo', v)} options={['Assinatura', 'Conta fixa']} /></Field></div>}
        <label className="chk"><input type="checkbox" checked={x.manual} onChange={(e) => set('manual', e.target.checked)} /> Ajustar a competência manualmente</label>
        {x.manual && <div className="form">
          <Field label="Competência (mês da fatura)"><Input type="month" value={x.compManual} onChange={(v) => set('compManual', v)} /></Field>
          <Field label="Justificativa (obrigatória)"><Input value={x.justificativa} onChange={(v) => set('justificativa', v)} placeholder="ex.: banco lançou na fatura seguinte" /></Field>
        </div>}
      </div>
      <div className="fc-calc">
        <div className="fc-calc-l">O app calculou sozinho</div>
        <div className="fc-calc-g">
          <div><small>{ehCart ? 'Entra na fatura de' : 'Competência'}</small><b>{parcelas[0] ? nomeMesLongo(parcelas[0].competencia) : '—'}</b></div>
          <div><small>{ehCart ? 'Vencimento' : 'Data'}</small><b>{parcelas[0] ? dt(parcelas[0].vencimento) : '—'}</b></div>
          <div><small>Valor de cada parcela</small><b>{parcelas.length > 1 ? `${parcelas.length}x ${brl(parcelas[1].valor)}` : brl(Number(x.valor) || 0)}</b></div>
          <div><small>Conta como</small><b>{x.tipo === 'Recebimento de terceiro' ? 'Recebimento (neutro)' : terceiro ? 'Gasto de terceiro' : x.tipo === 'Despesa' ? 'Despesa sua' : x.tipo}</b></div>
        </div>
        {fat && !x.manual && <p>{fat.motivo}</p>}
        {x.manual && x.compManual && <p>Competência ajustada à mão para {nomeMesLongo(x.compManual)}. Fica registrado com a justificativa.</p>}
        {parcelas.length > 1 && <div className="fc-calc-parc">{parcelas.map((p) => <div key={p.parcela}><span>{p.parcela}</span><span>fatura {nomeMes(p.competencia)} · vence {dt(p.vencimento)}</span><b>{brl(p.valor)}</b></div>)}</div>}
      </div>
      <div className="modal-foot"><button className="ghost" onClick={onClose}>Cancelar</button><button className="primary" disabled={!valido} onClick={salvar}>Salvar{parcelas.length > 1 ? ` ${parcelas.length} parcelas` : ''}</button></div>
    </Modal>
  )
}

// ======================= Editar lançamento =======================
export function EditLanc({ l, onClose }) {
  const { F, db, run, acesso, notify } = useStore()
  const [x, setX] = useState({ ...l })
  const [todos, setTodos] = useState(false)
  const proximas = useMemo(() => proximasParcelas(F.L, l), [F.L, l])   // próximas parcelas desta compra em outras faturas
  const [nasProximas, setNasProximas] = useState(true)
  const [hist, setHist] = useState(null)
  const [dup, setDup] = useState(false)
  const parecidos = useMemo(() => {
    const base = String(l.descricao || '').toUpperCase().replace(/\s+\d{2}\/\d{2}$/, '').replace(/\s+-\s+(PARCELA.*|\d+\/\d+)$/, '').slice(0, 18).trim()
    return base.length >= 4 ? F.L.filter((y) => y.id !== l.id && String(y.descricao || '').toUpperCase().includes(base)) : []
  }, [F, l])
  const doGrupo = l.grupo ? F.L.filter((y) => y.grupo === l.grupo && y.id !== l.id) : []
  const subs = CATEGORIAS[x.categoria] || []
  const mudouComp = x.competencia !== l.competencia
  const salvar = async () => {
    if (mudouComp && !(x.justificativa || '').trim()) { await avisar('Mudou a competência: escreva uma justificativa.'); return }
    const patch = { data: x.data, competencia: x.competencia, conta: x.conta, tipo: x.tipo, categoria: x.categoria, subcategoria: x.subcategoria, descricao: x.descricao, valor: Number(x.valor), pessoa: x.pessoa || EU, parcela: x.parcela || null, obs: x.obs || null, revisar: false }
    if (F.tem2) { if (mudouComp) { patch.competencia_manual = true; patch.justificativa = x.justificativa } if (x.status_terceiro !== l.status_terceiro) patch.status_terceiro = x.status_terceiro || null }
    const difere = (y) => y.categoria !== patch.categoria || (y.pessoa || EU) !== patch.pessoa || (y.subcategoria || '') !== (patch.subcategoria || '')
    const vaiProximas = nasProximas && proximas.some(difere)
    const ok = await run(async () => {
      await atualizar('fin_lancamentos', l.id, patch)
      if (vaiProximas) await atualizarVarios('fin_lancamentos', proximas.map((y) => y.id), { categoria: patch.categoria, subcategoria: patch.subcategoria, pessoa: patch.pessoa })
      if (doGrupo.length && (patch.categoria !== l.categoria || patch.pessoa !== l.pessoa || patch.subcategoria !== l.subcategoria)) await atualizarVarios('fin_lancamentos', doGrupo.map((y) => y.id), { categoria: patch.categoria, subcategoria: patch.subcategoria, pessoa: patch.pessoa })
      if (todos && parecidos.length) {
        await atualizarVarios('fin_lancamentos', parecidos.map((y) => y.id), { categoria: patch.categoria, subcategoria: patch.subcategoria, ...(ehCartao(l) ? { pessoa: patch.pessoa } : {}), revisar: false })
        const palavra = String(l.descricao || '').toUpperCase().replace(/\s+\d{2}\/\d{2}$/, '').replace(/\s+-\s+(PARCELA.*|\d+\/\d+)$/, '').slice(0, 18).trim()
        await inserir('fin_regras', { id: proximoId(db.fin_regras || [], 'id', 'RG-'), palavra, categoria: patch.categoria, subcategoria: patch.subcategoria, pessoa: ehCartao(l) && patch.pessoa !== EU ? patch.pessoa : null })
      }
    }, todos && parecidos.length ? `Salvo. ${parecidos.length + 1} lançamentos atualizados e a regra vale para as próximas importações.` : vaiProximas ? (proximas.length === 1 ? 'Salvo. A próxima parcela desta compra também foi atualizada.' : `Salvo. As próximas ${proximas.length} parcelas desta compra também foram atualizadas.`) : doGrupo.length ? 'Salvo (as outras parcelas da compra também foram atualizadas).' : 'Alterações salvas.')
    if (ok) onClose()
  }
  const excluir = async (grupo) => {
    const ids = grupo ? [l.id, ...doGrupo.map((y) => y.id)] : [l.id]
    if (!(await confirmar(grupo ? `Mover as ${ids.length} parcelas desta compra para a lixeira?` : 'Mover este lançamento para a lixeira? Dá para restaurar depois.', { perigo: true, ok: 'Mover para a lixeira' }))) return
    const ok = await run(async () => {
      if (F.tem2) await atualizarVarios('fin_lancamentos', ids, { excluido_em: new Date().toISOString() })
      else for (const id of ids) await excluirDb('fin_lancamentos', id)
    }, F.tem2 ? null : 'Lançamento excluído.')
    if (ok && F.tem2) notify(ids.length > 1 ? `${ids.length} parcelas movidas para a lixeira.` : 'Movido para a lixeira.', 'ok', { rotulo: 'Desfazer', fn: () => run(() => atualizarVarios('fin_lancamentos', ids, { excluido_em: null }), ids.length > 1 ? 'Parcelas restauradas.' : 'Lançamento restaurado.') })
    if (ok) onClose()
  }
  const verHist = async () => setHist(await historicoDe(l.id))
  const [novaP, setNovaP] = useState('')
  const pessoas = [...new Set([...F.pessoasLista, EU, x.pessoa, novaP].filter(Boolean))]
  const terc = natureza(x) === 'terceiro'
  if (dup) return <NovoLanc onClose={onClose} inicial={{ descricao: String(l.descricao || '').replace(/\s+-\s+parcela\s+\d+\s+de\s+\d+$/i, ''), valor: String(l.valor ?? ''), conta: l.conta, tipo: l.tipo, categoria: l.categoria, subcategoria: l.subcategoria || '', pessoa: l.pessoa || EU, obs: l.obs || '', destino: l.conta_destino || '' }} />
  return (
    <Modal title="Lançamento" onClose={onClose}>
      <div className="form">
        <Field label="Descrição" span={2}><Input value={x.descricao} onChange={(v) => setX({ ...x, descricao: v })} /></Field>
        <Field label="Valor (R$)"><Input type="number" step="0.01" value={x.valor} onChange={(v) => setX({ ...x, valor: v })} /></Field>
        <Field label="Data da compra"><Input type="date" value={x.data} onChange={(v) => setX({ ...x, data: v })} /></Field>
        <Field label="Tipo"><Select value={x.tipo} onChange={(v) => setX({ ...x, tipo: v })} options={F.tem2 ? TIPOS : TIPOS.filter((t) => t !== 'Recebimento de terceiro')} /></Field>
        <Field label="Conta / cartão"><Select value={x.conta} onChange={(v) => setX({ ...x, conta: v })} options={[...new Set([...CONTAS, ...F.cartoes.map((c) => c.conta), x.conta])]} /></Field>
        <Field label="Categoria"><Select value={x.categoria} onChange={(v) => setX({ ...x, categoria: v, subcategoria: (CATEGORIAS[v] || [''])[0] })} options={[...new Set([...Object.keys(CATEGORIAS), x.categoria].filter(Boolean))]} /></Field>
        <Field label="Subcategoria"><Select value={x.subcategoria} onChange={(v) => setX({ ...x, subcategoria: v })} options={[...new Set([...subs, x.subcategoria].filter(Boolean))]} /></Field>
        <Field label="De quem" hint={ehCartao(x) ? 'Quem fez a compra no seu cartão.' : 'Para Pix recebido de alguém que te deve.'}><Select value={x.pessoa || EU} onChange={async (v) => { if (v === '__nova') { const nome = await perguntar('Nome da pessoa', { titulo: 'Outra pessoa', dica: 'Ex.: Maria' }); if (nome) { setNovaP(nome); setX((y) => ({ ...y, pessoa: nome })) } } else setX({ ...x, pessoa: v }) }} options={[...pessoas.map((p) => ({ v: p, l: p === EU ? 'Pessoal (meu)' : p })), { v: '__nova', l: '+ Outra pessoa…' }]} /></Field>
        <Field label="Competência (mês da fatura)"><Input type="month" value={x.competencia} onChange={(v) => setX({ ...x, competencia: v })} /></Field>
        {mudouComp && <Field label="Justificativa da mudança" span={2}><Input value={x.justificativa} onChange={(v) => setX({ ...x, justificativa: v })} /></Field>}
        <Field label="Parcela" hint="ex.: 2/6"><Input value={x.parcela} onChange={(v) => setX({ ...x, parcela: v })} /></Field>
        {terc && F.tem2 && <Field label="Situação (terceiro)" hint="Deixe automático: o app calcula pelo que a pessoa pagou."><Select value={x.status_terceiro || ''} onChange={(v) => setX({ ...x, status_terceiro: v || null })} options={[{ v: '', l: 'Automático' }, { v: 'Conciliado', l: 'Conciliado (histórico acertado)' }, { v: 'Cancelado', l: 'Cancelado' }]} /></Field>}
        <Field label="Observação" span={2}><Input value={x.obs} onChange={(v) => setX({ ...x, obs: v })} /></Field>
      </div>
      {l.competencia_manual && <p className="note">Competência ajustada à mão{l.justificativa ? `: “${l.justificativa}”` : ''}.</p>}
      {doGrupo.length > 0 && <p className="note">Faz parte de uma compra em {doGrupo.length + 1} parcelas. Categoria e pessoa mudam em todas.</p>}
      {proximas.length > 0 && acesso.fin && <label className="chk" style={{ marginTop: 8 }}><input type="checkbox" checked={nasProximas} onChange={(e) => setNasProximas(e.target.checked)} /> Aplicar categoria e pessoa também {proximas.length === 1 ? 'à próxima parcela' : `às próximas ${proximas.length} parcelas`} desta compra ({proximas.map((y) => `${y.parcela} em ${nomeMes(y.competencia)}`).join(', ')}){proximas.some((y) => (y.pessoa || EU) !== (x.pessoa || EU)) ? ' — hoje estão diferentes' : ''}</label>}
      {parecidos.length > 0 && acesso.fin && <label className="chk" style={{ marginTop: 8 }}><input type="checkbox" checked={todos} onChange={(e) => setTodos(e.target.checked)} /> Aplicar categoria{ehCartao(l) ? ' e pessoa' : ''} também aos {parecidos.length} parecidos e às próximas importações</label>}
      {hist && <div className="fc-hist">{hist.length ? hist.map((h) => <div key={h.id}><b>{h.acao}</b> · {new Date(h.em).toLocaleString('pt-BR')} · {h.usuario}{h.antes && h.depois ? ` · ${Object.keys(h.depois).filter((k) => !['atualizado_em'].includes(k) && JSON.stringify(h.antes[k]) !== JSON.stringify(h.depois[k])).map((k) => `${k}: ${h.antes[k] ?? '—'} → ${h.depois[k] ?? '—'}`).join('; ')}` : ''}</div>) : <span className="muted">Sem alterações registradas.</span>}</div>}
      <div className="modal-foot">
        {acesso.fin && <button className="danger" onClick={() => excluir(false)}>Excluir</button>}
        {acesso.fin && doGrupo.length > 0 && <button className="danger" onClick={() => excluir(true)}>Excluir todas as parcelas</button>}
        {F.tem2 && <button className="ghost" onClick={verHist}>Histórico</button>}
        {acesso.fin && l.tipo !== 'Pagamento de fatura' && !l.excluido_em && <button className="ghost" onClick={() => setDup(true)} title="Criar um lançamento novo igual a este, com a data de hoje">Duplicar</button>}
        <span style={{ flex: 1 }} />
        <button className="ghost" onClick={onClose}>Cancelar</button>
        {acesso.fin && <button className="primary" disabled={!x.descricao || !(Number(x.valor) > 0)} onClick={salvar}>Salvar</button>}
      </div>
    </Modal>
  )
}
