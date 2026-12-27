// Novo lançamento (composer) e edição (painel lateral) — demonstração: salva só na memória desta aba
import React, { useEffect, useMemo, useState } from 'react'
import { Ic, Camada, Kbd, Selo, brl, dataCurta } from './ui.jsx'
import { CATEGORIAS, CONTAS, CARTOES, HOJE, catDe, contaNome, HISTORICO } from './dados.js'

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
const PALAVRAS = { mercado: 'alim', padaria: 'alim', ifood: 'alim', delivery: 'alim', restaurante: 'alim', uber: 'trans', posto: 'trans', gasolina: 'trans', farmacia: 'saude', academia: 'saude', aluguel: 'mora', luz: 'mora', energia: 'mora', netflix: 'assin', streaming: 'assin', spotify: 'assin', roupa: 'compras', jaqueta: 'compras', frasco: 'pysk', essencia: 'pysk', cinema: 'lazer', bar: 'lazer' }
const CONTA_PAL = { black: 'itau-ct', itau: 'itau-ct', roxo: 'nu-ct', nubank: 'nu-ct', pix: 'itau-cc', debito: 'itau-cc', dinheiro: 'dinheiro' }
const sem = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
const somaDias = (iso, d) => { const x = new Date(iso + 'T12:00:00'); x.setDate(x.getDate() + d); return x.toISOString().slice(0, 10) }

// Lê "mercado 85,90 black 3x ontem" — o mesmo jeito do app atual, aqui só para mostrar a ideia
function lerLinha(txt) {
  const r = {}; const resto = []
  for (const tok of txt.trim().split(/\s+/).filter(Boolean)) {
    const s = sem(tok)
    if (/^\d+([.,]\d{1,2})?$/.test(s) && r.valor == null) { r.valor = s.replace('.', ','); continue }
    const px = s.match(/^(\d{1,2})x$/); if (px) { r.parcelas = +px[1]; continue }
    if (CONTA_PAL[s]) { r.conta = CONTA_PAL[s]; continue }
    if (s === 'ontem') { r.data = somaDias(HOJE, -1); continue }
    if (s === 'hoje') { r.data = HOJE; continue }
    if (PALAVRAS[s]) r.cat = PALAVRAS[s]
    resto.push(tok)
  }
  if (resto.length) r.desc = resto.join(' ').replace(/^./, (c) => c.toUpperCase())
  return r
}
// regra do cartão (a mesma do app): compra no dia do fechamento ou depois vai para a fatura seguinte
function faturaDe(cartao, data) {
  const d = new Date(data + 'T12:00:00'); let m = d.getMonth(), a = d.getFullYear()
  if (d.getDate() >= cartao.fecha) { m++; if (m > 11) { m = 0; a++ } }
  return { m, a, rot: `${MESES[m]}/${String(a).slice(2)}`, venc: `${String(cartao.vence).padStart(2, '0')}/${String(m + 1).padStart(2, '0')}` }
}

