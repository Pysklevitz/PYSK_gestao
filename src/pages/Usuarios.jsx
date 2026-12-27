import React, { useEffect, useMemo, useState } from 'react'
import { Page, Card, Table, Modal, Field, Input, Select, Badge, useStore, confirmar } from '../components/ui.jsx'
import { supabase, MODO } from '../lib/db.js'

const PAPEL = { admin: 'Administrador', operador: 'Operador (edita)', leitura: 'Só leitura', sem_acesso: 'Sem acesso' }
const FIN = { total: 'Finanças completas', cartoes: 'Só cartões', nenhum: 'Sem acesso' }
import { NAV_PERF, NAV_FIN, NAV_PE } from '../telas.js'

// Modelos prontos para cadastrar mais rápido
const MODELOS = [
  { k: 'cartoes', l: 'Só cartões', d: 'vê só as compras dos cartões (ex.: Lari)', papel: 'sem_acesso', financas: 'cartoes' },
  { k: 'loja', l: 'Ajuda na loja', d: 'lança vendas, clientes, estoque e produção', papel: 'operador', financas: 'nenhum' },
  { k: 'leitura', l: 'Só olhar', d: 'vê os números da PYSK sem alterar nada', papel: 'leitura', financas: 'nenhum' },
  { k: 'admin', l: 'Sócio(a)', d: 'tudo da PYSK, inclusive usuários', papel: 'admin', financas: 'nenhum' },
]
// O que cada acesso libera (resumo para você conferir antes de salvar)
function telasDe(papel, financas) {
  const t = []
  if (['admin', 'operador', 'leitura'].includes(papel)) t.push(['Perfumes', 'Início, Painel, Vendas, Clientes, Produtos, Estoque, Produção, Simulador, Caixa, Compras e Relatórios' + (papel === 'leitura' ? ' (só leitura)' : '')])
  if (financas === 'total') t.push(['Finanças', 'todas as telas'])
  else if (financas === 'cartoes') t.push(['Finanças', 'só Cartões (compras e faturas)'])
  if (papel === 'admin') t.push(['Administração', 'Configurações e Usuários'])
  else if (['operador', 'leitura'].includes(papel)) t.push(['Administração', 'Configurações'])
  return t
}
const LINK_APP = () => window.location.origin + window.location.pathname
const mensagemAcesso = (nome, email) => `Oi${nome && !nome.includes('@') ? ' ' + nome.split(' ')[0] : ''}! Liberei seu acesso ao PYSK Gestão.\n\n1) Abra: ${LINK_APP()}\n2) Toque em “Primeiro acesso? Criar conta”\n3) Use este e-mail: ${email}\n4) Crie a sua senha (é só sua, não me mande).\n\nNo celular, dá para adicionar à tela inicial pelo menu do navegador.`
function ComoAcessar({ pessoas }) {
  const { notify } = useStore()
  if (!pessoas.length) return null
  return <div className="usu-acesso">
    <div className="fc-sub">Como acessar: envie para cada pessoa</div>
    {pessoas.map((x) => { const m = mensagemAcesso(x.nome, x.email); return <div key={x.email} className="usu-msg">
      <b>{x.nome && !x.nome.includes('@') ? x.nome : x.email}</b>
      <div className="usu-msg-b">
        <button className="secondary small" onClick={() => { navigator.clipboard?.writeText(m).then(() => notify('Mensagem copiada.'), () => notify('Não consegui copiar. Selecione o texto e copie.', 'erro')) }}>Copiar mensagem</button>
        <a className="usu-wa" href={`https://wa.me/?text=${encodeURIComponent(m)}`} target="_blank" rel="noreferrer">Enviar no WhatsApp</a>
      </div>
    </div> })}
  </div>
}
const quando = (iso) => (iso ? new Date(iso).toLocaleDateString('pt-BR') : null)

