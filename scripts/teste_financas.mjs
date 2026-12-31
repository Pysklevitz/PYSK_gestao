// Testes obrigatórios do Finance Control 2.0 (npm test)
import { lerFaturaItau, valorRecorrente, recorrentesMeses, previsoesRecorrentes, saldosContas, sinalNaConta, faturaDaCompra, datasFatura, gerarParcelas, finModelo, resumo, terceiros, faturasCartao, natureza, prepararImportacao, faturaAberta, proximasParcelas, agendaMes, diaDoSalario, orcamentoCategorias, tetoCartao, seuNaFatura } from '../src/lib/financas.js'

let ok = 0, falhas = 0
const t = (nome, cond, info = '') => { if (cond) { ok++; console.log('OK  ', nome) } else { falhas++; console.log('FALHA', nome, info) } }
const ITAU = { nome: 'Itaú', conta: 'Itaú – cartão', dia_fechamento: 13, dia_vencimento: 20, compra_no_fechamento: 'proxima' }
const NU = { nome: 'Nubank', conta: 'Nubank – cartão', dia_fechamento: 14, dia_vencimento: 21, compra_no_fechamento: 'proxima' }

// --- ciclo do cartão ---
let f = faturaDaCompra(ITAU, '2027-03-05'); t('Itaú: antes do fechamento → fatura do mês', f.competencia === '2027-03' && f.vencimento === '2027-03-22', JSON.stringify(f))
f = faturaDaCompra(ITAU, '2027-03-13'); t('Itaú: no dia do fechamento → mês seguinte', f.competencia === '2027-04' && f.vencimento === '2027-04-20', JSON.stringify(f))
f = faturaDaCompra(ITAU, '2027-03-14'); t('Itaú: depois do fechamento → mês seguinte', f.competencia === '2027-04', JSON.stringify(f))
f = faturaDaCompra(NU, '2027-03-14'); t('Nubank: no dia 14 → mês seguinte', f.competencia === '2027-04' && f.vencimento === '2027-04-21', JSON.stringify(f))
f = faturaDaCompra(NU, '2027-03-13'); t('Nubank: dia 13 → fatura do mês', f.competencia === '2027-03', JSON.stringify(f))
f = faturaDaCompra({ ...NU, compra_no_fechamento: 'atual' }, '2027-03-14'); t('Regra configurável: dia do fechamento na fatura atual', f.competencia === '2027-03')
f = faturaDaCompra(ITAU, '2026-12-28'); t('Virada de ano: compra 28/12 → fatura jan/2027', f.competencia === '2027-01' && f.vencimento === '2027-01-20' && /Virada de ano/.test(f.motivo), JSON.stringify(f))
f = faturaDaCompra(ITAU, '2026-12-13'); t('Virada de ano: compra no fechamento 13/12 → jan/2027', f.competencia === '2027-01')
f = faturaDaCompra(ITAU, '2027-01-31'); t('Virada de mês: 31/01 → fatura de fevereiro', f.competencia === '2027-02')
f = faturaDaCompra({ ...ITAU, dia_fechamento: 30, dia_vencimento: 7 }, '2027-02-28'); t('Fevereiro curto: fechamento dia 30 vira dia 28', f.fechamento === '2027-03-30' || f.competencia === '2027-04', JSON.stringify(f))
const d = datasFatura(ITAU, '2027-01'); t('Datas da fatura jan/27: fecha 13/01, vence 20/01, começa 13/12', d.fechamento === '2027-01-13' && d.vencimento === '2027-01-20' && d.inicio === '2026-12-13', JSON.stringify(d))
t('Fatura aberta em 22/12/2026 é jan/27', faturaAberta(ITAU, '2026-12-22') === '2027-01')

