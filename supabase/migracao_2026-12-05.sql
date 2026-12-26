-- =====================================================================
-- PYSK · Atualização de 05/12/2026  (rodar UMA vez no SQL Editor do Supabase,
-- ANTES de publicar a nova versão do app)
--  1) Nova tabela de baixas de produto acabado (uso próprio, brinde, amostra, quebra)
--  2) Envase: permite baixar frascos mais de uma vez na mesma OP (envase parcial)
--  3) Remove YSL Y e Invictus Shopee (não existiram)
--  4) Frascos a R$14,90 + 6 frascos comprados depois da 1ª leva
--  5) Refaz o Lote 1 conforme informado pelo usuário em 05/12/2026
--  6) Omnia 30 g (toda usada) e Prada 18 g usados (sobram 12 g)
--  7) Vendas reais: 4 combos de R$189 + 4 avulsos de R$100 = 12 frascos
-- Pode ser executado mesmo que o script de limpeza do YSL já tenha sido rodado.
-- =====================================================================
begin;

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

-- ---------- 3) remover YSL Y e Invictus Shopee ----------
delete from vendas where id in ('V0001','V0002','V0003','V0004','V0005');   -- recriadas no passo 7
delete from movimentos where documento in ('C019','C020','OP-L1-06','OP-L1-07');
delete from ordens_producao where id in ('OP-L1-06','OP-L1-07');
delete from compras where id in ('C019','C020');
delete from produtos where sku = 'PYSK-YSLY-50';
delete from fichas where id in ('FT-YSLY-V4','FT-INVSHP-V4');
delete from insumos where codigo in ('ESS-YSLY-SHP','ESS-INVICTUS-SHP');
delete from contas_pagar where id = 'P008';
update produtos set observacoes = 'Lote 1 sem produção de Invictus; Lote 2 usa essência BQ (Manual).' where sku = 'PYSK-INVICTUS-50';
insert into fornecedores (id, nome, cnpj, contato) values ('F004','RIZZO LTDA (Rizzo Mega)',null,'Rua Cavalheiro Basílio Jafet, 128 · SAC (11) 99591-7054')
  on conflict (id) do nothing;

-- ---------- 4) frascos a R$14,90 ----------
update compras set valor_unitario = 14.90, descricao = 'Frasco perfume c/ válvula 50 mL (lote 8 un)',
  observacoes = 'V4: 8 frascos. Preço corrigido pelo usuário em 05/12/2026: R$14,90 (válvula e tampa inclusas).' where id = 'C021';
update insumos set descricao = 'Frasco perfume 50 mL c/ válvula e tampa' where codigo = 'FRS-50';
update contas_pagar set valor = 119.20, descricao = 'Frascos 50 mL (C021) — 8 × R$14,90' where id = 'P009';
insert into compras (id, seq, data, nf, fornecedor_id, cod_fornecedor, codigo, descricao, categoria, tipo, quantidade, unidade, conteudo,
  unidade_estoque, valor_unitario, frete_manual, impostos_destacados, impostos_nao_recup, forma_pagamento, origem, lote, observacoes)
values ('C021B', 22, null, null, 'F003', null, 'FRS-50', 'Frasco perfume c/ válvula 50 mL (6 un, após a 1ª leva)', 'Frasco', 'Embalagem',
  6, 'un', 1, 'un', 14.90, 0, 0, 0, 'Não informado', 'Informado pelo usuário', 'L1', 'Usados nos 6 VIP Black da 2ª produção. PENDENTE: data e fornecedor.')
on conflict (id) do nothing;
insert into contas_pagar (id, credor, descricao, categoria, referencia, parcela, competencia, vencimento, valor, data_pagamento, forma_pagamento, observacoes)
values ('P009B', 'Não informado', 'Frascos 50 mL (C021B) — 6 × R$14,90', 'Embalagem', 'C021B', '1/1', null, null, 89.40, null, 'Não informado',
  'PENDENTE: informe a data em que pagou (Contas a pagar → editar → data de pagamento).')
on conflict (id) do nothing;

-- ---------- 5) refazer o Lote 1 ----------
delete from movimentos where lote = 'L1' and tipo = 'Consumo-Produção';
delete from movimentos where documento in ('C021','C021B') and tipo = 'Entrada-Compra';
update movimentos set seq = seq + 1000 where seq > 9;     -- abre espaço logo após a NF 39005, preservando a ordem cronológica

update ordens_producao set ficha_id = 'FT-VIPBLACK-100ML', escala = 1, qtd_produzida = 2, qtd_aprovada = 2, status = 'Finalizada',
  observacoes = '1ª leva: 25 g de VIP Black → 2 frascos 50 mL (vendidos).' where id = 'OP-L1-01';
