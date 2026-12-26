-- =====================================================================
-- PYSK · Maison Pysklevitz — Banco de dados (PostgreSQL / Supabase)
-- Execute no SQL Editor do Supabase ANTES do seed.sql.
-- Regras: saldos e custos NÃO são armazenados — são calculados a partir
-- das movimentações (mesma lógica da planilha). Isso impede divergências
-- e lançamentos duplicados de saldo.
-- =====================================================================

-- ---------- Usuários (perfis ligados ao Supabase Auth) ----------
create table if not exists perfis (
  id uuid primary key references auth.users(id) on delete cascade,
  nome text,
  papel text not null default 'operador' check (papel in ('admin','operador','leitura')),
  criado_em timestamptz default now()
);

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from perfis where id = auth.uid() and papel = 'admin');
$$;
create or replace function public.pode_editar() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from perfis where id = auth.uid() and papel in ('admin','operador'));
$$;

-- cria perfil automaticamente no 1º login; o primeiro usuário vira admin
create or replace function public.novo_usuario() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into perfis (id, nome, papel)
  values (new.id, coalesce(new.raw_user_meta_data->>'nome', new.email),
          case when (select count(*) from perfis) = 0 then 'admin' else 'operador' end);
  return new;
end $$;
drop trigger if exists trg_novo_usuario on auth.users;
create trigger trg_novo_usuario after insert on auth.users for each row execute function public.novo_usuario();

-- ---------- Parâmetros ----------
create table if not exists parametros (
  chave text primary key,
  valor jsonb not null,
  descricao text
);
create table if not exists formas_pagamento (
  nome text primary key,
  taxa numeric(8,5),            -- fração (0,0349 = 3,49%); null = pendente
  prazo_dias integer
);

-- ---------- Cadastros ----------
create table if not exists fornecedores (
  id text primary key,
  nome text not null,
  cnpj text,
  contato text
);
create table if not exists insumos (
  codigo text primary key,
  descricao text not null,
  categoria text not null check (categoria in ('Essência','Base','Fixador','Frasco','Válvula','Tampa','Etiqueta','Embalagem')),
  unidade text not null check (unidade in ('g','mL','un')),
  estoque_minimo numeric(12,3) default 0
);
create table if not exists fichas (
  id text primary key,
  sku text,
  perfume text,
  concentracao text,
  modulo text,
  fonte text,
  cod_essencia text references insumos(codigo),
  essencia_g numeric(10,3) not null,
  galaxolide_g numeric(10,3) not null,
  base_g numeric(10,3) not null,
  massa_manual_g numeric(10,3),
  rendimento_ml numeric(10,2) not null,
  status text
);
create table if not exists produtos (
  sku text primary key,
  nome text not null,
  referencia text,
  publico text check (publico in ('Masculino','Feminino','Unissex')),
  familia text,
  concentracao text,
  volume_ml integer not null default 50,
  ficha_id text references fichas(id),
  preco_venda numeric(12,2),
  outros_custos numeric(12,2) default 0,
  status text,
  maturacao_dias integer,
  observacoes text
);
alter table fichas drop constraint if exists fichas_sku_fk;
create table if not exists clientes (
  id text primary key,
  nome text not null,
  telefone text,
  email text,
  cidade text,
  observacoes text,
  criado_em timestamptz default now()
);