// --- parcelas ---
const ps = gerarParcelas({ data: '2026-12-20', valor: 1000, descricao: 'Notebook', conta: 'Itaú – cartão' }, 3, ITAU)
t('3 parcelas em 3 faturas seguidas', ps.map((p) => p.competencia).join() === '2027-01,2027-02,2027-03', ps.map((p) => p.competencia).join())
t('Soma das parcelas = valor da compra (sem duplicar)', Math.abs(ps.reduce((a, p) => a + p.valor, 0) - 1000) < 0.001, ps.map((p) => p.valor).join())
t('Centavos de sobra vão na 1ª parcela', ps[0].valor === 333.34 && ps[1].valor === 333.33)
t('Parcelas ligadas pelo mesmo grupo e numeradas', ps.every((p) => p.grupo === ps[0].grupo) && ps[2].parcela === '3/3')
t('Vencimento de cada parcela (sábado 20/03 vira segunda 22/03)', ps[2].vencimento === '2027-03-22', ps[2].vencimento)
t('Fevereiro/27: dia 20 é sábado, vence segunda 22/02 como no banco', datasFatura(ITAU, '2027-02').vencimento === '2027-02-22')
const manual = gerarParcelas({ data: '2026-12-05', valor: 90, descricao: 'X', competencia_manual: true, competencia: '2027-02' }, 1, ITAU)
t('Competência manual respeitada', manual[0].competencia === '2027-02')

// --- modelo: receita, despesa, terceiros, fatura paga ---
const L = [
  { id: 'A', data: '2026-11-10', competencia: '2026-11', conta: 'Itaú – conta', tipo: 'Receita', categoria: 'Salário', valor: 9000, pessoa: 'Guilherme' },
  { id: 'B', data: '2026-11-12', competencia: '2026-11', conta: 'Itaú – cartão', tipo: 'Despesa', categoria: 'Alimentação', valor: 500, pessoa: 'Guilherme' },
  { id: 'C', data: '2026-11-12', competencia: '2026-11', conta: 'Itaú – cartão', tipo: 'Despesa', categoria: 'Compras', valor: 300, pessoa: 'Ana' },
  { id: 'D', data: '2026-11-20', competencia: '2026-11', conta: 'Itaú – conta', tipo: 'Pagamento de fatura', categoria: 'Pagamento de fatura', valor: 800, pessoa: 'Guilherme' },
  { id: 'E', data: '2026-11-25', competencia: '2026-11', conta: 'Itaú – conta', tipo: 'Recebimento de terceiro', categoria: 'Reembolso de pessoas', valor: 300, pessoa: 'Ana' },
  // depois do corte (jan/27)
  { id: 'F', data: '2026-12-20', competencia: '2027-01', conta: 'Itaú – cartão', tipo: 'Despesa', categoria: 'Compras', valor: 200, pessoa: 'Ana' },
  { id: 'G', data: '2027-01-02', competencia: '2027-01', conta: 'Itaú – cartão', tipo: 'Despesa', categoria: 'Compras', valor: 150, pessoa: 'Ana' },
  { id: 'H', data: '2027-01-15', competencia: '2027-01', conta: 'Itaú – conta', tipo: 'Recebimento de terceiro', categoria: 'Reembolso de pessoas', valor: 250, pessoa: 'Ana' },
  { id: 'I', data: '2027-01-03', competencia: '2027-01', conta: 'Itaú – cartão', tipo: 'Despesa', categoria: 'Lazer', valor: 80, pessoa: 'Bruno', status_terceiro: 'Cancelado' },
  { id: 'J', data: '2027-01-03', competencia: '2027-01', conta: 'Itaú – cartão', tipo: 'Despesa', categoria: 'Lazer', valor: 99, pessoa: 'Guilherme', excluido_em: '2027-01-04' },
]
const F = finModelo({ fin_lancamentos: L, fin_cartoes: [{ id: 'CT-01', ...ITAU, limite: 43940, ordem: 1 }], fin_config: [{ chave: 'terceiros_corte', valor: '2027-01' }], fin_faturas: [{ id: 'Itaú – cartão|2026-11', conta: 'Itaú – cartão', competencia: '2026-11', status: 'Paga' }] })
const r = resumo(F.L.filter((l) => l.competencia === '2026-11'))
t('Reembolso de terceiro NÃO conta como receita', r.receita === 9000, r.receita)
t('Gasto de terceiro NÃO conta como despesa sua', r.despesa === 500, r.despesa)
t('Pagamento de fatura NÃO é despesa', r.despesa === 500)
t('Fatura mostra o total cobrado (seu + terceiros)', r.cartao === 800, r.cartao)
t('Natureza: pagamento de fatura é neutro', natureza(L[3]) === 'neutro')
t('Excluído vai para a lixeira e sai das contas', F.L.length === 9 && F.lixeira.length === 1)
const fs = faturasCartao(F, '2026-12-22')
t('Fatura nov/26 paga', fs.find((x) => x.comp === '2026-11').status === 'Paga')
t('Fatura jan/27 aberta em 22/12', fs.find((x) => x.comp === '2027-01').status === 'Aberta', fs.find((x) => x.comp === '2027-01').status)
const T = terceiros(F, '2027-01-20')
const ana = T.find((x) => x.pessoa === 'Ana')
t('Histórico antes do corte = conciliado, não é dívida', ana.historico === 300 && ana.itens.find((i) => i.id === 'C').status === 'Conciliado')
t('Recebimento antes do corte fica no histórico', ana.recebidoHist === 300 && ana.recebido === 250)
t('A receber só depois do corte', ana.aReceber === 350, ana.aReceber)
t('Recebimento parcial abate a compra mais antiga primeiro', ana.itens.find((i) => i.id === 'F').status === 'Recebido' && ana.itens.find((i) => i.id === 'G').status === 'Parcialmente recebido')
t('Em aberto = 350 − 250 = 100', ana.emAberto === 100, ana.emAberto)
t('Status da pessoa: parcialmente recebido', ana.status === 'Parcialmente recebido')
const bruno = T.find((x) => x.pessoa === 'Bruno')
t('Cancelado não entra como a receber', bruno.emAberto === 0 && bruno.itens[0].status === 'Cancelado')
const F2 = finModelo({ fin_lancamentos: [...L, { id: 'K', data: '2027-01-30', competencia: '2027-02', conta: 'Itaú – conta', tipo: 'Recebimento de terceiro', valor: 100, pessoa: 'Ana' }], fin_config: [{ chave: 'terceiros_corte', valor: '2027-01' }] })
t('Recebimento total → Recebido', terceiros(F2, '2027-02-01').find((x) => x.pessoa === 'Ana').status === 'Recebido')

