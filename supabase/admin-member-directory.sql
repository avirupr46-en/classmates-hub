-- Admin-only account directory.
-- This function reads auth.users only after verifying the caller's admin role.
create or replace function public.admin_list_members()
returns table (
  id uuid,
  email text,
  display_name text,
  role text,
  created_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.is_classmates_admin() then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;

  return query
  select u.id,
         u.email::text,
         coalesce(p.display_name, ''),
         p.role::text,
         p.created_at
  from auth.users as u
  join public.member_profiles as p on p.id = u.id
  order by p.created_at desc;
end;
$$;

revoke all on function public.admin_list_members() from public, anon;
grant execute on function public.admin_list_members() to authenticated;
