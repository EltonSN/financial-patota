-- 005: espaço PatoTrip (viagens, custos, parcelas). Idempotente.
-- ATENÇÃO: RLS com políticas abertas (anon), igual a `expenses` — não protege dados ainda.

create table if not exists public.trips (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  destination text,
  start_date  date,
  end_date    date,
  archived    boolean not null default false,
  created_by  text,
  created_at  timestamptz not null default now()
);

-- Membros da viagem: nome de um membro da Patota ou convidado (is_guest) só desta viagem.
create table if not exists public.trip_members (
  id        uuid primary key default gen_random_uuid(),
  trip_id   uuid not null references public.trips(id) on delete cascade,
  name      text not null,
  is_guest  boolean not null default false,
  pix_key   text,
  unique (trip_id, name)
);

-- Custo da viagem: pago por `payer` (o responsável), dividido entre os envolvidos.
create table if not exists public.trip_costs (
  id            uuid primary key default gen_random_uuid(),
  trip_id       uuid not null references public.trips(id) on delete cascade,
  title         text not null,
  description   text,
  category      text not null default 'outros',
  amount_cents  integer not null check (amount_cents > 0),
  payer         text not null,
  installments  integer not null default 1 check (installments between 1 and 60),
  first_due     date,
  created_by    text,
  created_at    timestamptz not null default now()
);

-- Parte de cada pessoa no custo (centavos, total — antes de parcelar).
create table if not exists public.trip_cost_shares (
  cost_id  uuid not null references public.trip_costs(id) on delete cascade,
  member   text not null,
  cents    integer not null check (cents >= 0),
  primary key (cost_id, member)
);

-- Parcelas marcadas. Ausência de linha = pendente.
-- claimed = a pessoa diz que pagou; paid = o responsável confirmou.
create table if not exists public.trip_installment_payments (
  cost_id       uuid not null references public.trip_costs(id) on delete cascade,
  member        text not null,
  number        integer not null check (number >= 1),
  status        text not null check (status in ('claimed', 'paid')),
  claimed_at    timestamptz,
  confirmed_at  timestamptz,
  primary key (cost_id, member, number)
);

create index if not exists trip_members_trip_idx on public.trip_members (trip_id);
create index if not exists trip_costs_trip_idx on public.trip_costs (trip_id);

do $$
declare t text;
begin
  foreach t in array array['trips','trip_members','trip_costs','trip_cost_shares','trip_installment_payments'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists %I on public.%I', t || '_open', t);
    execute format(
      'create policy %I on public.%I for all to anon, authenticated using (true) with check (true)',
      t || '_open', t);
    if not exists (
      select 1 from pg_publication_tables
       where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

-- Renomear membro agora também propaga para as viagens.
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

  update public.trip_members set name = new_name where name = old_name and not is_guest;
  update public.trips set created_by = new_name where created_by = old_name;
  update public.trip_costs
     set payer = case when payer = old_name then new_name else payer end,
         created_by = case when created_by = old_name then new_name else created_by end
   where payer = old_name or created_by = old_name;
  update public.trip_cost_shares set member = new_name where member = old_name;
  update public.trip_installment_payments set member = new_name where member = old_name;
end;
$$;

revoke all on function public.rename_member(text, text) from public, anon;
grant execute on function public.rename_member(text, text) to authenticated;
