// Cobrança do mês: o que a pessoa tem para pagar numa fatura, com imagem pronta para mandar no WhatsApp.
// Só lê os dados que o app já calculou (Terceiros); não grava nada.
import React, { useEffect, useMemo, useRef, useState } from 'react'
import { useStore, Modal, Field, Select } from '../../components/ui.jsx'
import { brl, dt } from '../../lib/format.js'
import { nomeMes, nomeMesLongo, cartaoDaConta, datasFatura } from '../../lib/financas.js'

const limpar = (s) => String(s || '').replace(/\s+/g, ' ').trim()

// Monta as linhas de um mês: compras já lançadas (com o que falta) + parcelas previstas (fatura ainda não importada)
export function linhasDoMes(F, x, comp) {
  const reais = x.itens.filter((i) => i.competencia === comp && !['Conciliado', 'Cancelado'].includes(i.status))
    .map((i) => ({ id: i.id, data: i.data, desc: limpar(i.descricao), parcela: i.parcela || '', conta: i.conta, valor: i.g, recebido: i.recebidoItem || 0, falta: i.abertoItem ?? i.g, previsto: false, venc: i.vencimento }))
  const prev = (x.previstoItens || []).filter((i) => i.comp === comp)
    .map((i, k) => ({ id: i.id + '-p' + k, data: i.data, desc: limpar(i.descricao), parcela: i.parcelaFutura || '', conta: i.conta, valor: i.valor, recebido: 0, falta: i.valor, previsto: true }))
  const linhas = [...reais, ...prev].sort((a, b) => a.data.localeCompare(b.data))
  const contas = [...new Set(linhas.map((l) => l.conta))]
  const venc = linhas.find((l) => l.venc)?.venc || (() => { const c = cartaoDaConta(F, contas[0]); return c ? datasFatura(c, comp).vencimento : null })()
  const tot = (k) => Math.round(linhas.reduce((a, l) => a + l[k], 0) * 100) / 100
  return { linhas, contas, venc, total: tot('valor'), recebido: tot('recebido'), falta: tot('falta'), temPrevisto: prev.length > 0 }
}