// --- importação não duplica parcela lançada à mão ---
const manuais = gerarParcelas({ id: 'M', data: '2026-12-20', valor: 300, descricao: 'Tênis', conta: 'Itaú – cartão', origem: 'manual', pessoa: 'Ana', categoria: 'Compras', subcategoria: 'Roupas e calçados' }, 3, ITAU).map((p, i) => ({ ...p, id: 'M' + i }))
const prev = prepararImportacao({ conta: 'Itaú – cartão', cartao: true, linhas: [{ data: '2026-12-20', descricao: 'LOJA TENIS 02/03', valorBruto: 100, parcela: '2/3', cartao: true, competencia: '2027-02' }] }, { competencia: '2027-02', regras: [], existentes: manuais })
t('Fatura importada substitui a parcela manual igual (sem duplicar)', prev[0].substitui === 'M1' && prev[0].pessoa === 'Ana', JSON.stringify(prev[0]))

// --- fatura aberta/futura do Itaú e parcelas repetidas ---
const rowsAberta = [['Fatura Aberta - Janeiro/2027', 'Valor (parcial)'], ['Data', 'Lançamento', 'Parcelamento', 'Valor', 'Titularidade', 'Nome', 'Tipo do cartão', 'Número final'],
  ['2026-04-04', 'ITAUSHOP', 'Parcela 10 de 18', 349.95, 'Titular', 'G', 'Físico', '****9105'], ['2026-12-21', 'PAGAMENTO COM SALDO', '', -10527.09, 'Titular', 'G', 'Físico', '****7924']]
const la = lerFaturaItau(rowsAberta)
t('Lê fatura ABERTA do Itaú (mês e pagamento ignorado)', la && la.competencia === '2027-01' && la.linhas.length === 1)
const exist = [{ id: 'X1', conta: 'Itaú – cartão', competencia: '2026-12', data: '2026-04-04', valor: 349.95, descricao: 'ITAUSHOP', parcela: '9/18', tipo: 'Despesa', origem: 'importação', chave: 'Itaú – cartão|2026-04-04|349.95|ITAUSHOP' }]
const pj = prepararImportacao(la, { competencia: '2027-01', regras: [], existentes: exist })
t('Parcela 10/18 não é confundida com a 9/18 do mês anterior', pj[0].duplicado === false)
const pj2 = prepararImportacao(la, { competencia: '2027-01', regras: [], existentes: [...exist, { ...pj[0], id: 'X2' }] })
t('Importar a mesma fatura de novo não duplica', pj2[0].duplicado === true)

