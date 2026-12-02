-- 006: PIN de acesso ao espaço da Patota (privado) + RLS real em `expenses`. Idempotente.
--
-- Modelo: o browser abre uma sessão ANÔNIMA do Supabase Auth (precisa estar habilitada em
-- Authentication > Sign In / Providers > "Allow anonymous sign-ins"). O PIN é validado só aqui,
-- em funções SECURITY DEFINER, que associam o `auth.uid()` anônimo a um membro (`pin_sessions`).
-- As políticas de RLS passam a exigir essa associação (ou o admin logado por e-mail/senha).
-- O PatoTrip continua público (políticas abertas da 005 não mudam).
--
-- ATENÇÃO: depois de rodar esta migração, o app ANTIGO deixa de enxergar `expenses`.
-- Rode a migração e publique o front-end novo juntos. Para o admin continuar valendo,
-- desative também "Allow new users to sign up" (senão qualquer pessoa pode criar conta e virar admin).

create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------- tabelas internas
-- Nenhuma política: anon/authenticated não leem nem escrevem; só as funções abaixo (owner).
create table if not exists public.member_pins (
  member_id   uuid primary key references public.members(id) on delete cascade,
  pin_hash    text not null,
  created_at  timestamptz not null default now()
);

-- Quem (sessão anônima) está autenticado como qual membro.
create table if not exists public.pin_sessions (
  uid         uuid primary key references auth.users(id) on delete cascade,
  member_id   uuid not null references public.members(id) on delete cascade,
  created_at  timestamptz not null default now()
);

-- Tentativas erradas (limite por sessão e global, anti força bruta).
create table if not exists public.pin_attempts (
  id   bigint generated always as identity primary key,
  uid  uuid,
  at   timestamptz not null default now()
);
create index if not exists pin_attempts_at_idx on public.pin_attempts (at);

alter table public.member_pins   enable row level security;
alter table public.pin_sessions  enable row level security;
alter table public.pin_attempts  enable row level security;
revoke all on public.member_pins, public.pin_sessions, public.pin_attempts from public, anon, authenticated;

-- ---------------------------------------------------------------- helpers de autorização
-- Admin = usuário logado por e-mail/senha (sessão anônima também tem role `authenticated`, por isso o filtro).
create or replace function public.is_admin()
returns boolean
language sql stable
as $$
  select auth.role() = 'authenticated'
     and coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) = false
$$;

-- Acesso ao espaço da Patota: admin ou sessão anônima ligada a um membro ativo.
create or replace function public.is_patota()
returns boolean
language sql stable security definer
set search_path = public
as $$
  select public.is_admin() or exists (
    select 1
      from public.pin_sessions s
      join public.members m on m.id = s.member_id
     where s.uid = auth.uid() and m.active
  )
$$;

grant execute on function public.is_admin(), public.is_patota() to anon, authenticated;

-- Bloqueio: 5 erros em 10 min por sessão ou 30 erros em 10 min no total.
create or replace function public._pin_locked()
returns boolean
language sql stable security definer
set search_path = public
as $$
  select (select count(*) from public.pin_attempts
           where uid = auth.uid() and at > now() - interval '10 minutes') >= 5
      or (select count(*) from public.pin_attempts
           where at > now() - interval '10 minutes') >= 30
$$;
revoke all on function public._pin_locked() from public, anon, authenticated;

-- ---------------------------------------------------------------- funções do PIN (chamadas pelo app)
-- Membros ativos que ainda não configuraram PIN (tela de primeiro acesso).
create or replace function public.pin_setup_candidates()
returns table (id uuid, name text)
language sql stable security definer
set search_path = public
as $$
  select m.id, m.name
    from public.members m
   where m.active and not exists (select 1 from public.member_pins p where p.member_id = m.id)
   order by m.position, m.name
$$;

-- Primeiro acesso: define o PIN (hash bcrypt) e já abre a sessão. Só funciona se o membro não tem PIN.
create or replace function public.pin_setup(p_member_id uuid, p_pin text)
returns jsonb
language plpgsql security definer
set search_path = public, extensions
as $$
declare
  v_uid uuid := auth.uid();
  v_name text;
  v_rows integer;
begin
  if v_uid is null or public.is_admin() then
    raise exception 'Sessão inválida' using errcode = '42501';
  end if;
  if p_pin is null or p_pin !~ '^[0-9]{4,12}$' then
    return jsonb_build_object('ok', false, 'error', 'invalid_format');
  end if;
  if public._pin_locked() then
    return jsonb_build_object('ok', false, 'error', 'locked');
  end if;

  select m.name into v_name from public.members m
   where m.id = p_member_id and m.active
     and not exists (select 1 from public.member_pins p where p.member_id = m.id);
  if v_name is null then
    return jsonb_build_object('ok', false, 'error', 'not_available');
  end if;

  -- O PIN identifica a pessoa sozinho no login: não pode repetir o de outro membro.
  if exists (select 1 from public.member_pins p where p.pin_hash = crypt(p_pin, p.pin_hash)) then
    insert into public.pin_attempts (uid) values (v_uid);
    return jsonb_build_object('ok', false, 'error', 'pin_in_use');
  end if;

  insert into public.member_pins (member_id, pin_hash)
  values (p_member_id, crypt(p_pin, gen_salt('bf', 10)))
  on conflict (member_id) do nothing;
  get diagnostics v_rows = row_count;
  if v_rows = 0 then
    return jsonb_build_object('ok', false, 'error', 'not_available');
  end if;

  insert into public.pin_sessions (uid, member_id) values (v_uid, p_member_id)
  on conflict (uid) do update set member_id = excluded.member_id, created_at = now();

  return jsonb_build_object('ok', true, 'member_id', p_member_id, 'name', v_name);
