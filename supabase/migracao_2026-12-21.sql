-- PYSK · Atualização de 21/12/2026 — caixa da empresa e salário (rodar uma vez no SQL Editor do Supabase)

-- ---------- Caixa da empresa: lançamentos manuais (saldo inicial, aporte, retirada/salário, ajustes) — incluído em 21/12/2026 ----------
create table if not exists caixa_movimentos (
  id text primary key,
  data date not null,
  tipo text not null check (tipo in ('Saldo inicial','Aporte do sócio','Entrada avulsa','Ajuste (+)','Retirada (salário)','Saída avulsa','Ajuste (−)')),
  valor numeric(12,2) not null check (valor >= 0),
  descricao text,
  criado_em timestamptz default now()
);
alter table caixa_movimentos enable row level security;
drop policy if exists ler on caixa_movimentos; drop policy if exists inserir on caixa_movimentos;
drop policy if exists alterar on caixa_movimentos; drop policy if exists excluir on caixa_movimentos;
create policy ler on caixa_movimentos for select to authenticated using (true);
create policy inserir on caixa_movimentos for insert to authenticated with check (public.pode_editar());
create policy alterar on caixa_movimentos for update to authenticated using (public.pode_editar());
create policy excluir on caixa_movimentos for delete to authenticated using (public.pode_editar());
grant select, insert, update, delete on caixa_movimentos to authenticated;

insert into parametros (chave, valor, descricao) values
  ('caixa_reserva', '300'::jsonb, 'Caixa: reserva mínima que fica na empresa antes de calcular o disponível para salário (R$)')
on conflict (chave) do nothing;

select 'caixa_movimentos ok' as tabela, count(*) from caixa_movimentos;