update ordens_producao set qtd_produzida = 2, qtd_aprovada = 2, status = 'Finalizada', observacoes = '1ª leva: 100 mL → 2 frascos (vendidos). Sobra de 5 g reaproveitada na OP-L2-10.' where id = 'OP-L1-02';
update ordens_producao set qtd_produzida = 2, qtd_aprovada = 2, status = 'Finalizada', observacoes = '1ª leva: 100 mL → 2 frascos (vendidos). Sobra de 10 g na OP-L2-11.' where id = 'OP-L1-03';
update ordens_producao set qtd_produzida = 2, qtd_aprovada = 2, status = 'Finalizada', observacoes = '1ª leva: 100 mL → 2 frascos (1 vendido, 1 uso próprio). Sobra na OP-L2-13.' where id = 'OP-L1-05';
update ordens_producao set status = 'Finalizada', observacoes = '1ª leva: 100 mL feitos ("fiz e vendi/dei"). PENDENTE: nº de frascos, vendas e envase.' where id = 'OP-L1-04';
insert into ordens_producao (id, lote, data_producao, sku, ficha_id, escala, qtd_produzida, qtd_aprovada, inicio_maceracao, data_filtragem, status, observacoes)
values ('OP-L1-08','L1',null,'PYSK-VIPBLACK-50','FT-VIPBLACK-100ML',3,6,6,null,null,'Finalizada','2ª produção: 75 g restantes de VIP Black → 6 frascos (5 vendidos, 1 brinde).')
on conflict (id) do nothing;

