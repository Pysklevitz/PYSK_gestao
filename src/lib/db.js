// Camada de dados: Supabase (produção) ou modo local (localStorage) com a MESMA interface.
import { createClient } from '@supabase/supabase-js'

const URL_ = import.meta.env.VITE_SUPABASE_URL
const KEY = import.meta.env.VITE_SUPABASE_ANON_KEY
export const supabase = URL_ && KEY ? createClient(URL_, KEY) : null
export const MODO = supabase ? 'supabase' : 'local'

export const TABELAS = {
  parametros: 'chave', formas_pagamento: 'nome', fornecedores: 'id', notas_fiscais: 'numero', insumos: 'codigo',
  compras: 'id', ativos: 'compra_id', fichas: 'id', produtos: 'sku', ordens_producao: 'id', movimentos: 'seq',
  clientes: 'id', vendas: 'id', contas_pagar: 'id', baixas_pa: 'id', fim_perfume: 'id', caixa_movimentos: 'id',
  fin_lancamentos: 'id', fin_metas: 'id', fin_patrimonio: 'id', fin_regras: 'id',
  fin_cartoes: 'id', fin_faturas: 'id', fin_config: 'chave', fin_recorrentes: 'id', fin_contas: 'id',
}
const OPCIONAIS = ['fim_perfume', 'caixa_movimentos', 'fin_lancamentos', 'fin_metas', 'fin_patrimonio', 'fin_regras', 'fin_cartoes', 'fin_faturas', 'fin_config', 'fin_recorrentes', 'fin_contas']
export const TABELAS_FIN = ['fin_lancamentos', 'fin_metas', 'fin_patrimonio', 'fin_regras', 'fin_cartoes', 'fin_faturas', 'fin_config', 'fin_recorrentes', 'fin_contas']   // tabelas novas: se o script do Supabase ainda não rodou, o app abre mesmo assim
const LS = 'pysk-db-v1'

// Tabelas alteradas desde a última leitura: depois de salvar, o app relê só elas (e não o banco inteiro)
const tocadas = new Set()
const tocar = (t) => tocadas.add(t)
export function pegarTocadas() { const l = [...tocadas]; tocadas.clear(); return l }

// Modo local (sem Supabase): os dados de exemplo só são baixados se ainda não houver nada salvo neste navegador
function localLoad() {
  try { const x = JSON.parse(localStorage.getItem(LS)); if (x && x.produtos) return x } catch (e) { /* noop */ }
  throw new Error('Dados locais ainda não carregados.')
}
async function localGarantir() {
  try { const x = JSON.parse(localStorage.getItem(LS)); if (x && x.produtos) return x } catch (e) { /* noop */ }
  const seed = (await import('./seed.json')).default
  const db = JSON.parse(JSON.stringify(seed)); localStorage.setItem(LS, JSON.stringify(db)); return db
}
function localSave(db) { localStorage.setItem(LS, JSON.stringify(db)) }

// Perfil do usuário logado: o que ele pode ver (PYSK e/ou Finanças)
export async function carregarPerfil() {
  if (MODO === 'local') return { nome: 'Modo local', papel: 'admin', financas: 'total', ativo: true }
  const { data: u } = await supabase.auth.getUser()
  if (!u?.user) return null
  const { data } = await supabase.from('perfis').select('*').eq('id', u.user.id).maybeSingle()
  supabase.rpc('registrar_acesso').then(() => {}, () => {})
  const p = data || { papel: 'sem_acesso' }
  return { ...p, email: p.email || u.user.email, financas: p.financas || (p.papel === 'admin' ? 'total' : 'nenhum'), ativo: p.ativo !== false }
}

async function lerTabela(t) {
  let rows = [], from = 0
  for (;;) {
    const { data, error } = await supabase.from(t).select('*').order(TABELAS[t]).range(from, from + 999)
    if (error) { if (OPCIONAIS.includes(t)) return []; throw new Error(`${t}: ${error.message}`) }
    rows = rows.concat(data); if (data.length < 1000) break; from += 1000
  }
  return rows
}

// lista = quais tabelas ler (padrão: todas). Tabelas que o perfil não pode ver voltam vazias.
export async function loadAll(perfil, lista = Object.keys(TABELAS)) {
  if (MODO === 'local') { const db = await localGarantir(); return Object.fromEntries(lista.map((t) => [t, db[t] || []])) }
  const out = {}
  const pysk = perfil && perfil.ativo && ['admin', 'operador', 'leitura'].includes(perfil.papel)
  const fin = perfil && perfil.ativo && ['cartoes', 'total'].includes(perfil.financas)
  await Promise.all(lista.filter((t) => t in TABELAS).map(async (t) => {
    const ehFin = TABELAS_FIN.includes(t)
    out[t] = (ehFin && !fin) || (!ehFin && !pysk) ? [] : await lerTabela(t)
  }))
  return out
}

