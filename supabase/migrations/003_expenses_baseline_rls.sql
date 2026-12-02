-- Baseline da tabela `expenses` + RLS ligada.
-- ATENÇÃO: as políticas abaixo PRESERVAM o comportamento atual (anon lê/insere/edita/apaga),
-- então ainda NÃO protegem os dados: só tornam o acesso explícito e versionado.
-- Endurecer de verdade exige identificar quem usa o app (Auth/PIN/RPC) — ver backlog no CLAUDE.md.
-- Reconstruída a partir do código: confira com o banco real antes de rodar em produção.

create table if not exists public.expenses (
  id             text primary key,
  title          text not null,
  amount         numeric(12,2) not null check (amount > 0),
  payer          text not null,
  due_date       date,
  involved       text[] not null default '{}',
  date_added     timestamptz not null default now(),
  is_settlement  boolean not null default false,
  created_by     text
);

create index if not exists expenses_date_added_idx on public.expenses (date_added);

alter table public.expenses enable row level security;

drop policy if exists "expenses_open_select" on public.expenses;
create policy "expenses_open_select" on public.expenses for select to anon, authenticated using (true);
drop policy if exists "expenses_open_insert" on public.expenses;
create policy "expenses_open_insert" on public.expenses for insert to anon, authenticated with check (true);
drop policy if exists "expenses_open_update" on public.expenses;
create policy "expenses_open_update" on public.expenses for update to anon, authenticated using (true) with check (true);
drop policy if exists "expenses_open_delete" on public.expenses;
create policy "expenses_open_delete" on public.expenses for delete to anon, authenticated using (true);