-- ---------- Compras e notas fiscais ----------
create table if not exists notas_fiscais (
  numero text primary key,
  serie text,
  fornecedor_id text references fornecedores(id),
  data_emissao date,
  chave text,
  valor_produtos numeric(12,2),
  frete numeric(12,2) default 0,
  desconto numeric(12,2) default 0,
  valor_total numeric(12,2),
  icms numeric(12,2), cbs numeric(12,2), ibs numeric(12,2),
  forma_pagamento text,
  parcelas integer,
  valor_parcela numeric(12,2),
  lote text,
  observacoes text
);
create table if not exists compras (
  id text primary key,
  seq integer not null,
  data date,
  nf text references notas_fiscais(numero),
  fornecedor_id text references fornecedores(id),
  cod_fornecedor text,
  codigo text not null,                 -- insumo ou código do ativo (EQ-*)
  descricao text,
  categoria text,
  tipo text not null check (tipo in ('Matéria-prima','Embalagem','Equipamento','Despesa operacional')),
  quantidade numeric(12,3) not null,
  unidade text,
  conteudo numeric(12,3) not null default 1,
  unidade_estoque text,
  valor_unitario numeric(14,6) not null,
  frete_manual numeric(12,2) default 0,
  impostos_destacados numeric(12,2) default 0,
  impostos_nao_recup numeric(12,2) default 0,
  forma_pagamento text,
  origem text,
  lote text,
  observacoes text,
  unique (nf, cod_fornecedor)           -- impede lançar o mesmo item da NF duas vezes
);
create table if not exists ativos (
  compra_id text primary key references compras(id),
  vida_util_meses integer,
  status text default 'Em uso'
);

-- ---------- Produção e estoque ----------
create table if not exists ordens_producao (
  id text primary key,
  lote text,
  data_producao date,
  sku text references produtos(sku),
  ficha_id text references fichas(id),
  escala numeric(10,6) default 1,
  qtd_produzida integer,
  qtd_aprovada integer,
  inicio_maceracao date,
  data_filtragem date,
  status text check (status in ('Planejada','Em produção','Em maceração','Em filtragem','Finalizada','Disponível para venda')),
  observacoes text
);
create table if not exists movimentos (
  seq bigserial primary key,            -- ordem cronológica de lançamento (custo médio móvel)
  data date,
  tipo text not null check (tipo in ('Saldo Inicial','Entrada-Compra','Consumo-Produção','Perda','Ajuste+','Ajuste-')),
  codigo text not null references insumos(codigo),
  documento text,                        -- ID da compra ou nº da OP
  quantidade numeric(12,4) not null check (quantidade > 0),
  unidade text not null check (unidade in ('g','mL','un')),
  custo_informado numeric(14,6),
  lote text,
  observacao text,
  criado_em timestamptz default now(),
  criado_por uuid default auth.uid()
);
-- uma única entrada por compra (evita duplicidade)
create unique index if not exists ux_mov_entrada_compra on movimentos(documento) where tipo = 'Entrada-Compra';
-- um único consumo por insumo por OP (evita baixa duplicada)
create unique index if not exists ux_mov_consumo_op on movimentos(documento, codigo) where tipo = 'Consumo-Produção';

-- ---------- Vendas e financeiro ----------
create table if not exists vendas (
  id text primary key,
  pedido text,
  data date not null,
  cliente_id text references clientes(id),
  canal text,
  sku text not null references produtos(sku),
  quantidade integer not null check (quantidade > 0),
  preco_unitario numeric(12,2) not null,
  desconto numeric(12,2) default 0,
  forma_pagamento text,
  parcelas integer default 1,
  taxa_override numeric(8,5),
  frete_vendedor numeric(12,2) default 0,
  status_pagamento text check (status_pagamento in ('Pendente','Parcial','Recebido','Cancelado')),
  status_pedido text check (status_pedido in ('Novo','Separado','Enviado','Entregue','Cancelado')),
  data_recebimento date,
  lote text,
  observacoes text,
  criado_em timestamptz default now(),
  criado_por uuid default auth.uid()
);
create table if not exists contas_pagar (
  id text primary key,
  credor text,
  descricao text,
  categoria text check (categoria in ('Matéria-prima','Embalagem','Equipamento','Despesa operacional','Despesa financeira')),
  referencia text,
  parcela text,
  competencia date,
  vencimento date,
  valor numeric(12,2) not null,
  data_pagamento date,
  forma_pagamento text,
  observacoes text
);