end;
$$;

-- Login: o PIN identifica o membro. Erro volta como resultado (não exceção) para o contador persistir.
create or replace function public.pin_login(p_pin text)
returns jsonb
language plpgsql security definer
set search_path = public, extensions
as $$
declare
  v_uid uuid := auth.uid();
  v_member public.members;
begin
  if v_uid is null or public.is_admin() then
    raise exception 'Sessão inválida' using errcode = '42501';
  end if;
  delete from public.pin_attempts where at < now() - interval '1 day';
  if public._pin_locked() then
    return jsonb_build_object('ok', false, 'error', 'locked');
  end if;
  if p_pin is null or p_pin !~ '^[0-9]{4,12}$' then
    insert into public.pin_attempts (uid) values (v_uid);
    return jsonb_build_object('ok', false, 'error', 'invalid_pin');
  end if;

  select m.* into v_member
    from public.member_pins p
    join public.members m on m.id = p.member_id
   where m.active and p.pin_hash = crypt(p_pin, p.pin_hash)
   limit 1;

  if v_member.id is null then
    insert into public.pin_attempts (uid) values (v_uid);
    return jsonb_build_object('ok', false, 'error', 'invalid_pin');
  end if;

  insert into public.pin_sessions (uid, member_id) values (v_uid, v_member.id)
  on conflict (uid) do update set member_id = excluded.member_id, created_at = now();

  return jsonb_build_object('ok', true, 'member_id', v_member.id, 'name', v_member.name);
end;
$$;

-- Quem sou eu (restaura a sessão ao recarregar a página). null = sem PIN ativo.
create or replace function public.pin_whoami()
returns jsonb
language sql stable security definer
set search_path = public
as $$
  select jsonb_build_object('member_id', m.id, 'name', m.name)
    from public.pin_sessions s
    join public.members m on m.id = s.member_id
   where s.uid = auth.uid() and m.active
$$;

create or replace function public.pin_logout()
returns void
language sql security definer
set search_path = public
as $$
  delete from public.pin_sessions where uid = auth.uid()
$$;

-- Admin: quais membros têm PIN.
create or replace function public.pin_admin_status()
returns setof uuid
language plpgsql stable security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Sem permissão' using errcode = '42501';
  end if;
  return query select member_id from public.member_pins;
end;
$$;

-- Admin: reset do PIN. Derruba as sessões do membro; no próximo acesso ele cria um novo PIN.
create or replace function public.pin_admin_reset(p_member_id uuid)
returns void
language plpgsql security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Sem permissão' using errcode = '42501';
  end if;
  delete from public.member_pins where member_id = p_member_id;
  delete from public.pin_sessions where member_id = p_member_id;
end;
$$;

revoke all on function
  public.pin_setup_candidates(), public.pin_setup(uuid, text), public.pin_login(text),
  public.pin_whoami(), public.pin_logout(), public.pin_admin_status(), public.pin_admin_reset(uuid)
from public, anon, authenticated;

grant execute on function public.pin_setup_candidates() to anon, authenticated;
grant execute on function public.pin_setup(uuid, text), public.pin_login(text),
  public.pin_whoami(), public.pin_logout() to authenticated;
grant execute on function public.pin_admin_status(), public.pin_admin_reset(uuid) to authenticated;

-- ---------------------------------------------------------------- RLS
-- expenses: só Patota (PIN) ou admin. Anon sem sessão não lê nada.
drop policy if exists "expenses_open_select" on public.expenses;
drop policy if exists "expenses_open_insert" on public.expenses;
drop policy if exists "expenses_open_update" on public.expenses;
drop policy if exists "expenses_open_delete" on public.expenses;
drop policy if exists "expenses_patota" on public.expenses;
create policy "expenses_patota" on public.expenses
  for all to authenticated using (public.is_patota()) with check (public.is_patota());

-- members / app_settings: leitura segue aberta (o PatoTrip precisa dos nomes); escrita só admin real
-- (antes bastava ser `authenticated`, o que agora incluiria as sessões anônimas).
drop policy if exists "members_write" on public.members;
create policy "members_write" on public.members
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "settings_write" on public.app_settings;
create policy "settings_write" on public.app_settings
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- rename_member: mesma lógica da 005, mas exige admin real.
create or replace function public.rename_member(old_name text, new_name text)
returns void
language plpgsql
as $$
begin
  if not public.is_admin() then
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
