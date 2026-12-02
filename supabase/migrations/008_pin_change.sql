-- 008: o próprio membro troca o PIN (exige o PIN atual). O admin continua podendo resetar (006). Idempotente.
create or replace function public.pin_change(p_current text, p_new text)
returns jsonb
language plpgsql security definer
set search_path = public, extensions
as $$
declare
  v_uid uuid := auth.uid();
  v_id  uuid := public.pin_member_id();
begin
  if v_id is null then
    raise exception 'Sem permissão' using errcode = '42501';
  end if;
  if p_new is null or p_new !~ '^[0-9]{4,12}$' then
    return jsonb_build_object('ok', false, 'error', 'invalid_format');
  end if;
  if public._pin_locked() then
    return jsonb_build_object('ok', false, 'error', 'locked');
  end if;

  -- Confirma o PIN atual (erro conta no limite anti força bruta).
  if not exists (
    select 1 from public.member_pins p
     where p.member_id = v_id and p.pin_hash = crypt(coalesce(p_current, ''), p.pin_hash)
  ) then
    insert into public.pin_attempts (uid) values (v_uid);
    return jsonb_build_object('ok', false, 'error', 'wrong_current');
  end if;

  if p_new = p_current then
    return jsonb_build_object('ok', false, 'error', 'same_pin');
  end if;

  -- O PIN identifica a pessoa no login: não pode repetir o de outro membro.
  if exists (
    select 1 from public.member_pins p
     where p.member_id <> v_id and p.pin_hash = crypt(p_new, p.pin_hash)
  ) then
    insert into public.pin_attempts (uid) values (v_uid);
    return jsonb_build_object('ok', false, 'error', 'pin_in_use');
  end if;

  update public.member_pins
     set pin_hash = crypt(p_new, gen_salt('bf', 10)), created_at = now()
   where member_id = v_id;
  return jsonb_build_object('ok', true);
end;
$$;

revoke all on function public.pin_change(text, text) from public, anon;
grant execute on function public.pin_change(text, text) to authenticated;