-- ---------- Views de apoio (quantidades; o custo é calculado no app = planilha) ----------
create or replace view v_saldo_insumos as
select i.codigo, i.descricao, i.unidade, i.estoque_minimo,
  coalesce(sum(case when m.tipo in ('Entrada-Compra','Ajuste+','Saldo Inicial') then 1 else -1 end *
      case when m.unidade = 'g' and i.unidade = 'mL'
           then m.quantidade / (select (valor)::text::numeric from parametros where chave = 'dens_base')
           else m.quantidade end), 0) as saldo
from insumos i left join movimentos m on m.codigo = i.codigo
group by i.codigo, i.descricao, i.unidade, i.estoque_minimo;

create or replace view v_estoque_pa as
select p.sku, p.nome,
  coalesce((select sum(qtd_aprovada) from ordens_producao o where o.sku = p.sku), 0) as produzido,
  coalesce((select sum(quantidade) from vendas v where v.sku = p.sku and coalesce(v.status_pedido,'') <> 'Cancelado'), 0) as vendido,
  coalesce((select sum(qtd_aprovada) from ordens_producao o where o.sku = p.sku), 0)
  - coalesce((select sum(quantidade) from vendas v where v.sku = p.sku and coalesce(v.status_pedido,'') <> 'Cancelado'), 0) as disponivel
from produtos p;

-- ---------- Integridade: não vender sem estoque ----------
create or replace function public.checa_estoque_venda() returns trigger
language plpgsql as $$
declare disp numeric;
begin
  if coalesce(new.status_pedido,'') = 'Cancelado' then return new; end if;
  select disponivel into disp from v_estoque_pa where sku = new.sku;
  if tg_op = 'UPDATE' and coalesce(old.status_pedido,'') <> 'Cancelado' and old.sku = new.sku then
    disp := disp + old.quantidade;
  end if;
  if coalesce(disp,0) < new.quantidade then
    raise exception 'Estoque insuficiente para % (disponível: %, pedido: %)', new.sku, coalesce(disp,0), new.quantidade;
  end if;
  return new;
end $$;
drop trigger if exists trg_checa_estoque_venda on vendas;
create trigger trg_checa_estoque_venda before insert or update on vendas
  for each row execute function public.checa_estoque_venda();

-- ---------- Integridade: não consumir insumo sem saldo ----------
create or replace function public.checa_saldo_insumo() returns trigger
language plpgsql as $$
declare s numeric; q numeric; un text; dens numeric;
begin
  if new.tipo not in ('Consumo-Produção','Perda','Ajuste-') then return new; end if;
  select saldo, unidade into s, un from v_saldo_insumos where codigo = new.codigo;
  select (valor)::text::numeric into dens from parametros where chave = 'dens_base';
  q := case when new.unidade = 'g' and un = 'mL' then new.quantidade / dens else new.quantidade end;
  if s - q < -0.0001 then
    raise exception 'Saldo insuficiente de % (saldo: %, baixa: %)', new.codigo, round(s,3), round(q,3);
  end if;
  return new;
end $$;
drop trigger if exists trg_checa_saldo_insumo on movimentos;
create trigger trg_checa_saldo_insumo before insert on movimentos
  for each row execute function public.checa_saldo_insumo();

-- ---------- Segurança (RLS) ----------
do $$
declare t text;
begin
  foreach t in array array['parametros','formas_pagamento','fornecedores','insumos','fichas','produtos','clientes','notas_fiscais',
                           'compras','ativos','ordens_producao','movimentos','vendas','contas_pagar','perfis']
  loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists ler on %I', t);
    execute format('drop policy if exists inserir on %I', t);
    execute format('drop policy if exists alterar on %I', t);
    execute format('drop policy if exists excluir on %I', t);
    execute format('create policy ler on %I for select to authenticated using (true)', t);
    if t <> 'perfis' then
      execute format('create policy inserir on %I for insert to authenticated with check (public.pode_editar())', t);
      execute format('create policy alterar on %I for update to authenticated using (public.pode_editar())', t);
      execute format('create policy excluir on %I for delete to authenticated using (public.is_admin())', t);
    end if;
  end loop;
