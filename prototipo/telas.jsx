// Telas do protótipo — dados fictícios (dados.js)
import React, { useMemo, useState } from 'react'
import { Ic, Num, Sparkline, Barras, Rosca, AreaGrafico, Selo, Kbd, useAviso, brl, curto, dataCurta, diaLongo } from './ui.jsx'
import { CATEGORIAS, CONTAS, CARTOES, HISTORICO, FLUXO, MESES6, PATRIMONIO, PROXIMOS, NEGOCIO, HOJE, catDe, contaNome } from './dados.js'

const Cab = ({ eyebrow, titulo, children }) => <div className="cab"><div><div className="eyebrow">{eyebrow}</div><h1>{titulo}</h1></div><div className="acoes">{children}</div></div>
const Esq = ({ h = 120 }) => <div className="card"><div className="esq" style={{ height: 14, width: '40%', marginBottom: 14 }} /><div className="esq" style={{ height: h }} /></div>

function Segmentado({ opcoes, valor, onChange, rotulo }) {
  const i = Math.max(0, opcoes.findIndex(([k]) => k === valor))
  return (
    <div className="segmentado" role="group" aria-label={rotulo}>
      {opcoes.map(([k, t]) => <button key={k} className={valor === k ? 'on' : ''} aria-pressed={valor === k} onClick={() => onChange(k)}>{t}</button>)}
      <span className="pilula" style={{ left: `calc(${(i / opcoes.length) * 100}% + 3px)`, width: `calc(${100 / opcoes.length}% - 6px)` }} />
    </div>
  )
}

function LinhaLanc({ l, onClick, sel, onSel, selecionando }) {
  const c = catDe(l.cat)
  return (
    <div className={'linha lanc' + (sel ? ' sel' : '') + (l.novo ? ' novo' : '')} role="button" tabIndex={0} onClick={onClick} onKeyDown={(e) => e.key === 'Enter' && onClick()} aria-label={`${l.desc}, ${brl(l.valor)}`}>
      {onSel && <button className={'marcar' + (sel ? ' on' : '')} onClick={(e) => { e.stopPropagation(); onSel() }} aria-label={sel ? 'Desmarcar' : 'Selecionar'} aria-pressed={sel}>{sel && <Ic n="check" s={12} w={3} />}</button>}
      <span className="tile" style={{ background: c.cor + '1f', color: c.cor }}><Ic n={c.ic} s={17} /></span>
      <span className="meio"><b>{l.desc}</b><small>{c.nome} · {l.sub} · {contaNome(l.conta)}{l.parcela ? ` · ${l.parcela}` : ''}</small></span>
      {l.status === 'revisar' && <Selo tom="aviso">revisar</Selo>}
      {l.status === 'terceiro' && <Selo tom="marca"><Ic n="pessoa" s={11} w={2.4} />{l.pessoa}</Selo>}
      {l.recorrente && <Selo>fixo</Selo>}
      <span className={'valor' + (l.valor > 0 ? ' pos' : '')}>{l.valor > 0 ? '+' : ''}{brl(l.valor)}</span>
    </div>
  )
}