// Telas que o grupo permite, por espaço: [[nome do espaço, [[rota, nome], ...]], ...]
function telasDoGrupo(papel, financas) {
  const pysk = ['admin', 'operador', 'leitura'].includes(papel)
  const g = []
  if (pysk) g.push(['Perfumes', NAV_PERF])
  if (financas === 'total') g.push(['Finanças', NAV_FIN]); else if (financas === 'cartoes') g.push(['Finanças', NAV_FIN.filter((x) => x[3] === 'c')])
  const adm = NAV_PE.filter((x) => (x[3] === 'a' ? papel === 'admin' : pysk))
  if (adm.length) g.push(['Administração', adm])
  return g.map(([n, l]) => [n, l.map(([to, nome]) => [to, nome])])
}
const nomeEspaco = (n, to) => (to === '/financas/visao' ? 'Início (Finanças)' : to === '/' ? 'Início (Perfumes)' : n)
// Escolher tela por tela. valor = null (todas do grupo) ou lista de rotas.
function EscolherTelas({ papel, financas, valor, onChange, travado }) {
  const grupos = telasDoGrupo(papel, financas)
  const todas = grupos.flatMap(([, l]) => l.map((x) => x[0]))
  if (!todas.length) return null
  const sel = valor ? new Set(valor.filter((t) => todas.includes(t))) : null
  const mudar = (set) => onChange(set.size === 0 || set.size === todas.length ? (set.size === 0 ? [] : null) : [...set])
  return <div className="usu-escolha">
    <div className="usu-escolha-modo" role="radiogroup" aria-label="Telas">
      <label><input type="radio" checked={!sel} disabled={travado} onChange={() => onChange(null)} /> Todas as telas do grupo</label>
      <label><input type="radio" checked={!!sel} disabled={travado} onChange={() => onChange(todas)} /> Escolher tela por tela</label>
    </div>
    {sel && grupos.map(([n, l]) => <div key={n} className="usu-grupo">
      <div className="usu-grupo-h"><b>{n}</b>
        <button type="button" className="fc-link" onClick={() => { const s2 = new Set(sel); const tudo = l.every(([to]) => s2.has(to)); l.forEach(([to]) => (tudo ? s2.delete(to) : s2.add(to))); mudar(s2) }}>{l.every(([to]) => sel.has(to)) ? 'desmarcar todas' : 'marcar todas'}</button></div>
      <div className="usu-telas-grade">{l.map(([to, nome]) => <label key={to} className={sel.has(to) ? 'on' : ''}><input type="checkbox" checked={sel.has(to)} onChange={() => { const s2 = new Set(sel); s2.has(to) ? s2.delete(to) : s2.add(to); mudar(s2) }} />{nome === 'Início' ? nomeEspaco(n, to) : nome}</label>)}</div>
    </div>)}
    {sel && sel.size === 0 && <p className="note" style={{ color: 'var(--bad)' }}>Marque pelo menos uma tela.</p>}
  </div>
}
// Lista completa do grupo = null (assim telas novas do grupo aparecem sozinhas)
function normTelas(x) { if (!Array.isArray(x.telas) || !x.telas.length) return null; const todas = telasDoGrupo(x.papel, x.financas).flatMap(([, l]) => l.map((y) => y[0])); const t = x.telas.filter((y) => todas.includes(y)); return t.length && t.length < todas.length ? t : null }
// Telas que ficam de fato liberadas (grupo + escolha)
function liberadas(x) { const g = telasDoGrupo(x.papel, x.financas); const esc = Array.isArray(x.telas) && x.telas.length ? new Set(x.telas) : null; return g.map(([n, l]) => [n, l.filter(([to]) => !esc || esc.has(to))]).filter(([, l]) => l.length) }

function TelasLiberadas({ papel, financas, telas }) {
  const esc = Array.isArray(telas) && telas.length
  const t = esc ? liberadas({ papel, financas, telas }).map(([n, l]) => [n, l.map(([to, nome]) => (nome === 'Início' ? nomeEspaco(n, to) : nome)).join(', ')]) : telasDe(papel, financas)
  return <div className="usu-telas"><div className="fc-sub">O que essa pessoa vê</div>
    {t.length ? t.map(([a, b]) => <div key={a}><b>{a}</b><span>{b}</span></div>) : <div><span>Nada: entra no app mas não vê nenhuma tela até você liberar.</span></div>}</div>
}

