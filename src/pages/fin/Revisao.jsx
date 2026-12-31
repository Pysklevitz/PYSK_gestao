// Revisão rápida: os lançamentos "a revisar", um cartão por vez. É meu / De alguém / Depois.
// Grava o mesmo que a janela de edição grava (categoria, pessoa, revisar = falso) e, se marcado, cria a regra para as próximas faturas.
import React, { useMemo, useState } from 'react'
import { useStore, perguntar } from '../../components/ui.jsx'
import { useArrasto } from '../../components/gestos.jsx'
import { atualizar, atualizarVarios, inserir, excluir, proximoId } from '../../lib/db.js'
import { brl, dt } from '../../lib/format.js'
import { EU, CATEGORIAS, classificar, ehCartao, nomeMes, proximasParcelas } from '../../lib/financas.js'

const RECEITAS = ['Salário', 'Reembolso de pessoas', 'Vendas PYSK', 'Rendimentos', 'Outras entradas']
const NEUTRAS = ['Investimento', 'Transferência entre contas', 'Pagamento de fatura']
const DESPESAS = Object.keys(CATEGORIAS).filter((c) => !RECEITAS.includes(c) && !NEUTRAS.includes(c) && c !== 'Cartão sem detalhamento')
// categorias que fazem sentido para o tipo do lançamento
export const listaDeCategorias = (l) => (['Receita', 'Recebimento de terceiro'].includes(l.tipo) ? RECEITAS : ['Transferência', 'Pagamento de fatura', 'Investimento'].includes(l.tipo) ? NEUTRAS : DESPESAS)
const palavraDe = (d) => String(d || '').toUpperCase().replace(/\s+\d{2}\/\d{2}$/, '').replace(/\s+-\s+(PARCELA.*|\d+\/\d+)$/, '').slice(0, 18).trim()
const menosMov = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches } catch (e) { return true } }

