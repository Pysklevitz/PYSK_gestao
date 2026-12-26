-- PYSK · Atualização de 14/12/2026 — painel de recompra (rodar uma vez no SQL Editor do Supabase)
-- Valores editáveis depois em Configurações, no próprio app.

-- ---------- Recompra: registro de quando o cliente avisou que o perfume acabou (incluído em 14/12/2026) ----------
create table if not exists fim_perfume (
  id text primary key,
  venda_id text not null references vendas(id) on delete cascade,
  cliente_id text references clientes(id),
  sku text references produtos(sku),
  data_compra date,
  data_fim date not null,
  dias_projetados integer,
  dias_reais integer,
  observacao text,
  criado_em timestamptz default now()
);
alter table fim_perfume enable row level security;
drop policy if exists ler on fim_perfume; drop policy if exists inserir on fim_perfume;
drop policy if exists alterar on fim_perfume; drop policy if exists excluir on fim_perfume;
create policy ler on fim_perfume for select to authenticated using (true);
create policy inserir on fim_perfume for insert to authenticated with check (public.pode_editar());
create policy alterar on fim_perfume for update to authenticated using (public.pode_editar());
create policy excluir on fim_perfume for delete to authenticated using (public.pode_editar());
grant select, insert, update, delete on fim_perfume to authenticated;

-- ---------- Parâmetros da recompra e da tabela de kits ----------
insert into parametros (chave, valor, descricao) values
  ('borrifadas_dia', '6'::jsonb, 'Recompra: borrifadas por dia que o cliente usa'),
  ('ml_borrifada', '0.1'::jsonb, 'Recompra: mL por borrifada (média de válvula spray)'),
  ('dias_aviso_recompra', '15'::jsonb, 'Recompra: avisar quando faltarem até X dias'),
  ('preco_kit_1', '129'::jsonb, 'Tabela de kits: preço de 1 frasco (R$)'),
  ('preco_kit_2', '119'::jsonb, 'Tabela de kits: preço de cada frasco levando 2 (R$)'),
  ('preco_kit_3', '109'::jsonb, 'Tabela de kits: preço de cada frasco levando 3 ou mais (R$)')
on conflict (chave) do nothing;
select chave, valor from parametros where chave in ('borrifadas_dia','ml_borrifada','dias_aviso_recompra','preco_kit_1','preco_kit_2','preco_kit_3') order by chave;
select 'fim_perfume ok' as tabela, count(*) from fim_perfume;
