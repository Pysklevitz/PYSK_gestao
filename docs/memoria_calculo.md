# Memória de cálculo

Fórmulas idênticas na planilha e em `src/lib/calc.js`. Os valores de exemplo são os carregados em 04/12/2026.

## Compras e estoque
- **Frete rateado** = frete da NF × valor do item ÷ soma dos itens da NF. Ex.: base NF 39005 = 17,83 × 27,70 ÷ 307,50 = R$ 1,61.
- **Custo unitário real** = (valor + frete rateado + impostos não recuperáveis) ÷ (quantidade × conteúdo). Ex.: VIP Black = (89,90 + 5,21) ÷ 100 g = R$ 0,9511/g.
- **Impostos destacados** (ICMS, CBS, IBS) são informativos: já estão no preço, e o fornecedor do Simples não gera crédito.
- **Conversão da base:** mL = g ÷ densidade (parâmetro, hoje 0,850 *provisório*).
- **Custo médio ponderado móvel** (07B): custo de cada saída = valor do saldo ÷ quantidade do saldo, considerando os lançamentos anteriores. Por isso a sobra de Sauvage 30 g do Lote 1 se mistura ao pote de 100 g do Lote 2 pelo custo médio.
- **Saldo** = inicial + entradas − consumo − perdas ± ajustes. **Valor** = soma dos valores assinados.
- **Alerta:** saldo ≤ 0 → SEM SALDO. Saldo < mínimo → ESTOQUE BAIXO.

## Ficha técnica e produto
- Massa = essência + Galaxolide + base. % m/m = essência ÷ massa. % p/v = essência ÷ rendimento (mL).
- Custo da fórmula = essência × custo/g + Galaxolide × custo/g + (base ÷ densidade) × custo/mL. O custo usado é o da **última compra** (reposição) ou, sem compra, o médio.
- Custo por frasco = custo da fórmula ÷ rendimento × volume do frasco.
- **Custo total unitário** = fórmula + frasco + válvula + tampa + etiqueta + caixa + outros + mão de obra.
- Frascos possíveis = INT(rendimento × (1 − perda) ÷ volume). Ex.: Módulo EDP+ 454,5 mL → 9 frascos de 50 mL.
- Lotes possíveis = INT(MIN(saldo essência ÷ g, saldo Galaxolide ÷ g, saldo base × densidade ÷ g)).

## OP
- Custo do lote = insumos baixados (custo médio) + embalagens baixadas + acessórios estimados (opcional). Custo unitário = custo ÷ frascos aprovados.
- Previsão de conclusão = início da maceração + dias de maturação (Manual).

## Venda
- Valor bruto = qtd × preço. Valor total = bruto − desconto.
- Taxa = total × taxa da forma de pagamento (ou a informada). Valor recebido = total − taxa.
- CPV = qtd × custo médio das OPs aprovadas do SKU (do lote informado, se houver).
- **Lucro** = total − taxa − impostos − comissão − frete − CPV. **Margem** = lucro ÷ total.

## Precificação
- **Markup = preço ÷ custo do produto.** **Margem = lucro ÷ receita.** Ex.: VIP Black a R$ 89,90 tem custo R$ 34,58, markup 2,60x e margem líquida 50,5% (com 11% de taxa).
- Margem de contribuição = preço líquido − custo − taxas − impostos − comissão.
- **Preço para a margem M** = (custo + rateios) ÷ (1 − taxa − impostos − comissão − M).
- Preço mínimo = (custo + rateios) ÷ ((1 − desconto) × (1 − taxa − impostos − comissão)).
- Rateio por frasco = (custos fixos mensais + depreciação mensal, se a opção estiver ativa) ÷ produção mensal estimada.

## Resultado (DRE, competência)
Receita bruta − descontos = **faturamento líquido**. − impostos − CPV = **lucro bruto**. − taxas − comissões − fretes − despesas operacionais − depreciação = **lucro operacional**. − despesas financeiras = **lucro líquido**.
Margem bruta = LB ÷ fat. líquido. Margem líquida = LL ÷ fat. líquido. Markup médio = fat. líquido ÷ CPV. Ticket médio = fat. líquido ÷ pedidos. ROI = LL ÷ investimento total.
**Ponto de equilíbrio** = (custos fixos + depreciação mensal) ÷ índice de margem de contribuição.
**Depreciação** = valor ÷ vida útil, linear, a partir do mês de aquisição.

## Caixa
Recebimentos: valor recebido ÷ parcelas, um mês por parcela, a partir da data prevista (venda + prazo da forma de pagamento) ou do recebimento efetivo. Pagamentos: parcelas de contas a pagar no mês do pagamento ou vencimento. **Compras não entram duas vezes:** só pelas parcelas.
