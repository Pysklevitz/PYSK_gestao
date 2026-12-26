-- PYSK · Atualização de 11/12/2026 — tabela de kits (rodar uma vez no SQL Editor do Supabase)
-- Os valores podem ser alterados depois em Configurações, no próprio app.
insert into parametros (chave, valor, descricao) values
  ('preco_kit_1', '129'::jsonb, 'Tabela de kits: preço de 1 frasco (R$)'),
  ('preco_kit_2', '119'::jsonb, 'Tabela de kits: preço de cada frasco levando 2 (R$)'),
  ('preco_kit_3', '109'::jsonb, 'Tabela de kits: preço de cada frasco levando 3 ou mais (R$)')
on conflict (chave) do nothing;
select chave, valor from parametros where chave like 'preco_kit_%' order by chave;
