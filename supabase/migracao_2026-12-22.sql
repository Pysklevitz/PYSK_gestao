-- PYSK · Atualização de 22/12/2026 — módulo Finanças pessoais + usuários e permissões
-- Rodar UMA vez no SQL Editor do Supabase (pode rodar de novo sem duplicar nada).
-- Depois rode os arquivos financas_carga_parte1/2/3.sql (seus dados de 2024–2026).

-- ===================== 1) Usuários: e-mail, acesso a Finanças, ativo, último acesso =====================
alter table perfis add column if not exists email text;
alter table perfis add column if not exists financas text not null default 'nenhum';
alter table perfis add column if not exists ativo boolean not null default true;
alter table perfis add column if not exists ultimo_acesso timestamptz;
alter table perfis drop constraint if exists perfis_papel_check;
alter table perfis add constraint perfis_papel_check check (papel in ('admin','operador','leitura','sem_acesso'));
alter table perfis drop constraint if exists perfis_financas_check;
alter table perfis add constraint perfis_financas_check check (financas in ('nenhum','cartoes','total'));
update perfis p set email = u.email from auth.users u where u.id = p.id and p.email is null;
update perfis set financas = 'total' where papel = 'admin' and financas = 'nenhum';

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from perfis where id = auth.uid() and papel = 'admin' and ativo);
$$;
create or replace function public.pode_editar() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from perfis where id = auth.uid() and papel in ('admin','operador') and ativo);
$$;
create or replace function public.acesso_pysk() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from perfis where id = auth.uid() and papel in ('admin','operador','leitura') and ativo);
$$;
create or replace function public.fin_total() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from perfis where id = auth.uid() and financas = 'total' and ativo);
$$;
create or replace function public.fin_cartoes() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from perfis where id = auth.uid() and financas in ('cartoes','total') and ativo);
$$;

-- Convites: o administrador cadastra o e-mail e o que a pessoa pode ver; ela cria a conta com esse e-mail.
create table if not exists convites (
  email text primary key,
  nome text,
  papel text not null default 'sem_acesso' check (papel in ('admin','operador','leitura','sem_acesso')),
  financas text not null default 'nenhum' check (financas in ('nenhum','cartoes','total')),
  criado_em timestamptz default now()
);
alter table convites enable row level security;
drop policy if exists admin_tudo on convites;
create policy admin_tudo on convites for all to authenticated using (public.is_admin()) with check (public.is_admin());
grant select, insert, update, delete on convites to authenticated;

-- Novo usuário: o 1º vira administrador; quem tem convite recebe o acesso do convite; os demais entram SEM acesso.
create or replace function public.novo_usuario() returns trigger
language plpgsql security definer set search_path = public as $$
declare c convites%rowtype;
begin
  select * into c from convites where lower(email) = lower(new.email);
  if (select count(*) from perfis) = 0 then
    insert into perfis (id, nome, email, papel, financas) values (new.id, coalesce(new.raw_user_meta_data->>'nome', new.email), new.email, 'admin', 'total');
  elsif found then
    insert into perfis (id, nome, email, papel, financas) values (new.id, coalesce(c.nome, new.email), new.email, c.papel, c.financas);
    delete from convites where lower(email) = lower(new.email);
  else
    insert into perfis (id, nome, email, papel, financas) values (new.id, coalesce(new.raw_user_meta_data->>'nome', new.email), new.email, 'sem_acesso', 'nenhum');
  end if;
  return new;
end $$;

create or replace function public.registrar_acesso() returns void
language sql security definer set search_path = public as $$
  update perfis set ultimo_acesso = now() where id = auth.uid();
$$;
grant execute on function public.registrar_acesso() to authenticated;

-- perfis: cada um lê o seu; o administrador lê e altera todos
drop policy if exists ler on perfis; drop policy if exists alterar on perfis; drop policy if exists excluir on perfis;
create policy ler on perfis for select to authenticated using (id = auth.uid() or public.is_admin());
create policy alterar on perfis for update to authenticated using (public.is_admin());
create policy excluir on perfis for delete to authenticated using (public.is_admin());
grant delete on perfis to authenticated;

-- Dados da PYSK: só quem tem acesso à PYSK lê (antes: qualquer conta logada)
do $$
declare t text;
begin
  foreach t in array array['parametros','formas_pagamento','fornecedores','insumos','fichas','produtos','clientes','notas_fiscais',
                           'compras','ativos','ordens_producao','movimentos','vendas','contas_pagar','baixas_pa','fim_perfume','caixa_movimentos']
  loop
    if to_regclass('public.' || t) is not null then
      execute format('drop policy if exists ler on %I', t);
      execute format('create policy ler on %I for select to authenticated using (public.acesso_pysk())', t);
    end if;
  end loop;