// ---------------- Visão geral ----------------
export function Visao({ ir, lancs, editar, abrirNovo, carregando }) {
  const mes = lancs.filter((l) => l.data.startsWith('2026-12'))
  const entradas = mes.filter((l) => l.valor > 0).reduce((a, l) => a + l.valor, 0)
  const saidas = -mes.filter((l) => l.valor < 0 && l.status !== 'terceiro').reduce((a, l) => a + l.valor, 0)
  const terc = -lancs.filter((l) => l.status === 'terceiro').reduce((a, l) => a + l.valor, 0)
  const porCat = CATEGORIAS.filter((c) => c.id !== 'receita').map((c) => ({ nome: c.nome, cor: c.cor, v: -mes.filter((l) => l.cat === c.id && l.valor < 0).reduce((a, l) => a + l.valor, 0) })).filter((f) => f.v > 0).sort((a, b) => b.v - a.v)
  const fatura = CARTOES.reduce((a, c) => a + c.aberta, 0) + -lancs.filter((l) => l.novo && CARTOES.some((c) => c.id === l.conta)).reduce((a, l) => a + l.valor, 0)
  if (carregando) return <><Cab eyebrow="Sábado, 26 de dezembro" titulo="Boa noite" /><div className="grade g-hero"><Esq h={200} /><Esq h={200} /></div><div className="grade g4" style={{ marginTop: 16 }}><Esq h={50} /><Esq h={50} /><Esq h={50} /><Esq h={50} /></div></>
  return (
    <>
      <Cab eyebrow="Sábado, 26 de dezembro" titulo="Boa noite, Guilherme"><button className="bt" onClick={() => ir('relatorios')}><Ic n="grafico" s={16} />Relatórios</button><button className="bt pri" onClick={abrirNovo}><Ic n="mais" s={16} w={2.2} />Lançar</button></Cab>
      <div className="grade g-hero">
        <section className="card hero">
          <div className="card-t"><span className="rot">Patrimônio líquido · contas + reserva − faturas</span><Selo tom="pos"><Ic n="seta-cima" s={11} w={2.6} />5,8% no mês</Selo></div>
          <div className="v"><Num v={PATRIMONIO[5]} /></div>
          <div style={{ color: 'var(--texto3)', fontSize: 13, marginBottom: 10 }}>+{brl(PATRIMONIO[5] - PATRIMONIO[4])} desde novembro</div>
          <AreaGrafico dados={PATRIMONIO} rotulos={MESES6} />
        </section>
        <section className="card">
          <div className="card-t"><h2>Próximos 14 dias</h2><button className="link" onClick={() => ir('contas')}>Ver contas</button></div>
          {PROXIMOS.slice(0, 5).map((p, i) => (
            <div key={i} className="linha" style={{ padding: '9px 6px' }}>
              <span className="tile" style={{ width: 40, height: 40, flexDirection: 'column', background: 'var(--realce)', fontSize: 10.5, fontWeight: 700, lineHeight: 1.1, color: 'var(--texto2)' }}><span style={{ fontSize: 15, color: 'var(--texto)' }}>{p.data.slice(8)}</span>{['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'][+p.data.slice(5, 7) - 1]}</span>
              <span className="meio"><b>{p.t}</b><small>{p.tipo === 'fatura' ? 'vencimento da fatura' : p.tipo === 'entrada' ? 'previsto' : 'conta fixa'}</small></span>
              <span className={'valor' + (p.v > 0 ? ' pos' : '')}>{p.v > 0 ? '+' : ''}{brl(p.v)}</span>
            </div>
          ))}
        </section>
      </div>
      <div className="grade g4" style={{ marginTop: 16 }}>
        <section className="card kpi click" onClick={() => ir('relatorios')}><div className="card-t"><h3>Entradas em dezembro</h3><Ic n="seta-baixo" s={16} /></div><div className="v num"><Num v={entradas} /></div><div className="s"><span className="delta pos">+4%</span>vs. novembro</div></section>
        <section className="card kpi click" onClick={() => ir('categorias')}><div className="card-t"><h3>Seus gastos</h3><Ic n="seta-cima" s={16} /></div><div className="v num"><Num v={saidas} /></div><div className="s"><span className="delta pos">−16%</span>vs. novembro</div></section>
        <section className="card kpi click" onClick={() => ir('contas')} style={{ viewTransitionName: 'fatura' }}><div className="card-t"><h3>Faturas abertas</h3><Ic n="cartao" s={16} /></div><div className="v num"><Num v={fatura} /></div><div className="barra-prog"><i className={fatura > 7000 ? 'alto' : ''} style={{ width: `${Math.min(100, (fatura / 9000) * 100)}%` }} /></div><div className="s" style={{ marginTop: 6 }}>teto do mês R$ 9.000</div></section>
        <section className="card kpi click" onClick={() => ir('lancamentos')}><div className="card-t"><h3>Outras pessoas te devem</h3><Ic n="pessoa" s={16} /></div><div className="v num"><Num v={terc} /></div><div className="s">Ana e Lari · não conta como receita</div></section>
      </div>
      <div className="grade g2" style={{ marginTop: 16 }}>
        <section className="card">
          <div className="card-t"><h2>Para onde foi o dinheiro</h2><button className="link" onClick={() => ir('categorias')}>Categorias</button></div>
          <div style={{ display: 'flex', gap: 22, alignItems: 'center', flexWrap: 'wrap' }}>
            <Rosca fatias={porCat} centro={<><small style={{ color: 'var(--texto3)', fontSize: 11 }}>dezembro</small><b style={{ fontSize: 18 }}>{curto(porCat.reduce((a, f) => a + f.v, 0))}</b></>} />
            <div className="legenda">{porCat.slice(0, 6).map((f) => <div key={f.nome}><i style={{ background: f.cor }} /><span>{f.nome}</span><b className="num">{brl(f.v, 0)}</b></div>)}</div>
          </div>
        </section>
        <section className="card">
          <div className="card-t"><h2>Recentes</h2><button className="link" onClick={() => ir('lancamentos')}>Ver todos</button></div>
          {lancs.slice(0, 5).map((l) => <LinhaLanc key={l.id} l={l} onClick={() => editar(l.id)} />)}
        </section>
      </div>
      <section className="card" style={{ marginTop: 16, display: 'flex', gap: 14, alignItems: 'center', background: 'linear-gradient(120deg, var(--marca-suave), transparent 60%), var(--cartao)' }}>
        <span className="tile" style={{ background: 'var(--marca)', color: 'var(--marca-tx)' }}><Ic n="raio" /></span>
        <div style={{ flex: 1, minWidth: 0 }}><b>Delivery subiu 32% em relação à média dos últimos 3 meses.</b><div style={{ color: 'var(--texto3)', fontSize: 13 }}>Insight automático a partir dos seus lançamentos (exemplo fictício).</div></div>
        <button className="bt" onClick={() => ir('categorias')}>Entender</button>
      </section>
    </>
  )
}

