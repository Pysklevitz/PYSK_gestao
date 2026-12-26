# Regras de negócio

1. **Investimento ≠ custo:** equipamentos (béqueres, funis, frascos de 500 mL, balança) ficam em Investimentos e são depreciados. Nunca entram no consumo de matéria-prima.
2. **Sem duplicidade:** uma entrada de estoque por compra; um consumo por insumo por OP; item de NF único (NF + código do fornecedor). Os R$ 68,89 "Compra Shopee Pendente" da V4 foram conciliados com béquer + funil.
3. **Estoque por movimentação:** nenhum saldo é digitado. Toda alteração tem tipo, documento e lote.
4. **Rastreabilidade:** frasco vendido → venda (lote) → OP → ficha → movimentos de consumo → compra → NF.
5. **Custeio:** custo médio ponderado móvel. Preço e ficha usam o custo de reposição (última compra).
6. **Massa × volume:** fórmulas em gramas (Manual). Nenhuma conversão g ↔ mL sem o parâmetro de densidade, que está marcado como pendente.
7. **Dosagens:** nunca alteradas automaticamente. Divergências vão para a tabela em 05_FICHAS_TECNICAS.
8. **Venda não é lucro:** do total saem taxas, impostos, comissões, frete e CPV. Venda parcelada entra no caixa parcela a parcela.
9. **Só vende o que foi aprovado:** a OP precisa ter qtd aprovada. O app bloqueia venda sem estoque.
10. **Caixa × competência:** fluxo de caixa por data de pagamento ou recebimento. DRE por data da venda ou despesa.
11. **Sem dados fictícios:** o que não está nos documentos fica em branco, como PENDENTE. Estimativas usadas estão rotuladas: densidade provisória, vida útil, acessórios da V4 e taxa de 11% da V4.
12. **Depreciação no preço:** opcional e só gerencial. Na DRE ela aparece uma única vez, como despesa.
13. **Fonte oficial:** a planilha até a publicação do app. Depois, o banco Supabase. Lança-se em um lugar só.
14. **Lote 1 (NF 39005):** VIP Black 100 g → 8 frascos de 50 mL vendidos. Essências de 30 g → 100 mL cada, com as sobras reaproveitadas no Lote 2. A base e o Galaxolide restantes foram consumidos primeiro no Lote 2.
15. **Lote 2 (NF 43082):** as 7 essências de 100 g seguiram a Tabela 2.5 (Módulo 100 g). Omnia e Prada em 100 mL. Saldo restante em estoque: Omnia 10 g, Prada 8 g, base ≈ 577 mL, Galaxolide 89,42 g.
