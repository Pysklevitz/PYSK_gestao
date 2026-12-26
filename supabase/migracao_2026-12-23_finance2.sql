-- =====================================================================
-- FINANCE CONTROL 2.0  ·  migração de 23/12/2026
-- Rode DEPOIS da migracao_2026-12-22.sql e das cargas parte1/2/3.
-- Pode rodar mais de uma vez sem duplicar nada.
-- =====================================================================

-- 0) CÓPIA DE SEGURANÇA (regra: nunca mexer sem backup)
do $$ begin
  if not exists (select 1 from information_schema.tables where table_schema = 'public' and table_name = 'fin_lancamentos_bkp_20261223') then
    execute 'create table fin_lancamentos_bkp_20261223 as table fin_lancamentos';
  end if;
end $$;
alter table fin_lancamentos_bkp_20261223 enable row level security;   -- só o dono do projeto vê pelo painel

-- 1) CARTÕES (regras editáveis no app: Cartões › Configurar cartões)
create table if not exists fin_cartoes (
  id text primary key,
  nome text not null,
  conta text not null unique,                    -- liga com fin_lancamentos.conta
  dia_fechamento integer not null check (dia_fechamento between 1 and 31),
  dia_vencimento integer not null check (dia_vencimento between 1 and 31),
  compra_no_fechamento text not null default 'proxima' check (compra_no_fechamento in ('proxima','atual')),
  limite numeric(12,2),
  cor text default 'grafite',
  final text,
  ativo boolean not null default true,
  ordem integer default 1,
  obs text
);
insert into fin_cartoes (id, nome, conta, dia_fechamento, dia_vencimento, compra_no_fechamento, limite, cor, ordem) values
  ('CT-01', 'Itaú', 'Itaú – cartão', 13, 20, 'proxima', 43940, 'grafite', 1),
  ('CT-02', 'Nubank', 'Nubank – cartão', 14, 21, 'proxima', 5600, 'bronze', 2)
on conflict (id) do nothing;

-- 2) FATURAS (status e pagamento; pagar fatura NÃO é despesa)
create table if not exists fin_faturas (
  id text primary key,                           -- conta|AAAA-MM
  conta text not null,
  competencia text not null,
  status text not null default 'Aberta' check (status in ('Aberta','Fechada','Paga','Parcial')),
  valor_pago numeric(12,2),
  pago_em date,
  obs text
);
-- faturas até dez/2026: pagas (informado pelo usuário em 22/12/2026)
insert into fin_faturas (id, conta, competencia, status, obs)
select conta || '|' || competencia, conta, competencia, 'Paga', 'Marcada como paga na migração 2.0 (informado pelo usuário em 22/12/2026)'
from (select distinct conta, competencia from fin_lancamentos where conta like '%cartão%' and competencia <= '2026-12') x
on conflict (id) do nothing;

-- 3) CONFIGURAÇÕES
create table if not exists fin_config (chave text primary key, valor text, obs text);
insert into fin_config (chave, valor, obs) values
  ('terceiros_corte', '2027-01', 'Compras de terceiros em faturas anteriores a este mês ficam como histórico conciliado (ajuste de saldo inicial).'),
  ('salario_previsto', '11100', 'Usado só nas projeções do Planejamento.')
on conflict (chave) do nothing;

-- 4) CONTAS FIXAS / RECORRENTES (cadastradas por você no Planejamento)
create table if not exists fin_recorrentes (
  id text primary key,
  descricao text not null,
  valor numeric(12,2) not null,
  dia integer check (dia between 1 and 31),
  conta text,
  categoria text,
  subcategoria text,
  inicio text,
  fim text,
  ativo boolean not null default true,
  obs text
);

-- 5) LANÇAMENTOS: colunas novas
alter table fin_lancamentos add column if not exists vencimento date;
alter table fin_lancamentos add column if not exists competencia_manual boolean not null default false;
alter table fin_lancamentos add column if not exists justificativa text;
alter table fin_lancamentos add column if not exists status_terceiro text;
alter table fin_lancamentos add column if not exists grupo text;               -- liga as parcelas de uma mesma compra
alter table fin_lancamentos add column if not exists excluido_em timestamptz;  -- exclusão lógica (lixeira)
alter table fin_lancamentos add column if not exists atualizado_em timestamptz;

alter table fin_lancamentos drop constraint if exists fin_lancamentos_status_terceiro_check;
alter table fin_lancamentos add constraint fin_lancamentos_status_terceiro_check
  check (status_terceiro is null or status_terceiro in ('Pendente','Parcialmente recebido','Recebido','Conciliado','Cancelado'));