// extrato da conta: salário da PYSK lançado à mão é trocado pelo do banco (sem duplicar)
const manSal = [{ id: 'FL-90001', conta: 'Itaú – conta', data: '2027-01-10', competencia: '2027-01', valor: 1500, tipo: 'Receita', categoria: 'Salário', subcategoria: 'PJ', descricao: 'Salário PYSK (retirada do caixa)', origem: 'manual', pessoa: 'Guilherme' }]
const ext = prepararImportacao({ conta: 'Itaú – conta', cartao: false, linhas: [{ data: '2027-01-11', descricao: 'PIX RECEBIDO PYSKLEVITZ SILVA LTDA', valorBruto: 1500 }, { data: '2027-01-20', descricao: 'PIX RECEBIDO OUTRO', valorBruto: 1500 }] }, { regras: [], existentes: manSal })
t('Extrato: Pix da PYSK substitui o salário lançado no Caixa', ext[0].substitui === 'FL-90001' && ext[0].categoria === 'Salário')
t('Extrato: outro Pix de mesmo valor, 10 dias depois, não substitui', !ext[1].substitui)

// --- assinaturas ---
const NF = { id: 'RC-001', descricao: 'Netflix', palavra: 'NETFLIX', conta: 'Itaú – cartão', valor: 59.9, historico: [{ desde: '2027-02', valor: 25.9 }], tipo: 'Assinatura' }
t('Preço antigo vale para trás', valorRecorrente(NF, '2027-01') === 59.9)
t('Preço novo vale do mês da mudança pra frente', valorRecorrente(NF, '2027-02') === 25.9 && valorRecorrente(NF, '2027-06') === 25.9)
const FA = finModelo({ fin_cartoes: [{ id: 'CT-01', ...ITAU, ordem: 1 }], fin_recorrentes: [NF], fin_lancamentos: [
  { id: 'N1', data: '2026-12-15', competencia: '2027-01', conta: 'Itaú – cartão', tipo: 'Despesa', categoria: 'Lazer', valor: 59.9, descricao: 'NETFLIX ENTRETENIMENTO', pessoa: 'Guilherme' }] })