export async function inserir(tabela, linhas) {
  tocar(tabela)
  const arr = Array.isArray(linhas) ? linhas : [linhas]
  if (MODO === 'local') {
    const db = localLoad(); const k = TABELAS[tabela]
    db[tabela] = db[tabela] || []
    for (const l of arr) {
      if (tabela === 'movimentos') {
        l.seq = Math.max(0, ...db.movimentos.map((m) => m.seq)) + 1
        if (l.tipo === 'Entrada-Compra' && db.movimentos.some((m) => m.tipo === 'Entrada-Compra' && m.documento === l.documento)) throw new Error(`A compra ${l.documento} já tem entrada no estoque.`)
        if (l.tipo === 'Consumo-Produção' && !/^(FRS-|VALV-SPRAY|TAMPA|ETIQ|EMB-CAIXA)/.test(l.codigo) && db.movimentos.some((m) => m.tipo === 'Consumo-Produção' && m.documento === l.documento && m.codigo === l.codigo)) throw new Error(`A OP ${l.documento} já baixou ${l.codigo}.`)
      } else if (db[tabela].some((x) => x[k] === l[k])) throw new Error(`Já existe registro com ${k} = ${l[k]}`)
      db[tabela].push(l)
    }
    localSave(db); return arr
  }
  let todos = []
  for (let i = 0; i < arr.length; i += 500) {
    const { data, error } = await supabase.from(tabela).insert(arr.slice(i, i + 500)).select()
    if (error) throw new Error(error.message)
    todos = todos.concat(data)
  }
  return todos
}

export async function atualizar(tabela, chave, patch) {
  tocar(tabela)
  const k = TABELAS[tabela]
  if (MODO === 'local') {
    const db = localLoad(); const i = db[tabela].findIndex((x) => x[k] === chave)
    if (i < 0) throw new Error('Registro não encontrado'); db[tabela][i] = { ...db[tabela][i], ...patch }; localSave(db); return
  }
  const { error } = await supabase.from(tabela).update(patch).eq(k, chave)
  if (error) throw new Error(error.message)
}

export async function atualizarVarios(tabela, chaves, patch) {
  tocar(tabela)
  const k = TABELAS[tabela]
  if (MODO === 'local') { const db = localLoad(); const set = new Set(chaves); db[tabela] = db[tabela].map((x) => (set.has(x[k]) ? { ...x, ...patch } : x)); localSave(db); return }
  for (let i = 0; i < chaves.length; i += 200) {
    const { error } = await supabase.from(tabela).update(patch).in(k, chaves.slice(i, i + 200))
    if (error) throw new Error(error.message)
  }
}

export async function excluir(tabela, chave) {
  tocar(tabela)
  const k = TABELAS[tabela]
  if (MODO === 'local') { const db = localLoad(); db[tabela] = db[tabela].filter((x) => x[k] !== chave); localSave(db); return }
  const { error } = await supabase.from(tabela).delete().eq(k, chave)
  if (error) throw new Error(error.message)
}

// grava (insere ou atualiza) pela chave
export async function salvarPorChave(tabela, linha) {
  tocar(tabela)
  const k = TABELAS[tabela]
  if (MODO === 'local') { const db = localLoad(); db[tabela] = db[tabela] || []; const i = db[tabela].findIndex((x) => x[k] === linha[k]); if (i < 0) db[tabela].push(linha); else db[tabela][i] = { ...db[tabela][i], ...linha }; localSave(db); return }
  const { error } = await supabase.from(tabela).upsert(linha, { onConflict: k })
  if (error) throw new Error(error.message)
}
// histórico de alterações de um lançamento (só no Supabase)
export async function historicoDe(registro) {
  if (MODO === 'local') return []
  const { data, error } = await supabase.from('fin_historico').select('*').eq('registro', registro).order('em', { ascending: false }).limit(50)
  if (error) return []
  return data
}

export function resetLocal() { localStorage.removeItem(LS) }
export function importarLocal(json) { localSave(json) }

export function proximoId(lista, campo, prefixo, digitos = 4) {
  const nums = lista.map((x) => String(x[campo] || '')).filter((s) => s.startsWith(prefixo)).map((s) => parseInt(s.slice(prefixo.length), 10)).filter((x) => !isNaN(x))
  return prefixo + String((nums.length ? Math.max(...nums) : 0) + 1).padStart(digitos, '0')
}