// Desenha o extrato numa imagem (canvas), no visual do app
function desenhar(canvas, { pessoa, comp, dados, deQuem }) {
  const W = 1080, P = 64, LH = 92
  const H = 420 + Math.max(1, dados.linhas.length) * LH + 300
  canvas.width = W; canvas.height = H
  const c = canvas.getContext('2d')
  const serif = '"Cormorant Garamond", Georgia, serif', sans = 'Inter, "Segoe UI", Arial, sans-serif'
  const corta = (txt, max) => { let t = txt; if (c.measureText(t).width <= max) return t; while (t.length > 1 && c.measureText(t + '…').width > max) t = t.slice(0, -1); return t + '…' }
  c.fillStyle = '#141413'; c.fillRect(0, 0, W, H)
  c.fillStyle = '#b08d57'; c.fillRect(0, 0, W, 10)
  // cabeçalho
  c.fillStyle = '#e7c98f'; c.font = `600 30px ${sans}`; c.fillText('FATURA DO CARTÃO', P, 92)
  c.fillStyle = '#f3ecdd'; c.font = `600 76px ${serif}`; c.fillText(nomeMesLongo(comp).replace(/^./, (m) => m.toUpperCase()), P, 178)
  c.fillStyle = '#a39b8b'; c.font = `400 32px ${sans}`
  c.fillText(`${dados.contas.join(' + ') || 'Cartão'}${dados.venc ? ` · vence ${dt(dados.venc)}` : ''}`, P, 232)
  c.fillStyle = '#f3ecdd'; c.font = `600 40px ${sans}`; c.fillText(pessoa, P, 318)
  c.fillStyle = '#a39b8b'; c.font = `400 28px ${sans}`; c.fillText(`${dados.linhas.length} compra(s) no meu cartão`, P, 358)
  c.strokeStyle = '#2c2a25'; c.lineWidth = 2; c.beginPath(); c.moveTo(P, 392); c.lineTo(W - P, 392); c.stroke()
  // linhas
  let y = 392
  for (const l of dados.linhas) {
    y += LH
    c.textAlign = 'left'
    c.fillStyle = '#f3ecdd'; c.font = `600 32px ${sans}`; c.fillText(corta(l.desc, W - 2 * P - 300), P, y - 40)
    c.fillStyle = '#a39b8b'; c.font = `400 26px ${sans}`
    c.fillText([dt(l.data), l.parcela ? `parcela ${l.parcela}` : null, l.previsto ? 'prevista' : null, l.recebido > 0.009 && l.falta > 0.009 ? `já pago ${brl(l.recebido)}` : null, l.falta < 0.01 && !l.previsto ? 'pago' : null].filter(Boolean).join(' · '), P, y - 6)
    c.textAlign = 'right'; c.fillStyle = l.falta < 0.01 && !l.previsto ? '#8fd1a5' : '#f3ecdd'; c.font = `600 34px ${sans}`
    c.fillText(brl(l.falta < 0.01 && !l.previsto ? l.valor : l.falta), W - P, y - 24)
    c.strokeStyle = '#24221e'; c.beginPath(); c.moveTo(P, y + 18); c.lineTo(W - P, y + 18); c.stroke()
  }
  if (!dados.linhas.length) { c.fillStyle = '#a39b8b'; c.font = `400 30px ${sans}`; c.textAlign = 'left'; c.fillText('Nenhuma compra nesta fatura.', P, y + 60); y += LH }
  // total
  y += 70
  c.fillStyle = '#1f1d19'; c.fillRect(P - 8, y, W - 2 * P + 16, 170)
  c.textAlign = 'left'; c.fillStyle = '#a39b8b'; c.font = `600 26px ${sans}`; c.fillText(dados.recebido > 0.009 ? 'FALTA PAGAR' : 'TOTAL A PAGAR', P + 28, y + 58)
  if (dados.recebido > 0.009) { c.font = `400 26px ${sans}`; c.fillText(`de ${brl(dados.total)} · já pago ${brl(dados.recebido)}`, P + 28, y + 140) }
  c.textAlign = 'right'; c.fillStyle = '#e7c98f'; c.font = `700 72px ${serif}`; c.fillText(brl(dados.falta), W - P - 28, y + 112)
  c.textAlign = 'left'; c.fillStyle = '#6f685b'; c.font = `400 24px ${sans}`
  c.fillText(`${deQuem ? deQuem + ' · ' : ''}gerado em ${new Date().toLocaleDateString('pt-BR')}${dados.temPrevisto ? ' · parcelas previstas podem mudar' : ''}`, P, H - 44)
}