-- novo tipo: recebimento de terceiro (não é receita sua)
alter table fin_lancamentos drop constraint if exists fin_lancamentos_tipo_check;
alter table fin_lancamentos add constraint fin_lancamentos_tipo_check
  check (tipo in ('Receita','Despesa','Estorno','Transferência','Pagamento de fatura','Investimento','Recebimento de terceiro'));
update fin_lancamentos set tipo = 'Recebimento de terceiro'
 where tipo = 'Receita' and categoria = 'Reembolso de pessoas';

-- histórico de terceiros antes do corte (fin_config.terceiros_corte = 2027-01) é tratado pelo app como
-- "Conciliado por ajuste de saldo inicial" (autorizado em 22/12/2026). Nada é apagado nem alterado aqui:
-- se você mudar a data de corte no app, a classificação acompanha.

create index if not exists fin_lanc_grupo on fin_lancamentos (grupo);

-- 6) HISTÓRICO DE ALTERAÇÕES (automático)
create table if not exists fin_historico (
  id bigserial primary key,
  registro text not null,
  acao text not null,
  antes jsonb,
  depois jsonb,
  usuario text,
  em timestamptz not null default now()
);
create index if not exists fin_hist_reg on fin_historico (registro);

create or replace function public.fin_log() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'UPDATE' then
    new.atualizado_em := now();
    insert into fin_historico (registro, acao, antes, depois, usuario)
    values (old.id, case when new.excluido_em is not null and old.excluido_em is null then 'excluido'
                         when new.excluido_em is null and old.excluido_em is not null then 'restaurado' else 'alterado' end,
            to_jsonb(old), to_jsonb(new), coalesce(auth.jwt() ->> 'email', current_user));
    return new;
  elsif tg_op = 'DELETE' then
    insert into fin_historico (registro, acao, antes, usuario) values (old.id, 'apagado', to_jsonb(old), coalesce(auth.jwt() ->> 'email', current_user));
    return old;
  end if;
  return null;
end $$;
drop trigger if exists fin_lanc_log on fin_lancamentos;
create trigger fin_lanc_log before update or delete on fin_lancamentos for each row execute function public.fin_log();

-- 7) SEGURANÇA
alter table fin_cartoes enable row level security;
alter table fin_faturas enable row level security;
alter table fin_config enable row level security;
alter table fin_recorrentes enable row level security;
alter table fin_historico enable row level security;

drop policy if exists ler on fin_cartoes;   drop policy if exists escrever on fin_cartoes;
create policy ler on fin_cartoes for select to authenticated using (public.fin_total() or public.fin_cartoes());
create policy escrever on fin_cartoes for all to authenticated using (public.fin_total()) with check (public.fin_total());
drop policy if exists ler on fin_faturas;   drop policy if exists escrever on fin_faturas;
create policy ler on fin_faturas for select to authenticated using (public.fin_total() or public.fin_cartoes());
create policy escrever on fin_faturas for all to authenticated using (public.fin_total()) with check (public.fin_total());
drop policy if exists ler on fin_config;    drop policy if exists escrever on fin_config;
create policy ler on fin_config for select to authenticated using (public.fin_total() or public.fin_cartoes());
create policy escrever on fin_config for all to authenticated using (public.fin_total()) with check (public.fin_total());
drop policy if exists tudo on fin_recorrentes;
create policy tudo on fin_recorrentes for all to authenticated using (public.fin_total()) with check (public.fin_total());
drop policy if exists ler on fin_historico;
create policy ler on fin_historico for select to authenticated using (public.fin_total());

grant select, insert, update, delete on fin_cartoes, fin_faturas, fin_config, fin_recorrentes to authenticated;
grant select on fin_historico to authenticated;
revoke delete on fin_lancamentos from authenticated;   -- no app, excluir vira "lixeira"

select 'ok' as resultado,
  (select count(*) from fin_lancamentos_bkp_20261223) as backup_linhas,
  (select count(*) from fin_cartoes) as cartoes,
  (select count(*) from fin_faturas) as faturas_pagas,
  (select count(*) from fin_lancamentos where coalesce(pessoa,'Guilherme') <> 'Guilherme' and tipo in ('Despesa','Estorno') and competencia < '2027-01') as terceiros_historico,
  (select count(*) from fin_lancamentos where tipo = 'Recebimento de terceiro') as recebimentos_terceiros;
