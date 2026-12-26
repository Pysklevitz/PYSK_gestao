// Teste de paridade: motor do app × valores recalculados da planilha Excel
import fs from 'fs'
import { modelo, kpis, precoCalc } from '../src/lib/calc.js'
const db = JSON.parse(fs.readFileSync(new URL('../src/lib/seed.json', import.meta.url)))
const M = modelo(db)
const K = kpis(M)
const r2 = (x) => Math.round(x * 100) / 100
const esperado = JSON.parse(fs.readFileSync(process.argv[2] || new URL('./esperado_excel.json', import.meta.url)))
const obtido = {
  investimento: r2(K.investimento), equipamentos: r2(K.equipamentos), estoque_insumos: r2(K.estoque_insumos), estoque_processo: r2(K.estoque_processo),
  fat_liquido: r2(K.fl), cpv: r2(K.cpv), lucro_bruto: r2(K.lb), lucro_liquido: r2(K.ll), vendidos: K.vendidos, em_processo: K.em_processo,
  custo_op_l1_01: r2(M.ops.find(o => o.id === 'OP-L1-01').total), custo_vipblack_50: r2(M.produtosMap['PYSK-VIPBLACK-50'].custo),
  saldo_base: r2(M.est.find(e => e.codigo === 'BASE-BIG').saldo), saldo_galax: r2(M.est.find(e => e.codigo === 'GALAX-50').saldo),
  calc_8990_margem: r2(precoCalc({ custo: M.produtosMap['PYSK-VIPBLACK-50'].custo, preco: 89.9, taxa: M.P.taxa_sim, rateio: M.rateio.total }).margem_liq * 10000) / 10000,
}
let ok = true
for (const k of Object.keys(esperado)) {
  const pass = Math.abs(obtido[k] - esperado[k]) < 0.011
  ok = ok && pass
  console.log(pass ? 'OK  ' : 'FALHA', k.padEnd(22), 'app=', obtido[k], ' excel=', esperado[k])
}
process.exit(ok ? 0 : 1)
