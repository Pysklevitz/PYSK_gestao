-- =====================================================================
-- FINANCE CONTROL 2.1 · assinaturas, contas fixas e saldo das contas
-- Rode DEPOIS da migracao_2026-12-23_finance2.sql. Pode rodar mais de uma vez.
-- =====================================================================

-- 0) cópia de segurança das contas fixas que já existiam
do $$ begin
  if not exists (select 1 from information_schema.tables where table_schema = 'public' and table_name = 'fin_recorrentes_bkp_20261224') then
    execute 'create table fin_recorrentes_bkp_20261224 as table fin_recorrentes';
  end if;
end $$;
alter table fin_recorrentes_bkp_20261224 enable row level security;

-- 1) assinaturas e contas fixas: tipo, como aparece na fatura, histórico de preço e cancelamento
alter table fin_recorrentes add column if not exists tipo text not null default 'Conta fixa';
alter table fin_recorrentes drop constraint if exists fin_recorrentes_tipo_check;
alter table fin_recorrentes add constraint fin_recorrentes_tipo_check check (tipo in ('Assinatura','Conta fixa'));
alter table fin_recorrentes add column if not exists palavra text;                       -- ex.: NETFLIX (como vem na fatura/extrato)
alter table fin_recorrentes add column if not exists pessoa text default 'Guilherme';
alter table fin_recorrentes add column if not exists historico jsonb not null default '[]'; -- [{"desde":"2027-02","valor":25.9}]
alter table fin_recorrentes add column if not exists cancelado_em text;                   -- AAAA-MM: a partir deste mês não cobra mais
alter table fin_recorrentes add column if not exists ignorar_aviso text;

-- 2) lançamentos: ligação com a assinatura e conta de destino (transferência / investimento)
alter table fin_lancamentos add column if not exists recorrente_id text;
alter table fin_lancamentos add column if not exists conta_destino text;
alter table fin_lancamentos drop constraint if exists fin_lancamentos_tipo_check;
alter table fin_lancamentos add constraint fin_lancamentos_tipo_check
  check (tipo in ('Receita','Despesa','Estorno','Transferência','Pagamento de fatura','Investimento','Resgate','Recebimento de terceiro'));

-- 3) contas bancárias e investimentos (saldo informado por você + movimentos depois dele)
create table if not exists fin_contas (
  id text primary key,
  nome text not null unique,                     -- igual ao campo "conta" dos lançamentos
  tipo text not null default 'Conta corrente' check (tipo in ('Conta corrente','Investimento','Poupança','Dinheiro')),
  saldo_inicial numeric(14,2),
  data_inicial date,
  ativo boolean not null default true,
  ordem integer default 1,
  obs text
);
alter table fin_contas add column if not exists ultimo_id text;   -- último lançamento que já estava dentro do saldo informado
insert into fin_contas (id, nome, tipo, ordem) values
  ('CC-01', 'Itaú – conta', 'Conta corrente', 1),
  ('CC-02', 'Nubank – conta', 'Conta corrente', 2),
  ('CC-03', 'Dinheiro', 'Dinheiro', 3),
  ('CC-04', 'Nubank – caixinha', 'Investimento', 4)
on conflict (id) do nothing;
-- caixinha: usa o valor que você informou (R$ 2.168,72) como saldo de partida, se ainda não tiver saldo
update fin_contas set saldo_inicial = 2168.72, data_inicial = (select coalesce(max(data), current_date) from fin_patrimonio where id = 'PT-0001'),
       obs = 'Saldo de partida vindo do Patrimônio (PT-0001)'
 where id = 'CC-04' and saldo_inicial is null and exists (select 1 from fin_patrimonio where id = 'PT-0001');

alter table fin_contas enable row level security;
drop policy if exists tudo on fin_contas;
create policy tudo on fin_contas for all to authenticated using (public.fin_total()) with check (public.fin_total());
grant select, insert, update, delete on fin_contas to authenticated;

select 'ok' as resultado,
  (select count(*) from fin_recorrentes_bkp_20261224) as backup_fixos,
  (select count(*) from fin_contas) as contas;
