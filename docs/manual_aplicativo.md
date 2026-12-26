# Manual do aplicativo

Abra o endereço publicado (ou `npm run dev`) e entre com e-mail e senha. No celular, o menu fica no botão ☰.

| Tela | O que fazer |
|---|---|
| **Dashboard** | Filtre por período, fragrância, categoria e status. Mostra faturamento, lucro, pedidos, ticket, investimento, estoque, CPV, margens, contas, ponto de equilíbrio, ROI, meta do mês, gráficos e **alertas** (estoque, contas vencidas, OPs e frascos insuficientes). |
| **Vendas** | **+ Nova venda**: cliente, canal, forma de pagamento, parcelas, frete e itens (produto, quantidade, preço, desconto). O lucro estimado aparece antes de salvar. O app **bloqueia venda sem estoque**. Clique numa venda para mudar o status de pagamento ou entrega. Para cancelar, use status "Cancelado": o frasco volta ao estoque. |
| **Clientes e pedidos** | Cadastro, histórico de cada cliente (total comprado, em aberto, última compra) e lista de pedidos com pagamento e entrega. |
| **Produtos** | Cadastro e edição. A ficha abre o custo detalhado (essência, Galaxolide, base, frasco, acessórios), o preço sugerido, a margem e o markup. |
| **Estoque** | Insumos (saldo, custo médio, alerta), produtos acabados (disponível e em maceração), razão de movimentações e reposição. **+ Movimentação** serve para perdas, ajustes e saldo inicial. |
| **Produção** | **+ Nova OP**: escolha produto, ficha e fator de escala. O app mostra o consumo previsto e o saldo atual e **baixa os insumos uma única vez**. Depois, clique na OP para registrar maceração, filtragem, quantidades produzidas e aprovadas e o status. *Fichas técnicas* mostra as 77 fichas com custo e lotes possíveis. |
| **Simulador de preços** | Produto, preço, quantidade, desconto, taxas, impostos e comissão. Mostra o resultado por unidade e no total, o cálculo reverso (30/40/50% ou margem personalizada) e a grade de volume × preço. |
| **Compras e financeiro** | **+ Compra** cria a compra, a entrada no estoque (ou o ativo, se for equipamento) e as parcelas a pagar. **+ Despesa** lança despesas operacionais ou financeiras. Abas: contas a pagar (botão "Pagar hoje"), a receber ("Recebido"), fluxo de caixa, DRE, compras e investimentos. |
| **Relatórios** | Excel completo, PDFs (resumo, vendas, estoque, produção, fluxo/DRE) e backup JSON. |
| **Configurações** | Parâmetros (densidade, taxas, margem alvo, custos fixos, meta) e taxas por forma de pagamento. |

**Primeiros passos recomendados:** preencher as taxas da maquininha, medir a densidade da base, informar o início da maceração das OPs do Lote 2 e comprar frascos de 50 mL. Esses quatro itens destravam a maioria das pendências.