end $$;
alter view if exists v_saldo_insumos set (security_invoker = on);
alter view if exists v_estoque_pa set (security_invoker = on);

-- ===================== 2) Finanças pessoais =====================
create table if not exists fin_lancamentos (
  id text primary key,
  data date not null,
  competencia text not null,            -- mês da fatura / do salário (AAAA-MM)
  conta text not null,                  -- Itaú – conta, Itaú – cartão, Nubank – cartão…
  tipo text not null check (tipo in ('Receita','Despesa','Estorno','Transferência','Pagamento de fatura','Investimento')),
  categoria text,
  subcategoria text,
  descricao text,
  valor numeric(12,2) not null check (valor >= 0),
  pessoa text default 'Guilherme',
  parcela text,
  cartao text,
  origem text,
  chave text,                           -- evita importar o mesmo lançamento duas vezes
  revisar boolean not null default false,
  obs text,
  criado_em timestamptz default now()
);
create index if not exists fin_lanc_comp on fin_lancamentos (competencia);
create unique index if not exists fin_lanc_chave on fin_lancamentos (chave) where chave is not null;

create table if not exists fin_metas (
  id text primary key,
  nome text not null,
  tipo text not null check (tipo in ('aporte_mensal','saldo_alvo','teto_cartao','percentual_poupanca')),
  valor numeric(12,2) not null,
  inicio date,
  prazo date,
  prioridade integer default 1,
  ativa boolean not null default true,
  obs text
);
create table if not exists fin_patrimonio (
  id text primary key,
  data date not null,
  nome text not null,
  tipo text not null check (tipo in ('Investimento','Conta','Dívida','Bem')),
  valor numeric(14,2) not null,
  obs text
);
create table if not exists fin_regras (
  id text primary key,
  palavra text not null,
  categoria text,
  subcategoria text,
  pessoa text
);

alter table fin_lancamentos enable row level security;
drop policy if exists ler on fin_lancamentos; drop policy if exists escrever on fin_lancamentos;
create policy ler on fin_lancamentos for select to authenticated using (public.fin_total() or (public.fin_cartoes() and conta like '%cartão%'));
create policy escrever on fin_lancamentos for all to authenticated using (public.fin_total()) with check (public.fin_total());
do $$
declare t text;
begin
  foreach t in array array['fin_metas','fin_patrimonio','fin_regras'] loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists tudo on %I', t);
    execute format('create policy tudo on %I for all to authenticated using (public.fin_total()) with check (public.fin_total())', t);
  end loop;
end $$;
grant select, insert, update, delete on fin_lancamentos, fin_metas, fin_patrimonio, fin_regras to authenticated;

-- Metas SMART combinadas (editáveis no app) e ponto de partida do patrimônio
insert into fin_metas (id, nome, tipo, valor, inicio, prazo, prioridade, obs) values
 ('MT-01','Reserva de emergência','aporte_mensal',1000,'2027-01-01','2027-12-31',1,'Guardar no dia do salário'),
 ('MT-02','Viagem','aporte_mensal',500,'2027-01-01','2027-12-31',2,'R$ 6.000 até dez/2027'),
 ('MT-03','Patrimônio investido','saldo_alvo',14000,'2026-12-22','2027-12-31',3,'R$ 14 mil investidos até dez/2027'),
 ('MT-04','Guardar 20% do salário','percentual_poupanca',0.20,'2027-01-01','2027-12-31',4,'R$ 2.220 de R$ 11.100'),
 ('MT-05','Cartão até R$ 4.000 por mês','teto_cartao',4000,'2027-03-01','2027-12-31',5,'Transição: R$ 7.000 em jan/27 e R$ 5.500 em fev/27')
on conflict (id) do nothing;
insert into fin_patrimonio (id, data, nome, tipo, valor, obs) values
 ('PT-0001','2026-12-22','Nubank · Caixinha Turbo (115% do CDI)','Investimento',2168.72,'Ponto de partida'),
 ('PT-0002','2026-12-22','Financiamento do apartamento (Caixa)','Dívida',264298.82,'389 parcelas restantes · pagamento todo dia 23')
on conflict (id) do nothing;

select 'ok' as resultado, (select count(*) from fin_metas) as metas, (select count(*) from fin_patrimonio) as patrimonio;