-- movimentos em ordem (um insert por linha, para as travas de saldo enxergarem cada passo)
insert into movimentos (seq,data,tipo,codigo,documento,quantidade,unidade,lote,observacao) values (10,'2026-10-15','Entrada-Compra','FRS-50','C021',8,'un','L1','Entrada da compra C021');
insert into movimentos (seq,data,tipo,codigo,documento,quantidade,unidade,lote,observacao) values (11,null,'Consumo-Produção','ESS-VIPBLACK','OP-L1-01',25,'g','L1','1ª leva VIP Black (Tab. 2.1)');
insert into movimentos (seq,data,tipo,codigo,documento,quantidade,unidade,lote,observacao) values (12,null,'Consumo-Produção','GALAX-50','OP-L1-01',1.5,'g','L1','1ª leva VIP Black');
insert into movimentos (seq,data,tipo,codigo,documento,quantidade,unidade,lote,observacao) values (13,null,'Consumo-Produção','BASE-BIG','OP-L1-01',59.2,'g','L1','1ª leva VIP Black');
insert into movimentos (seq,data,tipo,codigo,documento,quantidade,unidade,lote,observacao) values (14,null,'Consumo-Produção','FRS-50','OP-L1-01',2,'un','L1','Envase');
insert into movimentos (seq,data,tipo,codigo,documento,quantidade,unidade,lote,observacao) values (15,null,'Consumo-Produção','ESS-PHANTOM','OP-L1-02',25,'g','L1','1ª leva Phantom (Tab. 2.1)');
insert into movimentos (seq,data,tipo,codigo,documento,quantidade,unidade,lote,observacao) values (16,null,'Consumo-Produção','GALAX-50','OP-L1-02',1.4,'g','L1','1ª leva Phantom');
insert into movimentos (seq,data,tipo,codigo,documento,quantidade,unidade,lote,observacao) values (17,null,'Consumo-Produção','BASE-BIG','OP-L1-02',59.3,'g','L1','1ª leva Phantom');
insert into movimentos (seq,data,tipo,codigo,documento,quantidade,unidade,lote,observacao) values (18,null,'Consumo-Produção','FRS-50','OP-L1-02',2,'un','L1','Envase');
insert into movimentos (seq,data,tipo,codigo,documento,quantidade,unidade,lote,observacao) values (19,null,'Consumo-Produção','ESS-SAUVAGE','OP-L1-03',20,'g','L1','1ª leva Sauvage (Tab. 2.1)');
insert into movimentos (seq,data,tipo,codigo,documento,quantidade,unidade,lote,observacao) values (20,null,'Consumo-Produção','GALAX-50','OP-L1-03',0.6,'g','L1','1ª leva Sauvage');
insert into movimentos (seq,data,tipo,codigo,documento,quantidade,unidade,lote,observacao) values (21,null,'Consumo-Produção','BASE-BIG','OP-L1-03',64.2,'g','L1','1ª leva Sauvage');
insert into movimentos (seq,data,tipo,codigo,documento,quantidade,unidade,lote,observacao) values (22,null,'Consumo-Produção','FRS-50','OP-L1-03',2,'un','L1','Envase');
insert into movimentos (seq,data,tipo,codigo,documento,quantidade,unidade,lote,observacao) values (23,null,'Consumo-Produção','ESS-212SEXY','OP-L1-04',22,'g','L1','1ª leva 212 Sexy (Tab. 2.1)');
insert into movimentos (seq,data,tipo,codigo,documento,quantidade,unidade,lote,observacao) values (24,null,'Consumo-Produção','GALAX-50','OP-L1-04',1.2,'g','L1','1ª leva 212 Sexy');
insert into movimentos (seq,data,tipo,codigo,documento,quantidade,unidade,lote,observacao) values (25,null,'Consumo-Produção','BASE-BIG','OP-L1-04',61.8,'g','L1','1ª leva 212 Sexy');
insert into movimentos (seq,data,tipo,codigo,documento,quantidade,unidade,lote,observacao) values (26,null,'Consumo-Produção','ESS-CHMEN','OP-L1-05',22,'g','L1','1ª leva CH Men (Tab. 2.1)');
insert into movimentos (seq,data,tipo,codigo,documento,quantidade,unidade,lote,observacao) values (27,null,'Consumo-Produção','GALAX-50','OP-L1-05',1.0,'g','L1','1ª leva CH Men');
insert into movimentos (seq,data,tipo,codigo,documento,quantidade,unidade,lote,observacao) values (28,null,'Consumo-Produção','BASE-BIG','OP-L1-05',62.0,'g','L1','1ª leva CH Men');
insert into movimentos (seq,data,tipo,codigo,documento,quantidade,unidade,lote,observacao) values (29,null,'Consumo-Produção','FRS-50','OP-L1-05',2,'un','L1','Envase');
insert into movimentos (seq,data,tipo,codigo,documento,quantidade,unidade,lote,observacao) values (30,null,'Entrada-Compra','FRS-50','C021B',6,'un','L1','Entrada da compra C021B');
insert into movimentos (seq,data,tipo,codigo,documento,quantidade,unidade,lote,observacao) values (31,null,'Consumo-Produção','ESS-VIPBLACK','OP-L1-08',75,'g','L1','2ª produção VIP Black (Tab. 2.1 × 3)');
insert into movimentos (seq,data,tipo,codigo,documento,quantidade,unidade,lote,observacao) values (32,null,'Consumo-Produção','GALAX-50','OP-L1-08',4.5,'g','L1','2ª produção VIP Black');
insert into movimentos (seq,data,tipo,codigo,documento,quantidade,unidade,lote,observacao) values (33,null,'Consumo-Produção','BASE-BIG','OP-L1-08',177.6,'g','L1','2ª produção VIP Black');
insert into movimentos (seq,data,tipo,codigo,documento,quantidade,unidade,lote,observacao) values (34,null,'Consumo-Produção','FRS-50','OP-L1-08',6,'un','L1','Envase');

-- ---------- 6) Omnia e Prada ----------
update movimentos set quantidade = 30, observacao = 'Usuário: essência toda usada em 100 mL (05/12/2026). Galaxolide/base: Tab. 2.1 — confirmar.'
  where documento = 'OP-L2-08' and codigo = 'ESS-OMNIA' and tipo = 'Consumo-Produção';
update movimentos set quantidade = 18, observacao = 'Usuário: sobram ~12 g (05/12/2026). Galaxolide/base: Tab. 2.1 — confirmar.'
  where documento = 'OP-L2-09' and codigo = 'ESS-PARADOXE' and tipo = 'Consumo-Produção';
update ordens_producao set escala = 1, observacoes = '30 g de Omnia (toda a essência) em 100 mL. Gramas de Galaxolide/base a confirmar.' where id = 'OP-L2-08';