export default function Revisao({ onFechar }) {
  const { F, db, run, notify } = useStore()
  // a fila é fixada ao abrir (o que for revisado some dela; o que ficar "para depois" vai para o fim)
  const [fila, setFila] = useState(() => F.L.filter((l) => l.revisar).sort((a, b) => b.data.localeCompare(a.data)).map((l) => l.id))
  const [feitos, setFeitos] = useState(0)
  const [saida, setSaida] = useState('')
  const [escolha, setEscolha] = useState({})   // id → { categoria, subcategoria }
  const [quem, setQuem] = useState(null)       // abre a escolha da pessoa
  const [lembrar, setLembrar] = useState(true)
  const [ultimo, setUltimo] = useState(null)   // para desfazer
  const [resolvidos, setResolvidos] = useState(() => new Set())   // some da fila na hora, sem esperar o banco
  const porId = useMemo(() => Object.fromEntries(F.L.map((l) => [l.id, l])), [F.L])
  const filaViva = fila.filter((id) => porId[id] && porId[id].revisar && !resolvidos.has(id))
  const l = porId[filaViva[0]]
  const total = feitos + filaViva.length

  const ehEntrada = l && ['Receita', 'Recebimento de terceiro'].includes(l.tipo)
  const sug = useMemo(() => (l ? classificar(l.descricao, F.regras) : {}), [l, F.regras])
  // categorias mais usadas por você (para os botões rápidos)
  const usadas = useMemo(() => {
    const c = {}; for (const x of F.L) if (!x.revisar && x.categoria && x.categoria !== 'Outros') c[x.categoria] = (c[x.categoria] || 0) + 1
    return Object.entries(c).sort((a, b) => b[1] - a[1]).map(([k]) => k)
  }, [F.L])
  const lista = ehEntrada ? RECEITAS : l && NEUTRAS.includes(l.categoria) ? NEUTRAS : DESPESAS
  const atual = l && (escolha[l.id] || (sug.categoria && lista.includes(sug.categoria) ? { categoria: sug.categoria, subcategoria: sug.subcategoria } : l.categoria && l.categoria !== 'Outros' && lista.includes(l.categoria) ? { categoria: l.categoria, subcategoria: l.subcategoria } : { categoria: '', subcategoria: '' }))
  const chips = l ? [...new Set([atual.categoria, sug.categoria, ...usadas, ...lista].filter((c) => c && lista.includes(c)))].slice(0, 5) : []
  const setCat = (categoria) => setEscolha({ ...escolha, [l.id]: { categoria, subcategoria: (CATEGORIAS[categoria] || [])[0] || '' } })
  const setSub = (subcategoria) => setEscolha({ ...escolha, [l.id]: { ...atual, subcategoria } })
  const pessoas = F.pessoasLista.filter((p) => p !== EU)

  const animar = (dir, depois) => { setSaida(dir); setTimeout(() => { setSaida(''); depois() }, menosMov() ? 0 : 260) }

  const aplicar = (pessoa) => {
    if (!l || !atual.categoria) return notify('Escolha uma categoria primeiro.', 'erro')
    const alvo = l
    const patch = { categoria: atual.categoria, subcategoria: atual.subcategoria || null, pessoa, revisar: false }
    if (pessoa !== EU && ehEntrada && F.tem2) patch.tipo = 'Recebimento de terceiro'
    const prox = ehCartao(alvo) ? proximasParcelas(F.L, alvo) : []
    const palavra = palavraDe(alvo.descricao)
    const criarRegra = lembrar && palavra.length >= 4 && !F.regras.some((r) => String(r.palavra).toUpperCase() === palavra)
    const regraId = criarRegra ? proximoId(db.fin_regras || [], 'id', 'RG-') : null
    const antes = [alvo, ...prox].map((x) => ({ id: x.id, categoria: x.categoria, subcategoria: x.subcategoria || null, pessoa: x.pessoa || EU, revisar: !!x.revisar, tipo: x.tipo }))
    animar(pessoa === EU ? 'dir' : 'esq', () => { setFeitos((n) => n + 1); setQuem(null); setResolvidos((r) => new Set([...r, alvo.id])) })
    run(async () => {
      await atualizar('fin_lancamentos', alvo.id, patch)
      if (prox.length) await atualizarVarios('fin_lancamentos', prox.map((x) => x.id), { categoria: patch.categoria, subcategoria: patch.subcategoria, pessoa })
      if (criarRegra) await inserir('fin_regras', { id: regraId, palavra, categoria: patch.categoria, subcategoria: patch.subcategoria, pessoa: ehCartao(alvo) && pessoa !== EU ? pessoa : null })
    }, null)
    setUltimo({ texto: `${alvo.descricao.slice(0, 22)} → ${pessoa === EU ? 'seu' : pessoa} · ${patch.categoria}${prox.length ? ` (+${prox.length} parcela${prox.length > 1 ? 's' : ''})` : ''}`, antes, regraId })
  }
  const desfazer = () => {
    const u = ultimo; if (!u) return
    setUltimo(null); setFeitos((n) => Math.max(0, n - 1)); setResolvidos((r) => { const x = new Set(r); x.delete(u.antes[0].id); return x })
    setFila((f) => [u.antes[0].id, ...f.filter((id) => id !== u.antes[0].id)])
    run(async () => {
      for (const a of u.antes) await atualizar('fin_lancamentos', a.id, { categoria: a.categoria, subcategoria: a.subcategoria, pessoa: a.pessoa, revisar: a.revisar, tipo: a.tipo })
      if (u.regraId) await excluir('fin_regras', u.regraId)
    }, 'Desfeito.')
  }
  const depois = () => { if (!l) return; const id = l.id; animar('cima', () => setFila((f) => [...f.filter((x) => x !== id), id])) }
  const outraPessoa = async () => { const nome = await perguntar('Nome da pessoa', { titulo: 'Outra pessoa', dica: 'Ex.: Maria' }); if (nome) aplicar(nome) }

  const teclas = (e) => {
    if (e.target.tagName === 'SELECT' || e.target.tagName === 'INPUT') return
    if (e.key === 'Escape') { e.preventDefault(); quem ? setQuem(null) : onFechar() }
    else if (e.key === 'ArrowRight') { e.preventDefault(); if (atual?.categoria) aplicar(EU) }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); if (atual?.categoria && (ehCartao(l) || ehEntrada)) setQuem(true) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); depois() }
  }
  // no celular: arrastar o cartão (→ é meu, ← é de alguém)
  const arrasto = useArrasto({
    dir: l && atual.categoria ? { fn: () => aplicar(EU) } : null,
    esq: l && atual.categoria && (ehCartao(l) || ehEntrada) ? { fn: () => setQuem(true) } : null,
  })
  const pct = total ? Math.round((feitos / total) * 100) : 100

  return (
    <div className="rev-bg" role="dialog" aria-modal="true" aria-label="Revisão rápida" onKeyDown={teclas}>
      <div className="rev">
        <div className="rev-top">
          <button className="rev-ic" onClick={onFechar} aria-label="Fechar revisão" autoFocus><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg></button>
          <span className="rev-conta-n">{feitos} de {total} revisados</span>
          <span style={{ width: 44 }} />
        </div>
        <div className="rev-barra" aria-hidden="true"><i style={{ width: pct + '%' }} /></div>
        <div className="rev-eyebrow">Modo revisão rápida</div>
        <h2 className="rev-h">{l ? (ehEntrada ? 'O que é esta entrada?' : 'De quem é este gasto?') : 'Tudo revisado!'}</h2>
        {l && <p className="rev-dica"><span className="so-toque">Arraste o cartão: → é meu · ← é de alguém.</span><span className="so-mouse">→ é meu · ← é de alguém · ↑ depois.</span> A categoria já vem sugerida.</p>}

        <div className="rev-pilha">
          {l ? (
            <div className={'rev-carta arrasta' + (saida ? ' sai-' + saida : '')} key={l.id} {...arrasto}>
              <div className="rev-carta-top"><span className="rev-tag">{l.conta}</span><span className="muted">{dt(l.data)}</span></div>
              <div className="rev-desc">{l.descricao}</div>
              <div className="rev-valor">{brl(l.valor)}</div>
              <div className="rev-info">{[l.tipo, ehCartao(l) ? `fatura ${nomeMes(l.competencia)}` : null, l.parcela ? `parcela ${l.parcela}` : null, sug.regra ? 'regra sua' : null].filter(Boolean).join(' · ')}</div>
              <div className="rev-cats">
                <div className="rev-rot">Categoria</div>
                <div className="rev-chips">
                  {chips.map((c) => <button key={c} className={c === atual.categoria ? 'on' : ''} aria-pressed={c === atual.categoria} onClick={() => setCat(c)}>{c}</button>)}
                  <select aria-label="Outra categoria" value={chips.includes(atual.categoria) ? '' : atual.categoria} onChange={(e) => e.target.value && setCat(e.target.value)}>
                    <option value="">Outra…</option>
                    {lista.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                {atual.categoria && (CATEGORIAS[atual.categoria] || []).length > 1 && <select className="rev-sub" aria-label="Subcategoria" value={atual.subcategoria || ''} onChange={(e) => setSub(e.target.value)}>{CATEGORIAS[atual.categoria].map((s) => <option key={s} value={s}>{s}</option>)}</select>}
              </div>
              {quem && <div className="rev-quem">
                <div className="rev-rot">{ehEntrada ? 'Quem te pagou?' : 'De quem é?'}</div>
                <div className="rev-chips">{pessoas.map((p) => <button key={p} onClick={() => aplicar(p)}>{p}</button>)}<button onClick={outraPessoa}>+ Outra pessoa</button></div>
              </div>}
            </div>
          ) : (
            <div className="rev-carta rev-fim">
              <svg width="56" height="56" viewBox="0 0 24 24" fill="none" stroke="#8fd1a5" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10" /><path d="M8 12.5l2.7 2.7L16 10" /></svg>
              <b>Nada para revisar</b>
              <span className="muted">{feitos ? `Você revisou ${feitos} lançamento(s). As regras novas já valem para as próximas faturas.` : 'Todos os lançamentos estão classificados.'}</span>
              <button className="primary" onClick={onFechar}>Fechar</button>
            </div>
          )}
        </div>

        {l && <>
          {!atual.categoria && <p className="rev-falta" role="status">Escolha a categoria no cartão para continuar.</p>}
          <div className={'rev-acoes' + (atual.categoria ? '' : ' sem-cat')}>
            {(ehCartao(l) || ehEntrada) ? <button className="rev-b" onClick={() => setQuem(!quem)} aria-expanded={!!quem} disabled={!atual.categoria}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M15 6l-6 6 6 6" /></svg>De alguém</button> : <span />}
            <button className="rev-b" onClick={depois}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 15l6-6 6 6" /></svg>Depois</button>
            <button className="rev-b ok" onClick={() => aplicar(EU)} disabled={!atual.categoria}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg>É meu</button>
          </div>
          <label className="chk rev-lembrar"><input type="checkbox" checked={lembrar} onChange={(e) => setLembrar(e.target.checked)} /> Lembrar para as próximas faturas (cria regra pela descrição)</label>
        </>}
        {ultimo && <div className="rev-ultimo"><span>{ultimo.texto}</span><button onClick={desfazer}>Desfazer</button></div>}
      </div>
    </div>
  )
}