// ---------------- Lançamentos ----------------
export function Lancamentos({ lancs, editar, abrirNovo, atualizar }) {
  const avisar = useAviso()
  const [modo, setModo] = useState('tudo')
  const [q, setQ] = useState('')
  const [conta, setConta] = useState('')
  const [sel, setSel] = useState([])
  const sem = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  const filtrados = lancs.filter((l) => (modo === 'tudo' || (modo === 'saidas' && l.valor < 0) || (modo === 'entradas' && l.valor > 0) || (modo === 'revisar' && l.status === 'revisar')) && (!conta || l.conta === conta) && (!q || sem(l.desc + ' ' + catDe(l.cat).nome).includes(sem(q))))
  const dias = useMemo(() => { const m = {}; filtrados.forEach((l) => { (m[l.data] = m[l.data] || []).push(l) }); return Object.entries(m).sort((a, b) => b[0].localeCompare(a[0])) }, [filtrados])
  const total = filtrados.reduce((a, l) => a + l.valor, 0)
  const alternar = (id) => setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]))
  return (
    <>
      <Cab eyebrow="Tudo o que entrou e saiu" titulo="Lançamentos"><button className="bt"><Ic n="download" s={16} />Importar fatura</button><button className="bt pri" onClick={abrirNovo}><Ic n="mais" s={16} w={2.2} />Lançar<Kbd>N</Kbd></button></Cab>
      <div className="barra-ferr">
        <Segmentado rotulo="Mostrar" valor={modo} onChange={setModo} opcoes={[['tudo', 'Tudo'], ['saidas', 'Saídas'], ['entradas', 'Entradas'], ['revisar', `A revisar · ${lancs.filter((l) => l.status === 'revisar').length}`]]} />
        <label className="campo-busca"><Ic n="busca" s={16} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar descrição ou categoria" aria-label="Buscar lançamentos" /></label>
        {[...CARTOES, CONTAS[0]].map((c) => <button key={c.id} className={'chip' + (conta === c.id ? ' on' : '')} onClick={() => setConta(conta === c.id ? '' : c.id)}><Ic n={c.fecha ? 'cartao' : 'casa'} s={14} />{c.nome}{conta === c.id && <Ic n="x" s={12} w={2.4} />}</button>)}
        <button className="chip"><Ic n="filtro" s={14} />Mais filtros</button>
      </div>
      <section className={'card' + (sel.length ? ' selecionando' : '')} style={{ padding: 8 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 12px 4px', fontSize: 13, color: 'var(--texto3)' }}><span>{filtrados.length} lançamentos</span><span className="num">saldo do filtro <b style={{ color: 'var(--texto)' }}>{brl(total)}</b></span></div>
        {dias.length === 0 && <div style={{ padding: 40, textAlign: 'center', color: 'var(--texto3)' }}><Ic n="busca" s={28} /><p>Nada encontrado com estes filtros.</p></div>}
        {dias.map(([d, ls]) => (
          <div key={d}>
            <div className="dia-cab"><span>{d === HOJE ? 'Hoje' : diaLongo(d)}</span><span className="num">{brl(ls.reduce((a, l) => a + l.valor, 0))}</span></div>
            {ls.map((l) => <LinhaLanc key={l.id} l={l} onClick={() => editar(l.id)} sel={sel.includes(l.id)} onSel={() => alternar(l.id)} />)}
          </div>
        ))}
      </section>
      {sel.length > 0 && (
        <div className="barra-lote" role="toolbar" aria-label="Ações para os selecionados">
          <b style={{ fontSize: 13 }}>{sel.length} selecionado{sel.length > 1 ? 's' : ''}</b>
          <button className="bt" onClick={() => { sel.forEach((id) => atualizar(id, { cat: 'alim', sub: 'Mercado', status: 'ok' })); avisar(`${sel.length} lançamento(s) categorizados só nesta demonstração.`, 'demo'); setSel([]) }}><Ic n="grade" s={15} />Categorizar</button>
          <button className="bt" onClick={() => { sel.forEach((id) => atualizar(id, { pessoa: 'Ana', status: 'terceiro' })); avisar('Marcados como da Ana (só nesta demonstração).', 'demo'); setSel([]) }}><Ic n="pessoa" s={15} />É de alguém</button>
          <button className="bt-ic" onClick={() => setSel([])} aria-label="Limpar seleção"><Ic n="x" /></button>
        </div>
      )}
    </>
  )
}

// ---------------- Contas e cartões ----------------
export function Contas() {
  const [cartao, setCartao] = useState(CARTOES[0].id)
  const c = CARTOES.find((x) => x.id === cartao)
  const passos = [['Compras', `13/12 a 12/01`], ['Fechamento', '13/01'], ['Fatura', c.comp], ['Vencimento', c.venc], ['Pagamento', 'pendente']]
  return (
    <>
      <Cab eyebrow="Onde está o seu dinheiro" titulo="Contas e cartões"><button className="bt"><Ic n="mais" s={16} />Nova conta</button></Cab>
      <div className="grade g4">
        {CONTAS.map((k) => (
          <section key={k.id} className="card kpi">
            <div className="card-t"><h3>{k.nome}</h3><Selo>{k.banco}</Selo></div>
            <div className="v num"><Num v={k.saldo} /></div>
            <div style={{ color: k.tipo === 'investimento' ? 'var(--pos)' : 'var(--marca)' }}><Sparkline dados={k.serie} /></div>
          </section>
        ))}
      </div>
      <h2 style={{ fontFamily: 'var(--serif)', fontSize: 28, margin: '30px 0 14px' }}>Cartões</h2>
      <div className="grade g-hero">
        <div className="grade g2" style={{ alignContent: 'start' }}>
          {CARTOES.map((k) => (
            <button key={k.id} onClick={() => setCartao(k.id)} style={{ all: 'unset', cursor: 'pointer', borderRadius: 16, outline: cartao === k.id ? '2px solid var(--marca)' : 'none', outlineOffset: 3 }} aria-pressed={cartao === k.id} aria-label={`${k.nome}, fatura aberta ${brl(k.aberta)}`}>
              <div className={'cc ' + k.tom} style={k.id === 'itau-ct' ? { '--vt': 'fatura' } : undefined}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}><span className="chip-cc" /><span style={{ fontSize: 12, opacity: .8 }}>{k.banco}</span></div>
                <div><div style={{ fontSize: 11.5, opacity: .7 }}>Fatura aberta · {k.comp}</div><div className="cc-v num">{brl(k.aberta)}</div></div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}><span className="cc-n">•••• {k.final}</span><span style={{ fontSize: 12, opacity: .8 }}>{k.nome}</span></div>
              </div>
            </button>
          ))}
        </div>
        <section className="card" key={c.id}>
          <div className="card-t"><h2>Ciclo da fatura · {c.nome}</h2><Selo tom="aviso">aberta</Selo></div>
          <ol style={{ listStyle: 'none', margin: '6px 0 18px', padding: 0, display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0,1fr))', gap: 6 }}>
            {passos.map(([t, s], i) => <li key={t} style={{ textAlign: 'center' }}><div style={{ height: 4, borderRadius: 2, background: i === 0 ? 'var(--marca)' : 'var(--linha)', marginBottom: 8 }} /><b style={{ fontSize: 12.5 }}>{t}</b><div style={{ fontSize: 11.5, color: 'var(--texto3)' }}>{s}</div></li>)}
          </ol>
          <div className="grade g3" style={{ gap: 10 }}>
            <div><div style={{ fontSize: 12, color: 'var(--texto3)' }}>Fatura aberta</div><b className="num" style={{ fontSize: 18 }}>{brl(c.aberta)}</b></div>
            <div><div style={{ fontSize: 12, color: 'var(--texto3)' }}>Próxima</div><b className="num" style={{ fontSize: 18 }}>{brl(c.proxima)}</b></div>
            <div><div style={{ fontSize: 12, color: 'var(--texto3)' }}>Limite livre</div><b className="num" style={{ fontSize: 18 }}>{brl(c.limite - c.aberta - c.proxima, 0)}</b></div>
          </div>
          <div className="barra-prog" style={{ height: 8 }}><i style={{ width: `${((c.aberta + c.proxima) / c.limite) * 100}%` }} /></div>
          <div style={{ fontSize: 12, color: 'var(--texto3)', marginTop: 6 }}>Usando {Math.round(((c.aberta + c.proxima) / c.limite) * 100)}% do limite de {brl(c.limite, 0)} · fecha dia {c.fecha}, vence dia {c.vence}</div>
        </section>
      </div>
    </>
  )
}