-- ---------- 7) vendas e baixas do Lote 1 (12 vendidos + 2 baixas) ----------
insert into vendas (id,pedido,data,cliente_id,canal,sku,quantidade,preco_unitario,desconto,forma_pagamento,parcelas,taxa_override,frete_vendedor,status_pagamento,status_pedido,data_recebimento,lote,observacoes)
values ('V0001','PED-0001','2026-10-18','CLI-0001','Instagram','PYSK-SAUVAGE-50',2,100,11,'Não informado',1,0.11,0,'Recebido','Entregue','2026-10-18','L1','Combo 2 × 50 mL por R$189. Data/canal da V4; fragrância distribuída conforme relato do usuário.');
insert into vendas (id,pedido,data,cliente_id,canal,sku,quantidade,preco_unitario,desconto,forma_pagamento,parcelas,taxa_override,frete_vendedor,status_pagamento,status_pedido,data_recebimento,lote,observacoes)
values ('V0002','PED-0002','2026-10-18','CLI-0001','Instagram','PYSK-PHANTOM-50',2,100,11,'Não informado',1,0.11,0,'Recebido','Entregue','2026-10-18','L1','Combo R$189.');
insert into vendas (id,pedido,data,cliente_id,canal,sku,quantidade,preco_unitario,desconto,forma_pagamento,parcelas,taxa_override,frete_vendedor,status_pagamento,status_pedido,data_recebimento,lote,observacoes)
values ('V0003','PED-0003','2026-10-19','CLI-0001','Boca a boca','PYSK-VIPBLACK-50',2,100,11,'Não informado',1,0.11,0,'Recebido','Entregue','2026-10-19','L1','Combo R$189 (1ª leva VIP Black).');
insert into vendas (id,pedido,data,cliente_id,canal,sku,quantidade,preco_unitario,desconto,forma_pagamento,parcelas,taxa_override,frete_vendedor,status_pagamento,status_pedido,data_recebimento,lote,observacoes)
values ('V0004','PED-0004','2026-10-19','CLI-0001','WhatsApp','PYSK-CHMEN-50',1,100,0,'Não informado',1,0.11,0,'Recebido','Entregue','2026-10-19','L1','Avulso R$100.');
insert into vendas (id,pedido,data,cliente_id,canal,sku,quantidade,preco_unitario,desconto,forma_pagamento,parcelas,taxa_override,frete_vendedor,status_pagamento,status_pedido,data_recebimento,lote,observacoes)
values ('V0005','PED-0005','2026-10-20','CLI-0001','WhatsApp','PYSK-VIPBLACK-50',1,100,0,'Não informado',1,0.11,0,'Recebido','Entregue','2026-10-20','L1','Avulso R$100 (2ª produção VIP Black).');
insert into vendas (id,pedido,data,cliente_id,canal,sku,quantidade,preco_unitario,desconto,forma_pagamento,parcelas,taxa_override,frete_vendedor,status_pagamento,status_pedido,data_recebimento,lote,observacoes)
values ('VL1-06','PED-L1-06','2026-10-20','CLI-0001','Outro','PYSK-VIPBLACK-50',2,100,11,'Não informado',1,0.11,0,'Recebido','Entregue','2026-10-20','L1','Combo R$189 (2ª produção). DATA NÃO INFORMADA — ajuste em Vendas.');
insert into vendas (id,pedido,data,cliente_id,canal,sku,quantidade,preco_unitario,desconto,forma_pagamento,parcelas,taxa_override,frete_vendedor,status_pagamento,status_pedido,data_recebimento,lote,observacoes)
values ('VL1-07','PED-L1-07','2026-10-20','CLI-0001','Outro','PYSK-VIPBLACK-50',1,100,0,'Não informado',1,0.11,0,'Recebido','Entregue','2026-10-20','L1','Avulso R$100 (2ª produção). DATA NÃO INFORMADA — ajuste em Vendas.');
insert into vendas (id,pedido,data,cliente_id,canal,sku,quantidade,preco_unitario,desconto,forma_pagamento,parcelas,taxa_override,frete_vendedor,status_pagamento,status_pedido,data_recebimento,lote,observacoes)
values ('VL1-08','PED-L1-08','2026-10-20','CLI-0001','Outro','PYSK-VIPBLACK-50',1,100,0,'Não informado',1,0.11,0,'Recebido','Entregue','2026-10-20','L1','Avulso R$100 (2ª produção). DATA NÃO INFORMADA — ajuste em Vendas.');
insert into baixas_pa (id,data,sku,quantidade,motivo,lote,observacao) values ('B0001',null,'PYSK-CHMEN-50',1,'Uso próprio','L1','CH Men da 1ª leva que ficou com você.') on conflict (id) do nothing;
insert into baixas_pa (id,data,sku,quantidade,motivo,lote,observacao) values ('B0002',null,'PYSK-VIPBLACK-50',1,'Brinde','L1','1 VIP Black da 2ª produção dado de presente.') on conflict (id) do nothing;

select setval(pg_get_serial_sequence('movimentos','seq'), (select max(seq) from movimentos));

commit;

-- Conferência (deve mostrar todos os perfumes do Lote 1 com disponível = 0)
select sku, produzido, vendido, baixas, disponivel from v_estoque_pa where produzido > 0 order by sku;