export default function Usuarios() {
  const { notify, perfil } = useStore()
  const [perfis, setPerfis] = useState([])
  const [convites, setConvites] = useState([])
  const [busca, setBusca] = useState('')
  const [fPapel, setFPapel] = useState('')
  const [novo, setNovo] = useState(null)
  const [ed, setEd] = useState(null)
  const suportaTelas = perfis.length > 0 && 'telas' in perfis[0]   // a migração de 27/12 cria a coluna
  const carregar = async () => {
    if (MODO === 'local') return
    const [a, b] = await Promise.all([supabase.from('perfis').select('*').order('nome'), supabase.from('convites').select('*').order('criado_em')])
    if (a.error || b.error) return notify('Rode a migracao_2026-12-22.sql no Supabase para usar esta tela. ' + (a.error || b.error).message, 'erro')
    setPerfis(a.data); setConvites(b.data)
  }
  useEffect(() => { carregar() }, [])
  const linhas = useMemo(() => [
    ...perfis.map((p) => ({ ...p, chave: p.id, situacao: !p.ativo ? 'Bloqueado' : 'Ativo' })),
    ...convites.map((c) => ({ ...c, chave: 'c:' + c.email, situacao: 'Aguardando 1º acesso', convite: true, ativo: true })),
  ].filter((x) => (!fPapel || x.papel === fPapel) && (!busca || `${x.nome} ${x.email}`.toLowerCase().includes(busca.toLowerCase()))), [perfis, convites, busca, fPapel])
  const conta = (k) => [...perfis, ...convites].filter((x) => x.papel === k).length
  const salvarNovo = async () => {
    const lista = novo.texto.split(/\n/).map((s) => s.trim()).filter(Boolean).map((s) => {
      const email = (s.match(/[\w.+-]+@[\w-]+\.[\w.-]+/) || [])[0]; const nome = s.replace(email || '', '').replace(/[\t;,]+/g, ' ').trim()
      return email && { email: email.toLowerCase(), nome: nome || email, papel: novo.papel, financas: novo.financas, ...(suportaTelas ? { telas: normTelas(novo) } : {}) }
    }).filter(Boolean)
    if (!lista.length) return notify('Coloque pelo menos um e-mail.', 'erro')
    const ja = new Set(perfis.map((p) => (p.email || '').toLowerCase()))
    const { error } = await supabase.from('convites').upsert(lista.filter((x) => !ja.has(x.email)))
    if (error) return notify(error.message, 'erro')
    for (const x of lista.filter((x) => ja.has(x.email))) await supabase.from('perfis').update({ papel: x.papel, financas: x.financas, ...(suportaTelas ? { telas: x.telas ?? null } : {}) }).eq('email', x.email)
    notify(`${lista.length} pessoa(s) cadastrada(s).`); setNovo({ ...novo, feitos: lista }); carregar()
  }
  const salvarEd = async () => {
    const patch = { nome: ed.nome, papel: ed.papel, financas: ed.financas, ...(suportaTelas ? { telas: normTelas(ed) } : {}) }
    const r = ed.convite ? await supabase.from('convites').update(patch).eq('email', ed.email) : await supabase.from('perfis').update({ ...patch, ativo: ed.ativo }).eq('id', ed.id)
    if (r.error) return notify(r.error.message, 'erro')
    notify('Usuário atualizado.'); setEd(null); carregar()
  }
  const remover = async () => {
    if (!(await confirmar(ed.convite ? `Cancelar o convite de ${ed.email}?` : `Tirar todo o acesso de ${ed.nome}? A conta continua existindo, mas não vê mais nada.`, { perigo: true, ok: ed.convite ? 'Cancelar convite' : 'Tirar acesso', cancelar: 'Voltar' }))) return
    const r = ed.convite ? await supabase.from('convites').delete().eq('email', ed.email) : await supabase.from('perfis').update({ papel: 'sem_acesso', financas: 'nenhum', ativo: false }).eq('id', ed.id)
    if (r.error) return notify(r.error.message, 'erro')
    notify('Feito.'); setEd(null); carregar()
  }
  if (MODO === 'local') return <Page title="Usuários"><Card><p style={{ margin: 0 }}>No modo local não há usuários. Conecte o Supabase para cadastrar quem pode acessar.</p></Card></Page>
  return (
    <Page title="Usuários do app" sub="Cadastre quem pode acessar e o que cada pessoa vê. Ela cria a própria senha no primeiro acesso."
      actions={<button className="primary" onClick={() => setNovo({ texto: '', papel: 'sem_acesso', financas: 'cartoes' })}>+ Adicionar usuários</button>}>
      <Card title={`Cadastrados (${perfis.length + convites.length})`} right={<Input value={busca} onChange={setBusca} placeholder="Buscar por nome ou e-mail" />}>
        <div className="chips">
          <button className={!fPapel ? 'chip on' : 'chip'} onClick={() => setFPapel('')}>Todos <b>{perfis.length + convites.length}</b></button>
          {Object.entries(PAPEL).map(([k, l]) => <button key={k} className={fPapel === k ? 'chip on' : 'chip'} onClick={() => setFPapel(k)}>{l.replace(' (edita)', '')} <b>{conta(k)}</b></button>)}
        </div>
        <Table keyField="chave" rows={linhas} cols={[
          { h: 'Nome', r: (x) => <><b>{x.nome}</b>{x.id === perfil?.id && <Badge tone="ok">você</Badge>}</> },
          { h: 'E-mail', k: 'email' },
          { h: 'PYSK (perfumes)', r: (x) => PAPEL[x.papel] || x.papel },
          { h: 'Finanças', r: (x) => FIN[x.financas] || '—' },
          ...(suportaTelas ? [{ h: 'Telas', r: (x) => { const n = liberadas(x).reduce((a, [, l]) => a + l.length, 0); return Array.isArray(x.telas) && x.telas.length ? `${n} escolhida(s)` : n ? `todas do grupo (${n})` : 'nenhuma' } }] : []),
          { h: 'Situação', r: (x) => <><Badge tone={x.convite ? 'warn' : x.ativo ? 'ok' : 'bad'}>{x.situacao}</Badge>{x.ultimo_acesso && <div className="muted">último acesso {quando(x.ultimo_acesso)}</div>}</> },
          { h: '', r: (x) => <button className="secondary small" onClick={() => setEd({ ...x })}>Editar</button> },
        ]} />
        <p className="note">“Só cartões” vê apenas as compras dos cartões (ideal para a Lari). Finanças completas: só você. Quem criar conta sem convite entra sem acesso a nada até você liberar aqui. Em Editar você pode escolher tela por tela o que cada pessoa vê: o grupo continua decidindo quem pode alterar dados.</p>
      </Card>
      {novo && <Modal title="Adicionar usuários" onClose={() => setNovo(null)}>
        {novo.feitos ? <>
          <p className="note" style={{ marginTop: 0 }}>Pronto! O acesso já fica configurado. Agora é só mandar o passo a passo para cada pessoa:</p>
          <ComoAcessar pessoas={novo.feitos} />
          <div className="modal-foot"><button className="ghost" onClick={() => setNovo({ texto: '', papel: novo.papel, financas: novo.financas })}>Adicionar mais</button><button className="primary" onClick={() => setNovo(null)}>Concluir</button></div>
        </> : <>
          <div className="fc-sub">1. O que a pessoa vai poder fazer</div>
          <div className="usu-modelos">{MODELOS.map((m) => <button key={m.k} type="button" className={novo.papel === m.papel && novo.financas === m.financas ? 'on' : ''} onClick={() => setNovo({ ...novo, papel: m.papel, financas: m.financas, telas: null })}><b>{m.l}</b><small>{m.d}</small></button>)}</div>
          <details className="usu-avancado"><summary>Ajustar à mão</summary>
            <div className="form mt">
              <Field label="PYSK (perfumes)"><Select value={novo.papel} onChange={(v) => setNovo({ ...novo, papel: v })} options={Object.entries(PAPEL).map(([v, l]) => ({ v, l }))} /></Field>
              <Field label="Finanças"><Select value={novo.financas} onChange={(v) => setNovo({ ...novo, financas: v })} options={Object.entries(FIN).map(([v, l]) => ({ v, l }))} /></Field>
            </div>
          </details>
          {suportaTelas ? <EscolherTelas papel={novo.papel} financas={novo.financas} valor={novo.telas || null} onChange={(t) => setNovo({ ...novo, telas: t })} /> : <p className="note">Para escolher tela por tela, rode a migracao_2026-12-27_telas.sql no Supabase.</p>}
          <TelasLiberadas papel={novo.papel} financas={novo.financas} telas={novo.telas} />
          <div className="fc-sub mt">2. Quem (nome e e-mail, uma pessoa por linha)</div>
          <textarea rows={4} value={novo.texto} onChange={(e) => setNovo({ ...novo, texto: e.target.value })} placeholder={'Larissa Santana   larissa@email.com'} aria-label="Nome e e-mail" />
          <div className="modal-foot"><button className="ghost" onClick={() => setNovo(null)}>Cancelar</button><button className="primary" disabled={!/@/.test(novo.texto) || (Array.isArray(novo.telas) && !novo.telas.length)} onClick={salvarNovo}>Cadastrar</button></div>
        </>}
      </Modal>}
      {ed && <Modal title={ed.nome || ed.email} onClose={() => setEd(null)}>
        <div className="form">
          <Field label="Nome" span={2}><Input value={ed.nome} onChange={(v) => setEd({ ...ed, nome: v })} /></Field>
          <Field label="PYSK (perfumes)"><Select value={ed.papel} onChange={(v) => setEd({ ...ed, papel: v })} options={Object.entries(PAPEL).map(([v, l]) => ({ v, l }))} disabled={ed.id === perfil?.id} /></Field>
          <Field label="Finanças"><Select value={ed.financas} onChange={(v) => setEd({ ...ed, financas: v })} options={Object.entries(FIN).map(([v, l]) => ({ v, l }))} disabled={ed.id === perfil?.id} /></Field>
          {!ed.convite && <label className="chk"><input type="checkbox" checked={ed.ativo} disabled={ed.id === perfil?.id} onChange={(e) => setEd({ ...ed, ativo: e.target.checked })} /> Ativo</label>}
        </div>
        {suportaTelas && ed.id !== perfil?.id && <EscolherTelas papel={ed.papel} financas={ed.financas} valor={Array.isArray(ed.telas) && ed.telas.length ? ed.telas : (Array.isArray(ed.telas) ? [] : null)} onChange={(t) => setEd({ ...ed, telas: t })} />}
        {!suportaTelas && <p className="note">Para escolher tela por tela, rode a migracao_2026-12-27_telas.sql no Supabase.</p>}
        <TelasLiberadas papel={ed.papel} financas={ed.financas} telas={ed.telas} />
        {ed.id === perfil?.id && <p className="note">Você não pode tirar o seu próprio acesso de administrador.</p>}
        {ed.convite && <ComoAcessar pessoas={[ed]} />}
        <p className="note">Para trocar a senha de alguém, a pessoa usa “Esqueci a senha” no login (ou você reenvia pelo painel do Supabase, em Authentication).</p>
        <div className="modal-foot">
          {ed.id !== perfil?.id && <button className="danger" onClick={remover}>{ed.convite ? 'Cancelar convite' : 'Tirar acesso'}</button>}
          <button className="ghost" onClick={() => setEd(null)}>Cancelar</button><button className="primary" disabled={Array.isArray(ed.telas) && !ed.telas.length} onClick={salvarEd}>Salvar</button>
        </div>
      </Modal>}
    </Page>
  )
}