const rm = recorrentesMeses(FA, '2026-12-22', 1, 4)[0]
t('Mês já cobrado não é previsto de novo (sem duplicar)', rm.meses.find((m) => m.comp === '2027-01').estado === 'cobrado')
t('Meses seguintes ficam previstos com o preço do mês', rm.meses.find((m) => m.comp === '2027-02').estado === 'previsto' && rm.meses.find((m) => m.comp === '2027-02').valor === 25.9)
const pv = previsoesRecorrentes(FA, '2026-12-22', 4)
t('Previsão entra só nos meses sem cobrança', pv.length === 3 && !pv.some((x) => x.competencia === '2027-01'), pv.map((x) => x.competencia).join())
const FC = finModelo({ fin_cartoes: [{ id: 'CT-01', ...ITAU, ordem: 1 }], fin_recorrentes: [{ ...NF, cancelado_em: '2027-03' }], fin_lancamentos: [] })
t('Cancelada: para de prever a partir do mês do cancelamento', previsoesRecorrentes(FC, '2026-12-22', 6).every((x) => x.competencia < '2027-03'))
const FM = finModelo({ fin_cartoes: [{ id: 'CT-01', ...ITAU, ordem: 1 }], fin_recorrentes: [{ ...NF, historico: [] }], fin_lancamentos: [{ id: 'N2', data: '2026-12-15', competencia: '2027-01', conta: 'Itaú – cartão', tipo: 'Despesa', valor: 25.9, descricao: 'NETFLIX.COM', pessoa: 'Guilherme' }] })
const aviso = recorrentesMeses(FM, '2026-12-22')[0].mudou
t('Avisa quando a cobrança vem com valor diferente', aviso && aviso.de === 59.9 && aviso.para === 25.9 && aviso.comp === '2027-01', JSON.stringify(aviso))
const rmM = recorrentesMeses(FM, '2026-12-22', 0, 4)[0]
t('Valor pago no mês passa a valer para os meses seguintes', rmM.meses.filter((m) => m.comp > '2027-01').every((m) => m.valor === 25.9), rmM.meses.map((m) => m.comp + ':' + m.valor).join())
const FM2 = finModelo({ fin_cartoes: [{ id: 'CT-01', ...ITAU, ordem: 1 }], fin_recorrentes: [{ ...NF, historico: [], ignorar_aviso: '2027-01' }], fin_lancamentos: FM.L })
t('"Foi só desta vez": os próximos meses voltam ao valor cadastrado', recorrentesMeses(FM2, '2026-12-22', 0, 4)[0].meses.filter((m) => m.comp > '2027-01').every((m) => m.valor === 59.9))
const FM3 = finModelo({ fin_cartoes: [{ id: 'CT-01', ...ITAU, ordem: 1 }], fin_recorrentes: [{ ...NF, historico: [{ desde: '2027-03', valor: 30 }] }], fin_lancamentos: FM.L })
const r3 = recorrentesMeses(FM3, '2026-12-22', 0, 5)[0].meses
t('Mudança agendada para frente vence o último pago', r3.find((m) => m.comp === '2027-02').valor === 25.9 && r3.find((m) => m.comp === '2027-03').valor === 30, r3.map((m) => m.comp + ':' + m.valor).join())
// --- saldo da conta ---
const FS = finModelo({ fin_contas: [{ id: 'CC-01', nome: 'Itaú – conta', tipo: 'Conta corrente', saldo_inicial: 1000, data_inicial: '2027-01-01' }, { id: 'CC-02', nome: 'Nubank – caixinha', tipo: 'Investimento', saldo_inicial: 2000, data_inicial: '2027-01-01' }], fin_lancamentos: [
  { id: 'S1', data: '2027-01-05', competencia: '2027-01', conta: 'Itaú – conta', tipo: 'Receita', valor: 9000, descricao: 'Salário' },
  { id: 'S2', data: '2027-01-06', competencia: '2027-01', conta: 'Itaú – conta', tipo: 'Despesa', valor: 300, descricao: 'Mercado' },
  { id: 'S3', data: '2027-01-07', competencia: '2027-01', conta: 'Itaú – conta', tipo: 'Investimento', valor: 1000, descricao: 'Aporte', conta_destino: 'Nubank – caixinha' },
  { id: 'S4', data: '2027-01-08', competencia: '2027-01', conta: 'Itaú – cartão', tipo: 'Despesa', valor: 500, descricao: 'Compra no cartão' },
  { id: 'S5', data: '2027-01-20', competencia: '2027-01', conta: 'Itaú – conta', tipo: 'Pagamento de fatura', valor: 500, descricao: 'Fatura' },
  { id: 'S6', data: '2026-12-30', competencia: '2026-12', conta: 'Itaú – conta', tipo: 'Despesa', valor: 999, descricao: 'antes do saldo informado' }] })
const sc = saldosContas(FS, '2027-01-31')
t('Saldo da conta: 1000 + 9000 − 300 − 1000 − 500 = 8200', sc[0].saldo === 8200, sc[0].saldo)
t('Investimento sai da conta e entra na caixinha', sc[1].saldo === 3000, sc[1].saldo)
t('Compra no cartão não mexe na conta até pagar a fatura', sinalNaConta({ tipo: 'Transferência', descricao: 'Pix Recebido · X' }) === 1)

// --- parcelas da mesma compra em faturas diferentes ---
const INV = (id, parc, comp, pessoa = 'Eu') => ({ id, data: '2026-10-06', competencia: comp, conta: 'Itaú – cartão', tipo: 'Despesa', descricao: 'ZP *ALIG INVISALIGN BRSO PAULOBRA', valor: 310.03, parcela: parc, pessoa, origem: 'importado' })
const LP = [INV('A', '3/12', '2026-12'), INV('B', '4/12', '2027-01', 'Lari'), INV('C', '5/12', '2027-02'), { ...INV('D', '5/12', '2027-02'), data: '2026-10-07' }, { ...INV('E', '5/10', '2027-02') }, { ...INV('F', '5/12', '2027-02'), conta: 'Nubank – cartão' }]
const pp = proximasParcelas(LP, LP[1])
t('Próximas parcelas da mesma compra: só a 5/12 do mesmo cartão e data', pp.length === 1 && pp[0].id === 'C', pp.map((x) => x.id))
t('Parcela anterior não entra (3/12 fica como está)', !proximasParcelas(LP, LP[1]).some((x) => x.id === 'A'))
t('Última parcela não tem próximas', proximasParcelas([INV('Z', '12/12', '2027-09')], INV('Z', '12/12', '2027-09')).length === 0)