// ---------------- Categorias ----------------
export function Categorias({ lancs }) {
  const [aberta, setAberta] = useState(null)
  const gasto = (id) => -lancs.filter((l) => l.cat === id && l.valor < 0 && l.data.startsWith('2026-12')).reduce((a, l) => a + l.valor, 0)
  return (
    <>
      <Cab eyebrow="Orçamento do mês" titulo="Categorias"><button className="bt"><Ic n="mais" s={16} />Nova categoria</button></Cab>
      <div className="grade g3">
        {CATEGORIAS.filter((c) => c.id !== 'receita').map((c, i) => {
          const g = gasto(c.id), p = c.orc ? g / c.orc : 0
          return (
            <section key={c.id} className={'card click' + (aberta === c.id ? ' sel' : '')} onClick={() => setAberta(aberta === c.id ? null : c.id)} style={{ animationDelay: `${i * 35}ms` }} role="button" tabIndex={0} aria-expanded={aberta === c.id} onKeyDown={(e) => e.key === 'Enter' && setAberta(aberta === c.id ? null : c.id)}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <span className="tile" style={{ background: c.cor + '22', color: c.cor }}><Ic n={c.ic} /></span>
                <div style={{ flex: 1, minWidth: 0 }}><b>{c.nome}</b><div style={{ fontSize: 12, color: 'var(--texto3)' }}>{c.subs.length} subcategorias</div></div>
                <div style={{ textAlign: 'right' }}><b className="num">{brl(g, 0)}</b><div style={{ fontSize: 12, color: p > 1 ? 'var(--neg)' : 'var(--texto3)' }}>de {brl(c.orc, 0)}</div></div>
              </div>
              <div className="barra-prog"><i className={p > 1 ? 'alto' : ''} style={{ width: `${Math.min(100, p * 100)}%`, background: p > 1 ? undefined : c.cor }} /></div>
              {aberta === c.id && <div style={{ marginTop: 12, display: 'flex', flexWrap: 'wrap', gap: 6, animation: 'sobe 240ms var(--curva) backwards' }}>{c.subs.map((s) => <Selo key={s}>{s}</Selo>)}</div>}
            </section>
          )
        })}
      </div>
    </>
  )
}

