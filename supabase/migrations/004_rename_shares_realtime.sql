-- 004: divisão desigual, renomear membro atômico e realtime. Idempotente.

-- 1) Divisão desigual: `shares_cents` é paralelo a `involved` (mesma ordem), em centavos.
--    NULL = divisão igual entre os envolvidos.
alter table public.expenses add column if not exists shares_cents integer[];

alter table public.expenses drop constraint if exists expenses_shares_len;
alter table public.expenses
  add constraint expenses_shares_len
  check (shares_cents is null or cardinality(shares_cents) = cardinality(involved));

-- 2) Renomear membro em uma única transação (members + payer/involved/created_by do histórico).
create or replace function public.rename_member(old_name text, new_name text)
returns void
language plpgsql
as $$
begin
  if auth.role() <> 'authenticated' then
    raise exception 'Sem permissão' using errcode = '42501';
  end if;

  update public.members set name = new_name where name = old_name;

  update public.expenses
     set payer      = case when payer = old_name then new_name else payer end,
         involved   = array_replace(involved, old_name, new_name),
         created_by = case when created_by = old_name then new_name else created_by end
   where payer = old_name or old_name = any(involved) or created_by = old_name;
end;
$$;

revoke all on function public.rename_member(text, text) from public, anon;
grant execute on function public.rename_member(text, text) to authenticated;

-- 3) Realtime: publica as tabelas para o app atualizar entre dispositivos.
do $$
declare t text;
begin
  foreach t in array array['expenses', 'members', 'app_settings'] loop
    if not exists (
      select 1 from pg_publication_tables
       where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;