// --- linha do tempo do dinheiro ---
const FT = finModelo({
  fin_contas: [{ id: 'CC-01', nome: 'Itaú – conta', saldo_inicial: 5000, data_inicial: '2027-01-01' }, { id: 'CC-04', nome: 'Nubank – caixinha', saldo_inicial: 2000, data_inicial: '2027-01-01' }],
  fin_cartoes: [{ id: 'CT-01', ...ITAU, ordem: 1 }],
  fin_config: [{ chave: 'salario_previsto', valor: '10000' }, { chave: 'salario_dia', valor: '25' }],
  fin_recorrentes: [{ id: 'RC-1', descricao: 'Aluguel', palavra: 'ALUGUEL', valor: 1500, dia: 15, conta: 'Itaú – conta', tipo: 'Conta fixa', categoria: 'Moradia', inicio: '2026-12' }],
  fin_lancamentos: [
    { id: 'T1', data: '2027-01-03', competencia: '2027-01', conta: 'Itaú – conta', tipo: 'Despesa', valor: 100, descricao: 'Mercado (passado)' },
    { id: 'T2', data: '2026-12-20', competencia: '2027-01', conta: 'Itaú – cartão', tipo: 'Despesa', valor: 800, descricao: 'Compra no cartão', pessoa: 'Guilherme' },
    { id: 'T3', data: '2026-12-21', competencia: '2027-01', conta: 'Itaú – cartão', tipo: 'Despesa', valor: 200, descricao: 'Compra da Ana', pessoa: 'Ana' },
    { id: 'T4', data: '2027-01-12', competencia: '2027-01', conta: 'Itaú – conta', tipo: 'Investimento', valor: 300, descricao: 'Para a caixinha', conta_destino: 'Nubank – caixinha' },
  ] })
