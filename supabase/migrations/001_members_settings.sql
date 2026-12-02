-- Membros e configurações do app. Idempotente (pode rodar mais de uma vez).
-- Reconstruída a partir do código (a original não foi versionada): confira com o banco real.

create table if not exists public.members (
  id        uuid primary key default gen_random_uuid(),
  name      text not null unique,
  pix_key   text,
  active    boolean not null default true,
  position  integer not null default 0
);

create table if not exists public.app_settings (
  id          integer primary key check (id = 1),
  group_name  text not null default 'Financeiro Patota',
  updated_at  timestamptz not null default now()
);

insert into public.app_settings (id) values (1) on conflict (id) do nothing;

alter table public.members enable row level security;
alter table public.app_settings enable row level security;

-- Leitura aberta (anon); escrita só para o admin autenticado.
drop policy if exists "members_read" on public.members;
create policy "members_read" on public.members for select to anon, authenticated using (true);
drop policy if exists "members_write" on public.members;
create policy "members_write" on public.members for all to authenticated using (true) with check (true);

drop policy if exists "settings_read" on public.app_settings;
create policy "settings_read" on public.app_settings for select to anon, authenticated using (true);
drop policy if exists "settings_write" on public.app_settings;
create policy "settings_write" on public.app_settings for all to authenticated using (true) with check (true);
