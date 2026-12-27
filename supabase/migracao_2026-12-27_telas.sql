-- PYSK · Atualização de 27/12/2026: escolher quais telas cada pessoa vê
-- Rodar UMA vez no SQL Editor do Supabase (pode rodar de novo sem problema). Não apaga nada.
-- telas vazio (null) = vê todas as telas que o grupo dela permite (como é hoje).

alter table perfis   add column if not exists telas text[];
alter table convites add column if not exists telas text[];

-- Primeiro acesso: além do grupo, copia as telas escolhidas no convite
create or replace function public.novo_usuario() returns trigger
language plpgsql security definer set search_path = public as $$
declare c convites%rowtype;
begin
  select * into c from convites where lower(email) = lower(new.email);
  if (select count(*) from perfis) = 0 then
    insert into perfis (id, nome, email, papel, financas) values (new.id, coalesce(new.raw_user_meta_data->>'nome', new.email), new.email, 'admin', 'total');
  elsif found then
    insert into perfis (id, nome, email, papel, financas, telas) values (new.id, coalesce(c.nome, new.email), new.email, c.papel, c.financas, c.telas);
    delete from convites where lower(email) = lower(new.email);
  else
    insert into perfis (id, nome, email, papel, financas) values (new.id, coalesce(new.raw_user_meta_data->>'nome', new.email), new.email, 'sem_acesso', 'nenhum');
  end if;
  return new;
end $$;