// ---------------- Relatórios ----------------
export function Relatorios() {
  const avisar = useAviso()
  const [aba, setAba] = useState('fluxo')
  return (
    <>
      <Cab eyebrow="Últimos 6 meses" titulo="Relatórios"><button className="bt" onClick={() => avisar('Exportação desativada na demonstração.', 'demo')}><Ic n="download" s={16} />Exportar</button></Cab>
      <div className="barra-ferr"><Segmentado rotulo="Relatório" valor={aba} onChange={setAba} opcoes={[['fluxo', 'Fluxo de caixa'], ['cat', 'Por categoria'], ['tabela', 'Mês a mês']]} /></div>
      <div key={aba} style={{ animation: 'sobe 280ms var(--curva) backwards' }}>
        {aba === 'fluxo' && <section className="card">
          <div className="card-t"><h2>Entradas e saídas</h2><div style={{ display: 'flex', gap: 14, fontSize: 12.5, color: 'var(--texto2)' }}><span><i style={{ display: 'inline-block', width: 9, height: 9, borderRadius: 2, background: 'var(--pos)', marginRight: 6 }} />Entradas</span><span><i style={{ display: 'inline-block', width: 9, height: 9, borderRadius: 2, background: 'var(--marca)', marginRight: 6 }} />Saídas</span></div></div>
          <Barras grupos={MESES6.map((_, i) => [FLUXO.entradas[i], FLUXO.saidas[i]])} rotulos={MESES6} cores={['var(--pos)', 'var(--marca)']} h={260} />
        </section>}
        {aba === 'cat' && <div className="grade g2">{CATEGORIAS.filter((c) => c.orc).slice(0, 6).map((c, i) => <section key={c.id} className="card kpi"><div className="card-t"><h3>{c.nome}</h3><span style={{ color: c.cor }}><Ic n={c.ic} s={16} /></span></div><div className="v num">{brl(c.orc * (0.6 + (i % 3) * 0.2), 0)}</div><div style={{ color: c.cor }}><Sparkline dados={[3, 5, 4, 6, 5, 4 + i].map((v) => v * c.orc / 10)} /></div></section>)}</div>}
        {aba === 'tabela' && <section className="card rolagem"><table className="tab"><thead><tr><th>Mês</th><th className="r">Entradas</th><th className="r">Saídas</th><th className="r">Saldo</th><th className="r">Taxa de poupança</th></tr></thead><tbody>{MESES6.map((m, i) => { const s = FLUXO.entradas[i] - FLUXO.saidas[i]; return <tr key={m}><td style={{ textTransform: 'capitalize' }}>{m}</td><td className="r num">{brl(FLUXO.entradas[i], 0)}</td><td className="r num">{brl(FLUXO.saidas[i], 0)}</td><td className="r num" style={{ color: s >= 0 ? 'var(--pos)' : 'var(--neg)' }}>{brl(s, 0)}</td><td className="r"><Selo tom={s / FLUXO.entradas[i] > 0.2 ? 'pos' : 'neutro'}>{Math.round((s / FLUXO.entradas[i]) * 100)}%</Selo></td></tr> })}</tbody></table></section>}
      </div>
      <p style={{ color: 'var(--texto3)', fontSize: 12.5, marginTop: 14 }}>Valores fictícios da demonstração.</p>
    </>
  )
}

