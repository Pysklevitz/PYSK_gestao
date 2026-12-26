# Dicionário de dados

Nomes idênticos no banco (Supabase), no seed e, salvo indicação, nas colunas da planilha. Saldos e custos **não são armazenados**: são sempre calculados a partir dos lançamentos.

| Tabela (aba) | Chave | Campos principais |
|---|---|---|
| `parametros` (14) | chave | valor (jsonb), descricao. Chaves: dens_base, vol_padrao, perda_padrao, taxa_sim, imposto_venda, comissao, margem_alvo, mo_unit, outros_var, custo_valv/tampa/etiq/emb, usar_acess_est, deprec_rateio, prod_mensal_est, custo_fixo_mensal, saldo_inicial, dias_alerta, meta_mensal |
| `formas_pagamento` (14) | nome | taxa (fração; null = pendente), prazo_dias |
| `fornecedores` | id | nome, cnpj, contato |
| `notas_fiscais` (03B) | numero | serie, fornecedor_id, data_emissao, chave, valor_produtos, frete, desconto, valor_total, icms, cbs, ibs, forma_pagamento, parcelas, valor_parcela, lote |
| `compras` (03) | id (C001…) | seq, data, nf, fornecedor_id, cod_fornecedor, codigo (insumo ou EQ-*), descricao, categoria, tipo (Matéria-prima / Embalagem / Equipamento), quantidade, unidade, conteudo (por unidade), unidade_estoque, valor_unitario, frete_manual, impostos_destacados (informativo), impostos_nao_recup, forma_pagamento, origem (NF-e / Planilha V4 / Informado pelo usuário / App), lote. **Único (nf, cod_fornecedor)** |
| `ativos` (04) | compra_id | vida_util_meses, status |
| `insumos` (07) | codigo | descricao, categoria, unidade (g/mL/un), estoque_minimo |
| `fichas` (05) | id (FT-…-M100G etc.) | sku, perfume, concentracao, modulo, fonte, cod_essencia, essencia_g, galaxolide_g, base_g, massa_manual_g, rendimento_ml, status |
| `produtos` (02) | sku | nome, referencia, publico, familia, concentracao, volume_ml, ficha_id, preco_venda, outros_custos, status, maturacao_dias |
| `ordens_producao` (06) | id (OP-L2-01) | lote, data_producao, sku, ficha_id, escala, qtd_produzida, qtd_aprovada, inicio_maceracao, data_filtragem, status |
| `movimentos` (07B) | seq | data, tipo (Saldo Inicial / Entrada-Compra / Consumo-Produção / Perda / Ajuste+ / Ajuste-), codigo, documento (ID compra ou OP), quantidade, unidade, custo_informado, lote. **Únicos:** uma entrada por compra; um consumo por insumo por OP |
| `clientes` | id (CLI-0001) | nome, telefone, email, cidade |
| `vendas` (10) | id (V0001) | pedido (PED-0001), data, cliente_id, canal, sku, quantidade, preco_unitario, desconto (R$), forma_pagamento, parcelas, taxa_override, frete_vendedor, status_pagamento, status_pedido, data_recebimento, lote |
| `contas_pagar` (11) | id (P001) | credor, descricao, categoria, referencia, parcela, competencia, vencimento, valor, data_pagamento, forma_pagamento |
| `perfis` | id (auth) | nome, papel (admin / operador / leitura) |

**Views:** `v_saldo_insumos` (quantidade por insumo) e `v_estoque_pa` (produzido, vendido e disponível por SKU).
**Travas (triggers):** venda sem estoque, consumo sem saldo e entrada de compra duplicada são bloqueados.
**Pagamentos:** a baixa de contas é registrada em `contas_pagar.data_pagamento`, e o recebimento das vendas em `vendas.status_pagamento` + `data_recebimento`.
