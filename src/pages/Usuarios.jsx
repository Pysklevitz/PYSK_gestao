import React, { useEffect, useMemo, useState } from 'react'
import { Page, Card, Table, Modal, Field, Input, Select, Badge, useStore, confirmar } from '../components/ui.jsx'
import { supabase, MODO } from '../lib/db.js'

const PAPEL = { admin: 'Administrador', operador: 'Operador (edita)', leitura: 'Só leitura', sem_acesso: 'Sem acesso' }
const FIN = { total: 'Finanças completas', cartoes: 'Só cartões', nenhum: 'Sem acesso' }
const quando = (iso) => (iso ? new Date(iso).toLocaleDateString('pt-BR') : null)

export default function Usuarios() {
  const { notify, perfil } = useStore()
  const [perfis, setPerfis] = useState([])
  const [convites, setConvites] = useState([])
  const [busca, setBusca] = useState('')
  const [fPapel, setFPapel] = useState('')
  const [novo, setNovo] = useState(null)
  const [ed, setEd] = useState(null)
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
      return email && { email: email.toLowerCase(), nome: nome || email, papel: novo.papel, financas: novo.financas }
    }).filter(Boolean)
    if (!lista.length) return notify('Coloque pelo menos um e-mail.', 'erro')
    const ja = new Set(perfis.map((p) => (p.email || '').toLowerCase()))
    const { error } = await supabase.from('convites').upsert(lista.filter((x) => !ja.has(x.email)))
    if (error) return notify(error.message, 'erro')
    for (const x of lista.filter((x) => ja.has(x.email))) await supabase.from('perfis').update({ papel: x.papel, financas: x.financas }).eq('email', x.email)
    notify(`${lista.length} pessoa(s) cadastrada(s). Peça para cada uma abrir o app e tocar em “Primeiro acesso? Criar conta” com esse e-mail.`); setNovo(null); carregar()
  }
  const salvarEd = async () => {
    const patch = { nome: ed.nome, papel: ed.papel, financas: ed.financas }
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
          { h: 'Situação', r: (x) => <><Badge tone={x.convite ? 'warn' : x.ativo ? 'ok' : 'bad'}>{x.situacao}</Badge>{x.ultimo_acesso && <div className="muted">último acesso {quando(x.ultimo_acesso)}</div>}</> },
          { h: '', r: (x) => <button className="secondary small" onClick={() => setEd({ ...x })}>Editar</button> },
        ]} />
        <p className="note">“Só cartões” vê apenas as compras dos cartões (ideal para a Lari). Finanças completas: só você. Quem criar conta sem convite entra sem acesso a nada até você liberar aqui.</p>
      </Card>
      {novo && <Modal title="Adicionar usuários" onClose={() => setNovo(null)}>
        <Field label="Nome e e-mail (uma pessoa por linha)"><textarea rows={5} value={novo.texto} onChange={(e) => setNovo({ ...novo, texto: e.target.value })} placeholder={'Larissa Santana   larissa@email.com'} /></Field>
        <div className="form mt">
          <Field label="PYSK (perfumes)"><Select value={novo.papel} onChange={(v) => setNovo({ ...novo, papel: v })} options={Object.entries(PAPEL).map(([v, l]) => ({ v, l }))} /></Field>
          <Field label="Finanças"><Select value={novo.financas} onChange={(v) => setNovo({ ...novo, financas: v })} options={Object.entries(FIN).map(([v, l]) => ({ v, l }))} /></Field>
        </div>
        <p className="note">Depois de salvar, a pessoa abre o app, toca em “Primeiro acesso? Criar conta”, usa esse mesmo e-mail e cria a senha. O acesso já vem configurado.</p>
        <div className="modal-foot"><button className="ghost" onClick={() => setNovo(null)}>Cancelar</button><button className="primary" onClick={salvarNovo}>Salvar</button></div>
      </Modal>}
      {ed && <Modal title={ed.nome || ed.email} onClose={() => setEd(null)}>
        <div className="form">
          <Field label="Nome" span={2}><Input value={ed.nome} onChange={(v) => setEd({ ...ed, nome: v })} /></Field>
          <Field label="PYSK (perfumes)"><Select value={ed.papel} onChange={(v) => setEd({ ...ed, papel: v })} options={Object.entries(PAPEL).map(([v, l]) => ({ v, l }))} disabled={ed.id === perfil?.id} /></Field>
          <Field label="Finanças"><Select value={ed.financas} onChange={(v) => setEd({ ...ed, financas: v })} options={Object.entries(FIN).map(([v, l]) => ({ v, l }))} disabled={ed.id === perfil?.id} /></Field>
          {!ed.convite && <label className="chk"><input type="checkbox" checked={ed.ativo} disabled={ed.id === perfil?.id} onChange={(e) => setEd({ ...ed, ativo: e.target.checked })} /> Ativo</label>}
        </div>
        {ed.id === perfil?.id && <p className="note">Você não pode tirar o seu próprio acesso de administrador.</p>}
        <p className="note">Para trocar a senha de alguém, a pessoa usa “Esqueci a senha” no login (ou você reenvia pelo painel do Supabase, em Authentication).</p>
        <div className="modal-foot">
          {ed.id !== perfil?.id && <button className="danger" onClick={remover}>{ed.convite ? 'Cancelar convite' : 'Tirar acesso'}</button>}
          <button className="ghost" onClick={() => setEd(null)}>Cancelar</button><button className="primary" onClick={salvarEd}>Salvar</button>
        </div>
      </Modal>}
    </Page>
  )
}