// ---------------- Histórico ----------------
export function Historico() {
  const [f, setF] = useState('todos')
  const lista = HISTORICO.filter((h) => f === 'todos' || (f === 'voce' ? h.quem === 'Você' : h.quem === 'Sistema'))
  const dias = {}; lista.forEach((h) => { (dias[h.quando.slice(0, 10)] = dias[h.quando.slice(0, 10)] || []).push(h) })
  return (
    <>
      <Cab eyebrow="Cada alteração fica registrada" titulo="Histórico financeiro" />
      <div className="barra-ferr"><Segmentado rotulo="Quem" valor={f} onChange={setF} opcoes={[['todos', 'Tudo'], ['voce', 'Feito por você'], ['sistema', 'Automático']]} /></div>
      <section className="card">
        {Object.entries(dias).map(([d, hs]) => (
          <div key={d} style={{ marginBottom: 8 }}>
            <div className="dia-cab" style={{ position: 'static', background: 'none' }}>{d === HOJE ? 'Hoje' : diaLongo(d)}</div>
            {hs.map((h, i) => (
              <div key={i} className="linha" style={{ alignItems: 'flex-start' }}>
                <span className="tile" style={{ width: 32, height: 32, background: h.quem === 'Você' ? 'var(--marca-suave)' : 'var(--realce)', color: h.quem === 'Você' ? 'var(--marca)' : 'var(--texto3)' }}><Ic n={h.quem === 'Você' ? 'editar' : 'raio'} s={15} /></span>
                <span className="meio"><b>{h.acao} · <span style={{ fontWeight: 500 }}>{h.alvo}</span></b><small>{h.de && <><s>{h.de}</s> → </>}{h.para} · via {h.via}</small></span>
                <small style={{ color: 'var(--texto3)' }} className="num">{h.quando.slice(11)}</small>
              </div>
            ))}
          </div>
        ))}
      </section>
    </>
  )
}

