-- Classmates Hub private membership and administrator policies
-- Run this script in Supabase SQL Editor after enabling Email authentication.
create table if not exists public.member_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '',
  role text not null default 'member' check (role in ('member','admin')),
  created_at timestamptz not null default now()
);
alter table public.member_profiles enable row level security;
create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;
create or replace function private.is_classmates_admin()
returns boolean language sql stable security definer set search_path=public
as $ select exists(select 1 from public.member_profiles where id=auth.uid() and role='admin'); $;
revoke all on function private.is_classmates_admin() from public, anon;
grant execute on function private.is_classmates_admin() to authenticated;
create or replace function public.create_classmates_profile()
returns trigger language plpgsql security definer set search_path=public
as $ begin insert into public.member_profiles(id,display_name) values(new.id,coalesce(new.raw_user_meta_data->>'display_name','')); return new; end; $;
revoke all on function public.create_classmates_profile() from public, anon, authenticated;
drop trigger if exists on_classmates_user_created on auth.users;
create trigger on_classmates_user_created after insert on auth.users for each row execute function public.create_classmates_profile();
do $$ declare t text; p record; begin
  foreach t in array array['friends','notices','help_requests','help_replies','member_profiles'] loop
    if to_regclass('public.'||t) is not null then
      for p in select policyname from pg_policies where schemaname='public' and tablename=t loop
        execute format('drop policy if exists %I on public.%I',p.policyname,t);
      end loop;
    end if;
  end loop;
end $$;
alter table public.friends enable row level security;
alter table public.notices enable row level security;
alter table public.help_requests enable row level security;
alter table public.help_replies enable row level security;
create policy "members read friends" on public.friends for select to authenticated using(true);
create policy "admins manage friends" on public.friends for all to authenticated using(private.is_classmates_admin()) with check(private.is_classmates_admin());
create policy "members read notices" on public.notices for select to authenticated using(true);
create policy "admins manage notices" on public.notices for all to authenticated using(private.is_classmates_admin()) with check(private.is_classmates_admin());
create policy "members read help" on public.help_requests for select to authenticated using(true);
create policy "members submit help" on public.help_requests for insert to authenticated with check(true);
create policy "admins update help" on public.help_requests for update to authenticated using(private.is_classmates_admin()) with check(private.is_classmates_admin());
create policy "admins delete help" on public.help_requests for delete to authenticated using(private.is_classmates_admin());
create policy "members read replies" on public.help_replies for select to authenticated using(true);
create policy "members add replies" on public.help_replies for insert to authenticated with check(true);
create policy "admins manage replies" on public.help_replies for all to authenticated using(private.is_classmates_admin()) with check(private.is_classmates_admin());
create policy "members read profiles" on public.member_profiles for select to authenticated using(id=auth.uid() or private.is_classmates_admin());
create policy "admins update profiles" on public.member_profiles for update to authenticated using(private.is_classmates_admin()) with check(private.is_classmates_admin());
-- After creating and verifying your account, uncomment and replace the email:
-- update public.member_profiles p set role='admin' from auth.users u where p.id=u.id and lower(u.email)=lower('YOUR_ADMIN_EMAIL');
-- Never put a service_role key in this repository.