end $$;
create policy alterar on perfis for update to authenticated using (public.is_admin());
grant select on v_saldo_insumos, v_estoque_pa to authenticated;

-- ---------- Permissões de acesso (projetos novos do Supabase não concedem automaticamente) ----------
grant usage on schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;
grant execute on all functions in schema public to authenticated;
alter default privileges in schema public grant select, insert, update, delete on tables to authenticated;
alter default privileges in schema public grant usage, select on sequences to authenticated;

-- ---------- Baixas de produto acabado e envase parcial (incluído em 05/12/2026) ----------
-- ---------- 1) baixas de produto acabado ----------
create table if not exists baixas_pa (
  id text primary key,
  data date,
  sku text not null references produtos(sku),
  quantidade integer not null check (quantidade > 0),
  motivo text not null check (motivo in ('Uso próprio','Brinde','Amostra','Quebra/perda','Outro')),
  lote text,
  observacao text,
  criado_em timestamptz default now()
);
alter table baixas_pa enable row level security;
drop policy if exists ler on baixas_pa; drop policy if exists inserir on baixas_pa;
drop policy if exists alterar on baixas_pa; drop policy if exists excluir on baixas_pa;
create policy ler on baixas_pa for select to authenticated using (true);
create policy inserir on baixas_pa for insert to authenticated with check (public.pode_editar());
create policy alterar on baixas_pa for update to authenticated using (public.pode_editar());
create policy excluir on baixas_pa for delete to authenticated using (public.is_admin());
grant select, insert, update, delete on baixas_pa to authenticated;

drop view if exists v_estoque_pa;
create view v_estoque_pa as
select p.sku, p.nome,
  coalesce((select sum(qtd_aprovada) from ordens_producao o where o.sku = p.sku), 0) as produzido,
  coalesce((select sum(quantidade) from vendas v where v.sku = p.sku and coalesce(v.status_pedido,'') <> 'Cancelado'), 0) as vendido,
  coalesce((select sum(quantidade) from baixas_pa b where b.sku = p.sku), 0) as baixas,
  coalesce((select sum(qtd_aprovada) from ordens_producao o where o.sku = p.sku), 0)
  - coalesce((select sum(quantidade) from vendas v where v.sku = p.sku and coalesce(v.status_pedido,'') <> 'Cancelado'), 0)
  - coalesce((select sum(quantidade) from baixas_pa b where b.sku = p.sku), 0) as disponivel
from produtos p;
grant select on v_estoque_pa to authenticated;

create or replace function public.checa_estoque_baixa() returns trigger
language plpgsql as $$
declare disp numeric;
begin
  select disponivel into disp from v_estoque_pa where sku = new.sku;
  if tg_op = 'UPDATE' and old.sku = new.sku then disp := disp + old.quantidade; end if;
  if coalesce(disp,0) < new.quantidade then
    raise exception 'Estoque insuficiente para % (disponível: %, baixa: %)', new.sku, coalesce(disp,0), new.quantidade;
  end if;
  return new;
end $$;
drop trigger if exists trg_checa_estoque_baixa on baixas_pa;
create trigger trg_checa_estoque_baixa before insert or update on baixas_pa
  for each row execute function public.checa_estoque_baixa();

-- ---------- 2) envase parcial: frascos/embalagens podem ser baixados mais de uma vez por OP ----------
drop index if exists ux_mov_consumo_op;
create unique index ux_mov_consumo_op on movimentos(documento, codigo)
  where tipo = 'Consumo-Produção' and codigo not like 'FRS-%' and codigo not in ('VALV-SPRAY','TAMPA','ETIQ','EMB-CAIXA');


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