// ---------------- Negócio (Maison PYSK) ----------------
export function Negocio() {
  const N = NEGOCIO
  const [aba, setAba] = useState('vendas')
  return (
    <>
      <Cab eyebrow="Maison PYSK · dezembro" titulo="Negócio"><button className="bt pri"><Ic n="mais" s={16} w={2.2} />Nova venda</button></Cab>
      <div className="grade g4">
        <section className="card kpi"><div className="card-t"><h3>Faturado</h3></div><div className="v num"><Num v={N.kpis.faturado} /></div><div className="s">{N.kpis.pedidos} pedidos</div></section>
        <section className="card kpi"><div className="card-t"><h3>Lucro</h3></div><div className="v num"><Num v={N.kpis.lucro} /></div><div className="s"><span className="delta pos">margem {Math.round(N.kpis.margem * 100)}%</span></div></section>
        <section className="card kpi"><div className="card-t"><h3>Ticket médio</h3></div><div className="v num"><Num v={N.kpis.ticket} /></div><div className="s">por pedido</div></section>
        <section className="card kpi"><div className="card-t"><h3>Vendas · 14 dias</h3></div><div style={{ color: 'var(--marca)', marginTop: 6 }}><Sparkline dados={N.vendas14} h={50} /></div></section>
      </div>
      <div className="barra-ferr" style={{ marginTop: 22 }}><Segmentado rotulo="Ver" valor={aba} onChange={setAba} opcoes={[['vendas', 'Vendas'], ['estoque', 'Estoque'], ['clientes', 'Recompra']]} /></div>
      <div key={aba} style={{ animation: 'sobe 280ms var(--curva) backwards' }}>
        {aba === 'vendas' && <section className="card rolagem"><table className="tab"><thead><tr><th>Pedido</th><th>Cliente</th><th>Perfume</th><th>Data</th><th>Status</th><th className="r">Valor</th></tr></thead><tbody>{N.vendas.map((v) => <tr key={v.id}><td className="num"><b>{v.id}</b></td><td>{v.cliente}</td><td>{v.perfume}</td><td>{dataCurta(v.data)}</td><td><Selo tom={v.status === 'Pago' ? 'pos' : 'aviso'}>{v.status}</Selo></td><td className="r num">{brl(v.valor, 0)}</td></tr>)}</tbody></table></section>}
        {aba === 'estoque' && <div className="grade g2">{N.estoque.map((e) => <section key={e.nome} className="card" style={{ display: 'flex', gap: 14, alignItems: 'center' }}><svg width="46" height="60" viewBox="14 10 28 48" aria-hidden="true"><rect x="23" y="12" width="10" height="7" rx="1.5" fill="currentColor" opacity=".35" /><rect x="15" y="19" width="26" height="36" rx="6" fill="none" stroke="currentColor" strokeOpacity=".35" /><rect x="16.5" y={53.5 - Math.min(33, e.prontos * 9)} width="23" height={Math.min(33, e.prontos * 9)} rx="4" fill={e.prontos <= 1 ? 'var(--neg)' : 'var(--marca)'} /></svg><div style={{ flex: 1 }}><b>{e.nome}</b><div style={{ fontSize: 12.5, color: 'var(--texto3)' }}>{e.mac ? `${e.mac} macerando · ${e.dias} dias` : 'nada macerando'}</div></div><Selo tom={e.prontos <= 1 ? 'neg' : 'pos'}>{e.prontos} prontos</Selo></section>)}</div>}
        {aba === 'clientes' && <section className="card">{['Cliente A', 'Cliente C'].map((n, i) => <div key={n} className="linha"><span className="tile" style={{ background: 'var(--marca-suave)', color: 'var(--marca)', borderRadius: '50%' }}>{n.slice(-1)}</span><span className="meio"><b>{n}</b><small>perfume deve acabar em {i ? 9 : 3} dias</small></span><button className="bt">Chamar no WhatsApp</button></div>)}</section>}
      </div>
    </>
  )
}

