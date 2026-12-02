-- 007: perfil do membro (nome, Pix, foto) editável pelo próprio membro logado com PIN. Idempotente.
-- Pré-requisito: 006. A escrita em `members` continua só para o admin; o membro usa as RPCs abaixo
-- (SECURITY DEFINER), que só alteram a linha do membro da sessão (`pin_sessions`).

alter table public.members add column if not exists avatar_url text;

-- Membro (ativo) da sessão atual, ou null.
create or replace function public.pin_member_id()
returns uuid
language sql stable security definer
set search_path = public
as $$
  select s.member_id
    from public.pin_sessions s
    join public.members m on m.id = s.member_id
   where s.uid = auth.uid() and m.active
$$;
revoke all on function public.pin_member_id() from public, anon;
grant execute on function public.pin_member_id() to authenticated;

-- Renomeia em members + histórico + viagens (corpo da rename_member da 005/006), sem checar quem chama.
create or replace function public._rename_member(old_name text, new_name text)
returns void
language plpgsql security definer
set search_path = public
as $$
begin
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
revoke all on function public._rename_member(text, text) from public, anon, authenticated;

-- Admin: mesma assinatura de antes.
create or replace function public.rename_member(old_name text, new_name text)
returns void
language plpgsql security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Sem permissão' using errcode = '42501';
  end if;
  perform public._rename_member(old_name, new_name);
end;
$$;
revoke all on function public.rename_member(text, text) from public, anon;
grant execute on function public.rename_member(text, text) to authenticated;

-- Membro: altera o próprio nome de exibição e a chave Pix.
create or replace function public.member_update_profile(p_name text, p_pix_key text)
returns jsonb
language plpgsql security definer
set search_path = public
as $$
declare
  v_id   uuid := public.pin_member_id();
  v_old  text;
  v_name text := btrim(coalesce(p_name, ''));
  v_pix  text := nullif(btrim(coalesce(p_pix_key, '')), '');
begin
  if v_id is null then
    raise exception 'Sem permissão' using errcode = '42501';
  end if;
  if char_length(v_name) not between 1 and 40 or v_name ~ '[\n\r]' then
    return jsonb_build_object('ok', false, 'error', 'invalid_name');
  end if;
  if char_length(coalesce(v_pix, '')) > 140 then
    return jsonb_build_object('ok', false, 'error', 'invalid_pix');
  end if;

  select name into v_old from public.members where id = v_id;
  begin
    if v_name <> v_old then
      perform public._rename_member(v_old, v_name);
    end if;
    update public.members set pix_key = v_pix where id = v_id;
  exception when unique_violation then
    return jsonb_build_object('ok', false, 'error', 'name_taken');
  end;
  return jsonb_build_object('ok', true);
end;
$$;

-- Membro: grava (ou limpa, com null) a URL da própria foto. Só aceita a URL do bucket `avatars` dele.
create or replace function public.member_set_avatar(p_url text)
returns void
language plpgsql security definer
set search_path = public
as $$
declare
  v_id uuid := public.pin_member_id();
begin
  if v_id is null then
    raise exception 'Sem permissão' using errcode = '42501';
  end if;
  if p_url is not null and p_url not like '%/storage/v1/object/public/avatars/' || v_id::text || '.jpg%' then
    raise exception 'URL inválida' using errcode = '22023';
  end if;
  update public.members set avatar_url = p_url where id = v_id;
end;
$$;

revoke all on function public.member_update_profile(text, text), public.member_set_avatar(text) from public, anon;
grant execute on function public.member_update_profile(text, text), public.member_set_avatar(text) to authenticated;

-- Fotos: bucket público (leitura por URL), 1 arquivo por membro (<id>.jpg), só o dono grava.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 524288, array['image/jpeg'])
on conflict (id) do update set public = true, file_size_limit = 524288, allowed_mime_types = array['image/jpeg'];

drop policy if exists "avatars_read" on storage.objects;
create policy "avatars_read" on storage.objects for select to anon, authenticated
  using (bucket_id = 'avatars');

drop policy if exists "avatars_insert_own" on storage.objects;
create policy "avatars_insert_own" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and name = public.pin_member_id()::text || '.jpg');

drop policy if exists "avatars_update_own" on storage.objects;
create policy "avatars_update_own" on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and name = public.pin_member_id()::text || '.jpg')
  with check (bucket_id = 'avatars' and name = public.pin_member_id()::text || '.jpg');

drop policy if exists "avatars_delete_own" on storage.objects;
create policy "avatars_delete_own" on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and name = public.pin_member_id()::text || '.jpg');