export default function CobrancaMes({ x, onFechar }) {
  const { F, perfil, notify } = useStore()
  const corte = F.config.terceiros_corte
  const meses = useMemo(() => [...new Set([
    ...x.itens.filter((i) => i.competencia >= corte && !['Conciliado', 'Cancelado'].includes(i.status)).map((i) => i.competencia),
    ...(x.previstoItens || []).map((i) => i.comp),
  ])].sort(), [x, corte])
  const primeiroAberto = meses.find((m) => linhasDoMes(F, x, m).falta > 0.009) || meses[meses.length - 1]
  const [comp, setComp] = useState(primeiroAberto || '')
  const dados = useMemo(() => (comp ? linhasDoMes(F, x, comp) : null), [F, x, comp])
  const canvas = useRef(null)
  const [url, setUrl] = useState('')
  const deQuem = (perfil?.nome || '').split(' ')[0]
  useEffect(() => {
    if (!dados || !canvas.current) return
    let vivo = true
    const pronto = document.fonts?.ready || Promise.resolve()
    pronto.then(() => { if (!vivo) return; desenhar(canvas.current, { pessoa: x.pessoa, comp, dados, deQuem }); setUrl(canvas.current.toDataURL('image/png')) })
    return () => { vivo = false }
  }, [dados, comp, x.pessoa, deQuem])

  const mensagem = dados ? `Oi, ${x.pessoa}! Segue o que ficou no meu cartão na fatura de ${nomeMesLongo(comp)}${dados.venc ? ` (vence ${dt(dados.venc)})` : ''}: ${dados.recebido > 0.009 ? `falta ${brl(dados.falta)} de ${brl(dados.total)}` : `total ${brl(dados.falta)}`}. Obrigado!` : ''
  const nomeArq = `cobranca_${x.pessoa.replace(/[^\p{L}\p{N}]+/gu, '_')}_${comp}.png`
  const arquivo = () => new Promise((res) => canvas.current.toBlob((b) => res(new File([b], nomeArq, { type: 'image/png' })), 'image/png'))
  const podeCompartilhar = typeof navigator !== 'undefined' && !!navigator.share

  const enviar = async () => {
    try {
      const f = await arquivo()
      if (navigator.canShare && navigator.canShare({ files: [f] })) { await navigator.share({ files: [f], text: mensagem, title: 'Cobrança' }); return }
      await copiarImagem(); notify('Este aparelho não envia imagem direto. A imagem foi copiada: abra a conversa no WhatsApp e cole (Ctrl+V).')
    } catch (e) { if (e?.name !== 'AbortError') notify('Não consegui compartilhar: ' + e.message, 'erro') }
  }
  const copiarImagem = async () => {
    const f = await arquivo()
    if (!window.ClipboardItem || !navigator.clipboard?.write) throw new Error('copiar imagem não é suportado neste navegador; use Baixar imagem')
    await navigator.clipboard.write([new window.ClipboardItem({ 'image/png': f })])
  }
  const copiar = async () => { try { await copiarImagem(); notify('Imagem copiada. No WhatsApp, cole com Ctrl+V.') } catch (e) { notify(e.message, 'erro') } }
  const copiarTexto = async () => { try { await navigator.clipboard.writeText(mensagem); notify('Mensagem copiada.') } catch (e) { notify('Não consegui copiar a mensagem.', 'erro') } }
  const baixar = () => { const a = document.createElement('a'); a.href = url; a.download = nomeArq; a.click() }

  return (
    <Modal title={`Cobrança · ${x.pessoa}`} onClose={onFechar}>
      {meses.length === 0 ? <p className="note">{x.pessoa} não tem compras a partir da fatura de {nomeMes(corte)}.</p> : <>
        <div className="cob-topo">
          <Field label="Fatura (mês de competência)"><Select value={comp} onChange={setComp} options={meses.map((m) => { const d = linhasDoMes(F, x, m); return { v: m, l: `${nomeMesLongo(m)} · ${d.falta > 0.009 ? brl(d.falta) : 'pago'}${d.temPrevisto && !d.linhas.some((l) => !l.previsto) ? ' (prevista)' : ''}` } })} /></Field>
        </div>
        <div className="cob-previa">
          <canvas ref={canvas} className="cob-canvas" role="img" aria-label={`Extrato de ${x.pessoa} na fatura de ${nomeMesLongo(comp)}: ${brl(dados?.falta || 0)}`} />
        </div>
        <p className="cob-msg"><b>Mensagem:</b> {mensagem}</p>
        <div className="modal-foot cob-acoes">
          <button className="ghost" onClick={baixar}>Baixar imagem</button>
          <button className="ghost" onClick={copiar}>Copiar imagem</button>
          <button className="ghost" onClick={copiarTexto}>Copiar mensagem</button>
          {podeCompartilhar && <button className="primary" onClick={enviar}>Enviar (WhatsApp…)</button>}
        </div>
        <p className="note">No celular, “Enviar” abre a lista de apps: escolha o WhatsApp e a conversa, e a imagem vai junto com a mensagem. No computador, use “Copiar imagem” e cole na conversa do WhatsApp Web.</p>
      </>}
    </Modal>
  )
}
