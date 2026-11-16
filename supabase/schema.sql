-- Overlap Mobile: initial Supabase schema
-- Run this file in Supabase SQL Editor for the project.

create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  role text not null default 'operator' check (role in ('admin','qc','operator')),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    'operator'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

create or replace function public.current_app_role()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select role from public.profiles
  where id = (select auth.uid()) and active = true
  limit 1;
$$;

create table if not exists public.seam_records (
  id uuid primary key default gen_random_uuid(),
  product_name text not null,
  unit text not null check (unit in ('mil','mm')),
  mold_code text not null,
  seam_length numeric(12,4) not null,
  seam_thickness numeric(12,4) not null,
  cover_hook numeric(12,4) not null,
  body_hook numeric(12,4) not null,
  head_thickness numeric(12,4) not null,
  body_thickness numeric(12,4) not null,
  hook_diff numeric(12,4) not null,
  free_space numeric(12,4) not null,
  overlap_percent numeric(12,4),
  overlap_display text not null,
  status text not null,
  review_status text not null default 'pending'
    check (review_status in ('pending','approved','rejected')),
  review_note text,
  created_by uuid not null references auth.users(id),
  reviewed_by uuid references auth.users(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists seam_records_created_at_idx
  on public.seam_records (created_at desc);
create index if not exists seam_records_product_idx
  on public.seam_records (product_name);
create index if not exists seam_records_mold_idx
  on public.seam_records (mold_code);
create index if not exists seam_records_creator_idx
  on public.seam_records (created_by);
create index if not exists seam_records_review_idx
  on public.seam_records (review_status);

create table if not exists public.audit_logs (
  id bigint generated always as identity primary key,
  record_id uuid,
  action text not null,
  changed_by uuid,
  old_data jsonb,
  new_data jsonb,
  changed_at timestamptz not null default now()
);

create or replace function public.log_seam_record_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (tg_op = 'INSERT') then
    insert into public.audit_logs(record_id, action, changed_by, new_data)
    values (new.id, 'INSERT', auth.uid(), to_jsonb(new));
    return new;
  elsif (tg_op = 'UPDATE') then
    new.updated_at = now();
    insert into public.audit_logs(record_id, action, changed_by, old_data, new_data)
    values (new.id, 'UPDATE', auth.uid(), to_jsonb(old), to_jsonb(new));
    return new;
  elsif (tg_op = 'DELETE') then
    insert into public.audit_logs(record_id, action, changed_by, old_data)
    values (old.id, 'DELETE', auth.uid(), to_jsonb(old));
    return old;
  end if;
  return null;
end;
$$;

drop trigger if exists seam_record_audit on public.seam_records;
create trigger seam_record_audit
  before insert or update or delete on public.seam_records
  for each row execute procedure public.log_seam_record_change();

alter table public.profiles enable row level security;
alter table public.seam_records enable row level security;
alter table public.audit_logs enable row level security;

drop policy if exists "profiles read own or managers" on public.profiles;
create policy "profiles read own or managers"
on public.profiles for select to authenticated
using (id = (select auth.uid()) or public.current_app_role() in ('admin','qc'));

drop policy if exists "admins manage profiles" on public.profiles;
create policy "admins manage profiles"
on public.profiles for all to authenticated
using (public.current_app_role() = 'admin')
with check (public.current_app_role() = 'admin');

drop policy if exists "operators read own records; qc reads all" on public.seam_records;
create policy "operators read own records; qc reads all"
on public.seam_records for select to authenticated
using (
  created_by = (select auth.uid())
  or public.current_app_role() in ('admin','qc')
);

drop policy if exists "authenticated users create own records" on public.seam_records;
create policy "authenticated users create own records"
on public.seam_records for insert to authenticated
with check (
  created_by = (select auth.uid())
  and public.current_app_role() in ('admin','qc','operator')
);

drop policy if exists "managers update records" on public.seam_records;
create policy "managers update records"
on public.seam_records for update to authenticated
using (public.current_app_role() in ('admin','qc'))
with check (public.current_app_role() in ('admin','qc'));

drop policy if exists "admins delete records" on public.seam_records;
create policy "admins delete records"
on public.seam_records for delete to authenticated
using (public.current_app_role() = 'admin');

drop policy if exists "managers read audit logs" on public.audit_logs;
create policy "managers read audit logs"
on public.audit_logs for select to authenticated
using (public.current_app_role() in ('admin','qc'));

-- Bootstrap: after creating your first account, promote it to admin manually:
-- update public.profiles set role = 'admin' where id = '<AUTH_USER_UUID>';
-- Never place the Supabase service_role key in browser code.