export function Composer({ aberto, onFechar, onSalvar }) {
  const inicial = { valor: '', linha: '', tipo: 'saida', conta: 'itau-ct', cat: '', sub: '', data: HOJE, parcelas: 1, pessoa: 'Você' }
  const [x, setX] = useState(inicial)
  useEffect(() => { if (aberto) setX(inicial) }, [aberto])
  const set = (k, v) => setX((o) => ({ ...o, [k]: v }))
  const lido = useMemo(() => lerLinha(x.linha), [x.linha])
  useEffect(() => { setX((o) => ({ ...o, ...(lido.valor && !o.valorManual ? { valor: lido.valor } : {}), ...(lido.conta ? { conta: lido.conta } : {}), ...(lido.cat ? { cat: lido.cat, sub: catDe(lido.cat).subs[0] } : {}), ...(lido.parcelas ? { parcelas: lido.parcelas } : {}), ...(lido.data ? { data: lido.data } : {}) })) }, [lido])
  const cartao = CARTOES.find((c) => c.id === x.conta)
  const fat = cartao ? faturaDe(cartao, x.data) : null
  const v = Number(String(x.valor).replace(',', '.')) || 0
  const parcelas = cartao && x.tipo === 'saida' ? Math.max(1, x.parcelas) : 1
  const valorParc = parcelas > 1 ? Math.floor((v / parcelas) * 100) / 100 : v
  const prev = fat ? Array.from({ length: Math.min(parcelas, 12) }, (_, i) => { const m = (fat.m + i) % 12, a = fat.a + Math.floor((fat.m + i) / 12); return { rot: `${MESES[m]}/${String(a).slice(2)}`, v: i === 0 ? Math.round((v - valorParc * (parcelas - 1)) * 100) / 100 : valorParc } }) : []
  const pode = v > 0 && (x.cat || x.tipo === 'entrada')
  const cats = x.tipo === 'entrada' ? CATEGORIAS.filter((c) => c.id === 'receita') : CATEGORIAS.filter((c) => c.id !== 'receita')
  const salvar = (fechar) => {
    if (!pode) return
    onSalvar({ data: x.data, desc: lido.desc || catDe(x.cat || 'receita').nome, cat: x.tipo === 'entrada' ? 'receita' : x.cat, sub: x.sub, conta: x.conta, valor: x.tipo === 'entrada' ? v : -v, pessoa: x.pessoa, status: x.pessoa !== 'Você' ? 'terceiro' : 'ok', parcela: parcelas > 1 ? `1/${parcelas}` : undefined })
    fechar()
  }
  return (
    <Camada aberta={aberto} onFechar={onFechar} rotulo="Novo lançamento" largura={680}>
      {(fechar) => (
        <div className="composer" onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) salvar(fechar) }}>
          <div className="camada-cab">
            <div className="segmentado" role="group" aria-label="Tipo">
              {[['saida', 'Saída'], ['entrada', 'Entrada']].map(([k, t]) => <button key={k} className={x.tipo === k ? 'on' : ''} aria-pressed={x.tipo === k} onClick={() => setX((o) => ({ ...o, tipo: k, cat: k === 'entrada' ? 'receita' : '', conta: k === 'entrada' ? 'itau-cc' : o.conta }))}>{t}</button>)}
              <span className="pilula" style={{ left: x.tipo === 'saida' ? 3 : '50%', width: 'calc(50% - 3px)' }} />
            </div>
            <Selo tom="aviso">Prévia · não grava</Selo>
            <button className="bt-ic" onClick={fechar} aria-label="Fechar"><Ic n="x" /></button>
          </div>
          <label className="valor-grande"><span>R$</span><input data-foco inputMode="decimal" placeholder="0,00" value={x.valor} onChange={(e) => setX((o) => ({ ...o, valor: e.target.value, valorManual: true }))} aria-label="Valor" /></label>
          <div className="linha-ia">
            <Ic n="raio" s={16} />
            <input value={x.linha} onChange={(e) => set('linha', e.target.value)} placeholder='Descreva: "mercado 85,90 black 3x ontem"' aria-label="Descrição" />
          </div>
          <div className="camada-corpo" style={{ padding: '16px 0 4px' }}>
            {x.tipo === 'saida' && <div className="grupo"><span>Categoria {lido.cat && <Selo tom="marca">sugerida pela descrição</Selo>}</span>
              <div className="opcoes">{cats.map((c) => <button key={c.id} className={'opc' + (x.cat === c.id ? ' on' : '')} aria-pressed={x.cat === c.id} onClick={() => setX((o) => ({ ...o, cat: c.id, sub: c.subs[0] }))}><span className="bolinha" style={{ background: c.cor }} />{c.nome}</button>)}</div>
              {x.cat && <div className="opcoes">{catDe(x.cat).subs.map((s) => <button key={s} className={'opc' + (x.sub === s ? ' on' : '')} style={{ minHeight: 32, fontSize: 12.5 }} onClick={() => set('sub', s)}>{s}</button>)}</div>}
            </div>}
            <div className="grupo"><span>Conta ou cartão</span>
              <div className="opcoes">{[...CARTOES, ...CONTAS.filter((c) => c.tipo === 'conta')].filter((c) => x.tipo === 'saida' || !c.fecha).map((c) => <button key={c.id} className={'opc' + (x.conta === c.id ? ' on' : '')} onClick={() => set('conta', c.id)}><Ic n={c.fecha ? 'cartao' : 'casa'} s={15} />{c.nome}</button>)}</div>
            </div>
            <div className="grupo"><span>Data</span>
              <div className="opcoes">
                {[['Hoje', HOJE], ['Ontem', somaDias(HOJE, -1)]].map(([t, d]) => <button key={t} className={'opc' + (x.data === d ? ' on' : '')} onClick={() => set('data', d)}>{t}</button>)}
                <input type="date" className="entrada" style={{ width: 170, minHeight: 38 }} value={x.data} onChange={(e) => set('data', e.target.value)} aria-label="Outra data" />
              </div>
            </div>
            {cartao && x.tipo === 'saida' && <div className="grupo"><span>Parcelas</span>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                <div className="passo"><button onClick={() => set('parcelas', Math.max(1, x.parcelas - 1))} aria-label="Menos parcelas">−</button><span className="num">{parcelas}x</span><button onClick={() => set('parcelas', Math.min(24, x.parcelas + 1))} aria-label="Mais parcelas">+</button></div>
                {parcelas > 1 && v > 0 && <span style={{ color: 'var(--texto2)', fontSize: 13 }}>{parcelas}× de {brl(valorParc)}</span>}
              </div>
              {parcelas > 1 && v > 0 && <div className="parcelas-prev">{prev.map((p, i) => <div key={i}><small style={{ color: 'var(--texto3)' }}>{i + 1}/{parcelas} · {p.rot}</small><b className="num">{brl(p.v)}</b></div>)}{parcelas > 12 && <div><small>…</small><b>+{parcelas - 12}</b></div>}</div>}
            </div>}
            <div className="grupo"><span>De quem é</span>
              <div className="opcoes">{['Você', 'Ana', 'Lari', '+ Outra'].map((p) => <button key={p} className={'opc' + (x.pessoa === p ? ' on' : '')} onClick={() => p !== '+ Outra' && set('pessoa', p)} disabled={p === '+ Outra'} title={p === '+ Outra' ? 'Só no app real' : undefined}><Ic n="pessoa" s={14} />{p}</button>)}</div>
            </div>
          </div>
          {fat && x.tipo === 'saida' && <div className="resumo-fatura"><span className="ic"><Ic n="calendario" /></span><span>Entra na <b>fatura de {fat.rot}</b> do {cartao.nome} · vence {fat.venc}. {x.data.slice(8) >= String(cartao.fecha).padStart(2, '0') && <>Compra no dia do fechamento ou depois vai para a fatura seguinte.</>}</span></div>}
          <div className="camada-pe" style={{ marginTop: 16 }}>
            <span style={{ color: 'var(--texto3)', fontSize: 12.5 }}>{!pode ? 'Informe valor e categoria' : <>Salvar adiciona só nesta prévia</>}</span>
            <span style={{ flex: 1 }} />
            <button className="bt fant" onClick={fechar}>Cancelar</button>
            <button className="bt pri" disabled={!pode} onClick={() => salvar(fechar)} style={{ opacity: pode ? 1 : .5 }}>Adicionar<Kbd>Ctrl ↵</Kbd></button>
          </div>
        </div>
      )}
    </Camada>
  )
}

