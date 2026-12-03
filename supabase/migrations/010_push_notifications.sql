-- Notificações push (Web Push): um registro por aparelho de um MEMBRO com PIN.
-- Convidados do PatoTrip não registram aparelho (evita se passar por outra pessoa).
-- A tabela não tem política: só as RPCs abaixo (SECURITY DEFINER) e a Edge Function `notify`
-- (service role) a acessam.

create table if not exists public.push_subscriptions (
  endpoint    text primary key,
  member_id   uuid not null references public.members(id) on delete cascade,
  p256dh      text not null,
  auth        text not null,
  created_at  timestamptz not null default now()
);
create index if not exists push_subscriptions_member_idx on public.push_subscriptions (member_id);

alter table public.push_subscriptions enable row level security;
revoke all on public.push_subscriptions from public, anon, authenticated;

-- Membro (ativo) da sessão atual, ou null.
create or replace function public._session_member()
returns uuid
language sql stable security definer
set search_path = public
as $$
  select s.member_id
    from public.pin_sessions s
    join public.members m on m.id = s.member_id
   where s.uid = auth.uid() and m.active
$$;
revoke all on function public._session_member() from public, anon, authenticated;

-- Registra (ou move para o membro atual) o aparelho.
create or replace function public.push_subscribe(p_endpoint text, p_p256dh text, p_auth text)
returns jsonb
language plpgsql security definer
set search_path = public
as $$
declare v_member uuid := public._session_member();
begin
  if v_member is null then
    return jsonb_build_object('ok', false, 'error', 'no_session');
  end if;
  if coalesce(p_endpoint, '') = '' or coalesce(p_p256dh, '') = '' or coalesce(p_auth, '') = ''
     or length(p_endpoint) > 1000 then
    return jsonb_build_object('ok', false, 'error', 'invalid');
  end if;
  insert into public.push_subscriptions (endpoint, member_id, p256dh, auth)
  values (p_endpoint, v_member, p_p256dh, p_auth)
  on conflict (endpoint) do update
    set member_id = excluded.member_id, p256dh = excluded.p256dh, auth = excluded.auth, created_at = now();
  return jsonb_build_object('ok', true);
end;
$$;

-- Remove o aparelho do membro atual.
create or replace function public.push_unsubscribe(p_endpoint text)
returns void
language sql security definer
set search_path = public
as $$
  delete from public.push_subscriptions
   where endpoint = p_endpoint and member_id = public._session_member()
$$;

-- O aparelho está registrado para o membro atual?
create or replace function public.push_status(p_endpoint text)
returns boolean
language sql stable security definer
set search_path = public
as $$
  select exists (
    select 1 from public.push_subscriptions
     where endpoint = p_endpoint and member_id = public._session_member()
  )
$$;

revoke all on function public.push_subscribe(text, text, text), public.push_unsubscribe(text), public.push_status(text) from public, anon;
grant execute on function public.push_subscribe(text, text, text), public.push_unsubscribe(text), public.push_status(text) to authenticated;