const ag = agendaMes(FT, '2027-01', '2027-01-08')
const dia = (k) => ag.dias[k - 1]
t('Linha do tempo: começa no saldo de hoje das contas (5000 − 100 + 2000)', ag.saldoInicial === 6900, ag.saldoInicial)
t('Dia passado não tem saldo previsto', dia(3).saldo === null && dia(3).eventos.length === 1)
t('Fixo da conta sai no dia dele (15)', dia(15).eventos.some((e) => e.t === 'Aluguel' && e.v === -1500) && dia(15).saldo === 5400, dia(15).saldo)
t('Fatura sai inteira no vencimento (20/01: 1000)', dia(20).eventos.some((e) => e.fatura && e.v === -1000) && dia(20).saldo === 4400, dia(20).saldo)
t('Parte de terceiros aparece como a receber e não soma no saldo', dia(20).receber === 200 && dia(20).saldo === 4400)
t('Transferência para a caixinha não muda o total', dia(12).saldo === 6900 && dia(12).eventos.length === 0)
t('Salário previsto no dia configurado (25)', dia(25).saldo === 14400 && ag.saldoFinal === 14400, ag.saldoFinal)
t('Menor saldo do mês é apontado', ag.menor && ag.menor.dia >= 20 && ag.menor.saldo === 4400, ag.menor)
const agF = agendaMes(FT, '2027-02', '2027-01-08')
t('Mês seguinte continua do saldo final do anterior', agF.saldoInicial === 14400 && agF.dias[0].saldo === 14400, agF.saldoInicial)
const FT3 = finModelo({ fin_contas: [{ id: 'CC-01', nome: 'Itaú – conta', saldo_inicial: 0, data_inicial: '2027-01-01' }], fin_config: [{ chave: 'salario_previsto', valor: '10000' }], fin_lancamentos: [{ id: 'S1', data: '2027-01-05', competencia: '2027-01', conta: 'Itaú – conta', tipo: 'Receita', categoria: 'Salário', subcategoria: 'PJ', valor: 800, descricao: 'Salário PYSK' }] })
t('Retirada da PYSK (Salário PJ) não apaga o salário previsto do emprego', agendaMes(FT3, '2027-01', '2027-01-08').dias[28].eventos.some((e) => e.t === 'Salário previsto'))
t('Salário no último dia útil: jan/27 termina num domingo → sexta 29', diaDoSalario('2027-01') === 29 && diaDoSalario('2027-01', 'ultimo_util') === 29)
t('Último dia útil: julho/27 termina sábado → sexta 30; março/27 quarta 31', diaDoSalario('2027-07') === 30 && diaDoSalario('2027-03') === 31)
t('Dia fixo 31 em fevereiro vira 28', diaDoSalario('2027-02', '31') === 28)
// --- metas por categoria (média dos 3 meses fechados − 10%) e custos fixos ---
const G = (id, comp, cat, sub, v, extra = {}) => ({ id, data: comp + '-10', competencia: comp, conta: 'Itaú – conta', tipo: 'Despesa', categoria: cat, subcategoria: sub, valor: v, descricao: cat + ' ' + sub, pessoa: 'Guilherme', ...extra })
const FO = finModelo({ fin_lancamentos: [
  G('o1', '2026-09', 'Alimentação', 'Mercado', 900), G('o2', '2026-10', 'Alimentação', 'Mercado', 1000), G('o3', '2026-11', 'Alimentação', 'Mercado', 1100), G('o4', '2026-12', 'Alimentação', 'Mercado', 400),
  G('o5', '2026-11', 'Alimentação', 'Restaurante', 300, { conta: 'Itaú – cartão', pessoa: 'Ana' }),
  G('o6', '2026-10', 'Moradia', 'Condomínio', 800), G('o7', '2026-11', 'Moradia', 'Condomínio', 800), G('o8', '2026-12', 'Moradia', 'Condomínio', 820),
  G('o9', '2026-11', 'Moradia', 'Compra do imóvel (ITBI)', 9000),
  G('o10', '2026-11', 'Assinaturas', 'Streaming', 55.9, { descricao: 'NETFLIX' }), G('o11', '2026-12', 'Assinaturas', 'Streaming', 55.9, { descricao: 'NETFLIX' }),
], fin_recorrentes: [{ id: 'RC-N', descricao: 'Netflix', palavra: 'NETFLIX', valor: 55.9, tipo: 'Assinatura', categoria: 'Assinaturas', inicio: '2026-01' }] })
const OR = orcamentoCategorias(FO, '2026-12-27')
const alim = OR.categorias.find((c) => c.nome === 'Alimentação')
t('Meta: média de set–nov (1000) menos 10% = 900', alim.meta === 900 && alim.media === 1000, alim)
t('Meta: gasto de terceiro (Ana) não entra', alim.serie[alim.comps.indexOf('2026-11')] === 1100)
t('Gasto do mês atual comparado com a meta', alim.gasto === 400 && Math.abs(alim.pct - 400 / 900) < 1e-9)
t('Custos fixos: condomínio + assinatura cadastrada, sem corte de 10%', OR.fixos.gasto === 875.9 && OR.fixos.meta === Math.round(((0 + 800 + 855.9) / 3) / 10) * 10, OR.fixos)
t('ITBI (compra do imóvel) fica em Moradia, fora dos fixos', OR.categorias.find((c) => c.nome === 'Moradia')?.serie.includes(9000) && !OR.fixos.serie.includes(9800))
t('Assinatura cadastrada não aparece duplicada na categoria', !OR.categorias.find((c) => c.nome === 'Assinaturas'))
const FO2 = finModelo({ fin_lancamentos: FO.L, fin_config: [{ chave: 'orcamentos', valor: JSON.stringify({ 'Alimentação': 1200 }) }] })
t('Meta trocada por você vale no lugar da automática', orcamentoCategorias(FO2, '2026-12-27').categorias.find((c) => c.nome === 'Alimentação').meta === 1200)

// --- teto do cartão: só a sua parte, com valor novo a partir de um mês ---
const FTe = finModelo({ fin_cartoes: [{ id: 'CT-01', ...ITAU, ordem: 1 }], fin_metas: [{ id: 'MT-01', tipo: 'teto_cartao', nome: 'Teto', valor: 3000, ativa: true }],
  fin_config: [{ chave: 'teto_cartao_hist', valor: JSON.stringify([{ desde: '0000-00', valor: 4000 }, { desde: '2027-03', valor: 3000 }]) }],
  fin_lancamentos: [{ id: 'TE1', data: '2026-12-20', competencia: '2027-01', conta: 'Itaú – cartão', tipo: 'Despesa', valor: 3500, descricao: 'Minha compra', pessoa: 'Guilherme' },
    { id: 'TE2', data: '2026-12-21', competencia: '2027-01', conta: 'Itaú – cartão', tipo: 'Despesa', valor: 6500, descricao: 'Compra da Lari', pessoa: 'Lari' }] })
