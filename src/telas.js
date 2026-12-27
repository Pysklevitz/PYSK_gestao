// Telas do app (menu lateral, barra do celular, busca e permissões por pessoa)
// O app tem dois espaços: Perfumes (Maison PYSK) e Finanças pessoais, cada um com o seu Início.
// [rota, nome, ícone, quem vê: p = PYSK, f = finanças completas, c = cartões, a = administrador]
export const NAV_PERF = [
  ['/', 'Início', 'inicio'], ['/painel', 'Painel e números', 'painel'], ['/vendas', 'Vendas', 'vendas'], ['/clientes', 'Clientes e recompra', 'clientes'],
  ['/produtos', 'Produtos', 'produtos'], ['/estoque', 'Estoque', 'estoque'], ['/producao', 'Produção', 'producao'], ['/simulador', 'Simulador de preços', 'simulador'],
  ['/caixa', 'Caixa e salário', 'caixa'], ['/financeiro', 'Compras e financeiro', 'financeiro'], ['/relatorios', 'Relatórios', 'relatorios'],
].map(([to, l, i, q = 'p']) => [to, l, i, q])
export const NAV_FIN = [
  ['/financas/visao', 'Início', 'inicio'], ['/financas/agenda', 'Calendário', 'calendario'], ['/financas/lancamentos', 'Lançamentos', 'lista'], ['/financas/cartoes', 'Cartões', 'cartao', 'c'],
  ['/financas/contas', 'Contas', 'conta'], ['/financas/categorias', 'Categorias', 'grade'], ['/financas/relatorios', 'Relatórios', 'relatorios'], ['/financas/fixos', 'Fixos e assinaturas', 'repete'],
  ['/financas/terceiros', 'Terceiros', 'pessoas'], ['/financas/planejamento', 'Planejamento', 'alvo'], ['/financas/inteligencia', 'Inteligência', 'raio'],
].map(([to, l, i, q = 'f']) => [to, l, i, q])
export const NAV_PE = [['/config', 'Configurações', 'config', 'p'], ['/usuarios', 'Usuários', 'clientes', 'a']]
export const NAV = [...NAV_PERF, ...NAV_FIN, ...NAV_PE]