export function Editar({ l, onFechar, atualizar, remover }) {
  const [aba, setAba] = useState('det')
  const [x, setX] = useState(null)
  useEffect(() => { if (l) { setX({ desc: l.desc, cat: l.cat, sub: l.sub, conta: l.conta, data: l.data, pessoa: l.pessoa }); setAba('det') } }, [l?.id])
  if (!l || !x) return <Camada aberta={false} onFechar={onFechar} />
  const c = catDe(x.cat)
  const parcelado = l.parcela ? Number(l.parcela.split('/')[1]) : 0
  const hist = HISTORICO.filter((h) => h.alvo === l.desc)
  return (
    <Camada aberta={!!l} onFechar={onFechar} tipo="painel" rotulo={`Editar ${l.desc}`}>
      {(fechar) => (<>
        <div className="camada-cab"><h2>Lançamento</h2><Selo tom="aviso">Prévia</Selo><span style={{ flex: 1 }} /><button className="bt-ic" onClick={fechar} aria-label="Fechar"><Ic n="x" /></button></div>
        <div style={{ padding: '22px 18px 8px', display: 'flex', gap: 14, alignItems: 'center' }}>
          <span className="tile" style={{ width: 48, height: 48, background: c.cor + '22', color: c.cor }}><Ic n={c.ic} s={22} /></span>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 34, fontWeight: 700, letterSpacing: -.6 }} className={'valor' + (l.valor > 0 ? ' pos' : '')}>{brl(l.valor)}</div>
            <div style={{ color: 'var(--texto3)', fontSize: 13 }}>{dataCurta(l.data)} · {contaNome(l.conta)}{l.parcela ? ` · parcela ${l.parcela}` : ''}</div>
          </div>
        </div>
        <div style={{ padding: '0 18px' }}>
          <div className="segmentado" role="tablist">
            {[['det', 'Detalhes'], ...(parcelado ? [['parc', 'Parcelas']] : []), ['hist', 'Histórico']].map(([k, t]) => <button key={k} role="tab" aria-selected={aba === k} className={aba === k ? 'on' : ''} onClick={() => setAba(k)}>{t}</button>)}
          </div>
        </div>
        <div className="camada-corpo" key={aba} style={{ animation: 'sobe 240ms var(--curva) backwards' }}>
          {aba === 'det' && <>
            <label className="campo"><span>Descrição</span><input className="entrada" data-foco value={x.desc} onChange={(e) => setX({ ...x, desc: e.target.value })} /></label>
            <div className="grade g2" style={{ gap: 12 }}>
              <label className="campo"><span>Categoria</span><select className="entrada" value={x.cat} onChange={(e) => setX({ ...x, cat: e.target.value, sub: catDe(e.target.value).subs[0] })}>{CATEGORIAS.map((k) => <option key={k.id} value={k.id}>{k.nome}</option>)}</select></label>
              <label className="campo"><span>Subcategoria</span><select className="entrada" value={x.sub} onChange={(e) => setX({ ...x, sub: e.target.value })}>{c.subs.map((s) => <option key={s}>{s}</option>)}</select></label>
              <label className="campo"><span>Conta</span><select className="entrada" value={x.conta} onChange={(e) => setX({ ...x, conta: e.target.value })}>{[...CARTOES, ...CONTAS].map((k) => <option key={k.id} value={k.id}>{k.nome}</option>)}</select></label>
              <label className="campo"><span>Data da compra</span><input type="date" className="entrada" value={x.data} onChange={(e) => setX({ ...x, data: e.target.value })} /></label>
            </div>
            <div className="campo"><span>De quem é</span><div className="opcoes">{['Você', 'Ana', 'Lari'].map((p) => <button key={p} className={'opc' + (x.pessoa === p ? ' on' : '')} onClick={() => setX({ ...x, pessoa: p })}>{p}</button>)}</div></div>
            {l.status === 'revisar' && <div className="resumo-fatura" style={{ margin: 0, background: 'var(--aviso-suave)' }}><span className="ic" style={{ color: 'var(--aviso)' }}><Ic n="alerta" /></span><span>Este lançamento está marcado para revisão. Ao salvar com uma categoria, ele sai da fila.</span></div>}
          </>}
          {aba === 'parc' && <div>{Array.from({ length: parcelado }, (_, i) => <div key={i} className="linha" style={{ padding: '10px 4px' }}><span className="selo neutro">{i + 1}/{parcelado}</span><span className="meio"><b>{MESES[(11 + i) % 12]}/{i < 1 ? '26' : '27'}</b><small>{i + 1 < Number(l.parcela.split('/')[0]) ? 'paga' : i + 1 === Number(l.parcela.split('/')[0]) ? 'esta fatura' : 'prevista'}</small></span><span className="valor">{brl(l.valor)}</span></div>)}</div>}
          {aba === 'hist' && (hist.length ? hist.map((h, i) => <div key={i} className="linha" style={{ alignItems: 'flex-start', padding: '10px 4px' }}><span className="tile" style={{ width: 30, height: 30, background: 'var(--realce)' }}><Ic n="relogio" s={15} /></span><span className="meio"><b>{h.acao}</b><small>{h.de ? `${h.de} → ` : ''}{h.para} · {h.via}</small></span><small style={{ color: 'var(--texto3)' }}>{h.quando.slice(11)}</small></div>) : <p style={{ color: 'var(--texto3)', margin: 0 }}>Sem alterações registradas para este lançamento (dados fictícios).</p>)}
        </div>
        <div className="camada-pe">
          <button className="bt perigo" onClick={() => { remover(l.id); fechar() }}><Ic n="lixo" s={16} />Remover</button>
          <span style={{ flex: 1 }} />
          <button className="bt fant" onClick={fechar}>Cancelar</button>
          <button className="bt pri" onClick={() => { atualizar(l.id, { ...x, status: l.status === 'revisar' ? 'ok' : x.pessoa !== 'Você' ? 'terceiro' : l.status === 'terceiro' ? 'ok' : l.status }, 'Alterado só nesta demonstração. Nada foi gravado.'); fechar() }}>Salvar</button>
        </div>
      </>)}
    </Camada>
  )
}