// ---------------- Configurações ----------------
export function Config({ tema, setTema, mov, setMov, dens, setDens, simularCarregamento, ir }) {
  const avisar = useAviso()
  const [sec, setSec] = useState('aparencia')
  const [notif, setNotif] = useState({ fatura: true, recompra: true, resumo: false })
  const SEC = [['aparencia', 'Aparência', 'sol'], ['notif', 'Notificações', 'sino'], ['cartoes', 'Cartões e contas', 'cartao'], ['dados', 'Dados e exportação', 'download']]
  const Linha = ({ t, s, children }) => <div className="linha" style={{ padding: '14px 4px', borderBottom: '1px solid var(--linha)', borderRadius: 0 }}><span className="meio"><b>{t}</b>{s && <small style={{ whiteSpace: 'normal' }}>{s}</small>}</span>{children}</div>
  return (
    <>
      <Cab eyebrow="Do seu jeito" titulo="Configurações" />
      <div className="grade" style={{ gridTemplateColumns: 'minmax(0, 220px) minmax(0, 1fr)' }}>
        <nav className="card" style={{ padding: 8, alignSelf: 'start' }} aria-label="Seções">{SEC.map(([k, t, ic]) => <button key={k} className={'nav-it' + (sec === k ? ' on' : '')} onClick={() => setSec(k)}><span className="ic"><Ic n={ic} s={16} /></span>{t}</button>)}</nav>
        <section className="card" key={sec} style={{ animation: 'sobe 240ms var(--curva) backwards' }}>
          {sec === 'aparencia' && <>
            <Linha t="Tema" s="Escuro é o padrão da proposta; o claro segue as mesmas cores da marca."><Segmentado rotulo="Tema" valor={tema} onChange={setTema} opcoes={[['escuro', 'Escuro'], ['claro', 'Claro']]} /></Linha>
            <Linha t="Densidade das listas" s="Compacta mostra mais lançamentos por tela."><Segmentado rotulo="Densidade" valor={dens} onChange={setDens} opcoes={[['confortavel', 'Confortável'], ['compacta', 'Compacta']]} /></Linha>
            <Linha t="Reduzir movimento" s="Desliga transições e contadores. O app também respeita a opção do sistema."><button className={'chave' + (mov === 'reduzido' ? ' on' : '')} role="switch" aria-checked={mov === 'reduzido'} aria-label="Reduzir movimento" onClick={() => setMov(mov === 'reduzido' ? 'normal' : 'reduzido')} /></Linha>
            <Linha t="Ver telas de carregamento" s="Mostra por 1,4 s o esqueleto que aparece enquanto os dados chegam."><button className="bt" onClick={() => { simularCarregamento(); ir('visao') }}>Simular</button></Linha>
          </>}
          {sec === 'notif' && Object.entries({ fatura: ['Fatura vence amanhã', 'Aviso no celular um dia antes do vencimento.'], recompra: ['Cliente perto de recomprar', 'Quando o perfume de alguém deve estar acabando.'], resumo: ['Resumo do mês no dia 1º', 'Fechamento animado com os números do mês.'] }).map(([k, [t, s]]) => <Linha key={k} t={t} s={s}><button className={'chave' + (notif[k] ? ' on' : '')} role="switch" aria-checked={notif[k]} aria-label={t} onClick={() => setNotif({ ...notif, [k]: !notif[k] })} /></Linha>)}
          {sec === 'cartoes' && CARTOES.map((c) => <Linha key={c.id} t={c.nome} s={`Fecha dia ${c.fecha} · vence dia ${c.vence} · limite ${brl(c.limite, 0)}`}><button className="bt" onClick={() => avisar('Edição desativada na demonstração.', 'demo')}>Editar</button></Linha>)}
          {sec === 'dados' && <><Linha t="Exportar planilha" s="Todos os lançamentos, faturas e terceiros em Excel."><button className="bt" onClick={() => avisar('Exportação desativada na demonstração.', 'demo')}><Ic n="download" s={15} />Exportar</button></Linha><Linha t="Lixeira" s="Lançamentos excluídos ficam aqui e podem voltar."><Selo>3 itens (exemplo)</Selo></Linha></>}
        </section>
      </div>
    </>
  )
}
