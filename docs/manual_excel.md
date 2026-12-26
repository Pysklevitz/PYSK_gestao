# Manual da planilha — PYSK_Gestao_Perfumaria.xlsx

**Convenção:** células amarelas com texto azul são para digitar. Todo o resto é fórmula. Sem macros: o arquivo funciona no Excel 2016+/365, no Excel Online/SharePoint e no LibreOffice.

## Abas

| Aba | Para que serve | Você digita |
|---|---|---|
| 00_LEIA_ME | Guia rápido, regras e links para as abas | — |
| 01_DASHBOARD | 24 indicadores e 8 gráficos, filtros por período, fragrância, categoria e status | Só os filtros (C6, C7, F6, F7, I6) |
| 02_PRODUTOS | Base mestre de SKUs com custo por frasco, preço sugerido, margem e markup | SKU, nome, ficha, preço praticado, status |
| 03_COMPRAS | Um item comprado por linha | Dados do item. Frete de NF é rateado sozinho |
| 03B_NOTAS_FISCAIS | Cabeçalho da NF e conferência (itens × documento) | Dados da NF |
| 04_INVESTIMENTOS | Equipamentos: depreciação e valor contábil | ID da compra, vida útil, status |
| 05_FICHAS_TECNICAS | 77 fichas (Manual 2.1–2.5 + V4) com custo, % m/m, % p/v, lotes possíveis. Abaixo, a **tabela de divergências** | Novas fichas; coluna "Validado?" |
| 06_ORDENS_PRODUCAO | Lotes: rendimento, frascos planejados, custo, maceração, status | Dados da OP, quantidades, datas, status |
| 07_ESTOQUE | Saldos de insumos (com alertas) e de produtos acabados | Estoque mínimo |
| 07B_MOVIMENTACOES | Razão de estoque com custo médio móvel | Entradas, consumos, perdas, ajustes |
| 08_PRECIFICACAO | Custo gerencial por SKU, calculadora de preço, cálculo reverso e 4 cenários | X7:X15, margens, cenários |
| 09_SIMULADOR | "Se vender N por R$ X, quanto ganho?" e grade 1/5/10/20/50/100 × 3 preços | B6:B15, A27 |
| 10_VENDAS | Uma linha por SKU vendido | Venda |
| 11_PAGAR_RECEBER | Contas a pagar (digitadas) e a receber (automáticas, a partir das vendas) | Contas a pagar |
| 12_FLUXO_CAIXA | Caixa mês a mês (parcelas) e DRE por competência | Aportes e outras entradas |
| 13_RENTABILIDADE | Por SKU, concentração, volume, canal, mês e lote, com rankings e destaques | — |
| 14_PARAMETROS | Densidade, taxas, impostos, comissão, margens, custos fixos, listas | Tudo |
| 15_AUDITORIA | 38 validações, conciliação por insumo e lista de pendências | — |
| CALC | Apoio aos gráficos | — |

## Rotinas

**Compra de insumo**
1. Se tiver NF, preencha 03B.
2. Em 03_COMPRAS, uma linha por item (código interno = código do insumo em 07_ESTOQUE).
3. Em 07B, lance uma linha `Entrada-Compra` com Documento = ID da compra. A quantidade é digitada; o custo vem sozinho.
4. Em 11, lance as parcelas (Ref. = número da NF ou ID da compra).

**Compra de equipamento:** em 03_COMPRAS use Tipo = Equipamento. Em 04, digite o ID e a vida útil. Não lance em 07B.

**Produção**
1. Crie a OP em 06 (SKU, ficha, fator de escala, status).
2. Em 07B, lance `Consumo-Produção` de cada insumo com Documento = nº da OP. A base é informada em **gramas** e a planilha converte para mL.
3. No envase, lance o consumo dos frascos em 07B e preencha *Qtd produzida* e *Qtd aprovada* em 06. Só os frascos aprovados ficam disponíveis para venda.

**Venda:** uma linha em 10. Para combo, registre o preço de tabela e o desconto em R$. Na coluna Lote, informe o lote para fixar o custo histórico.

**Fechamento:** confira 15_AUDITORIA. OK = conferido. ATENÇÃO = risco ou divergência. PENDENTE = dado que só você tem.

## Situação carregada

- **Lote 1 (NF 39005 + Shopee):** OP-L1-01 VIP Black → 8 frascos de 50 mL, todos vendidos (5 vendas da V4, R$ 767 líquido). OP-L1-02 a 07 (100 mL cada) estão sem frascos informados, o que gera uma pendência.
- **Lote 2 (NF 43082):** 7 OPs pela Tabela 2.5 (700 g de essência, 25,80 g de Galaxolide, 2.085,74 g de base), Omnia e Prada pela Tab. 2.1, e 4 OPs com as sobras do Lote 1. São 71 frascos de 50 mL previstos.