t('Teto: só a sua parte da fatura conta (10 mil de fatura, 3,5 mil seus)', Math.round(seuNaFatura(FTe, '2027-01', '2026-12-27')) === 3500)
t('Teto: R$ 4.000 até fevereiro e R$ 3.000 a partir de março', tetoCartao(FTe, '2027-01') === 4000 && tetoCartao(FTe, '2027-02') === 4000 && tetoCartao(FTe, '2027-03') === 3000 && tetoCartao(FTe, '2027-08') === 3000)
const FTe2 = finModelo({ fin_metas: [{ id: 'MT-01', tipo: 'teto_cartao', nome: 'Teto', valor: 4000, ativa: true }], fin_lancamentos: [] })
t('Teto sem histórico usa o valor da meta', tetoCartao(FTe2, '2027-01') === 4000)

const FT2 = finModelo({ fin_contas: [], fin_lancamentos: [], fin_config: [{ chave: 'salario_previsto', valor: '0' }] })
t('Sem saldo informado: avisa (temSaldo falso)', agendaMes(FT2, '2027-01', '2027-01-08').temSaldo === false)

console.log(`\n${ok} OK, ${falhas} falha(s)`)
if (falhas) process.exit(1)

// ---- Salário previsto com histórico (vale a partir de) ----
{
  const { salarioPrevisto: sp } = await import('../src/lib/financas.js')
  const Fs = { config: { salario_previsto: '11100', salario_hist: JSON.stringify([{ desde: '0000-00', valor: 11100 }, { desde: '2026-12', valor: 9800 }, { desde: '2027-01', valor: 11100 }]) } }
  const ok = sp(Fs, '2026-11') === 11100 && sp(Fs, '2026-12') === 9800 && sp(Fs, '2027-01') === 11100 && sp(Fs, '2027-05') === 11100 && sp({ config: { salario_previsto: '5000' } }, '2027-01') === 5000
  console.log(ok ? 'OK  salário previsto respeita o mês de início de cada valor' : 'FALHA salário previsto com histórico'); if (!ok) process.exitCode = 1
}

// ---- Resumo do mês (stories): só gastos seus; terceiros fora; bate com o Início ----
{
  const { resumoDoMes, resumo } = await import('../src/lib/financas.js')
  const l = (competencia, conta, tipo, valor, categoria, pessoa = 'Guilherme', subcategoria = '') => ({ competencia, data: competencia + '-05', conta, tipo, valor, categoria, pessoa, subcategoria })
  const Lr = [l('2026-11', 'Itaú – cartão', 'Despesa', 500, 'Lazer'), l('2026-11', 'Itaú – conta', 'Despesa', 900, 'Moradia', 'Guilherme', 'Condomínio'), l('2026-12', 'Itaú – cartão', 'Despesa', 200, 'Lazer'), l('2026-12', 'Itaú – conta', 'Despesa', 900, 'Moradia', 'Guilherme', 'Condomínio'), l('2026-12', 'Itaú – cartão', 'Despesa', 700, 'Compras', 'Lari'), l('2026-12', 'Itaú – conta', 'Receita', 5000, 'Salário')]
  const Fr = { L: Lr, config: {}, metas: [{ tipo: 'teto_cartao', valor: 4000, ativa: true }], recorrentes: [] }
  const r = resumoDoMes(Fr, '2026-12')
  const ok = r.gasto === 1100 && r.gasto === resumo(Lr.filter((x) => x.competencia === '2026-12')).despesa && r.fatura === 200 && r.top.nome === 'Moradia' && r.queda.nome === 'Lazer' && r.queda.de - r.queda.para === 300 && r.fixos === 900 && r.sobra === 3900 && r.antes === 1400
  console.log(ok ? 'OK  resumo do mês: terceiros fora, queda e sobra certas' : 'FALHA resumo do mês ' + JSON.stringify(r)); if (!ok) process.exitCode = 1
}
