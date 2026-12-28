-- Run this entire file in Supabase SQL Editor.
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default 'New member',
  phone text,
  created_at timestamptz not null default now()
);
create table if not exists public.rooms (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  is_group boolean not null default true,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create table if not exists public.room_members (
  room_id uuid references public.rooms(id) on delete cascade,
  user_id uuid references auth.users(id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key(room_id,user_id)
);
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms(id) on delete cascade,
  sender_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 5000),
  created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
alter table public.rooms enable row level security;
alter table public.room_members enable row level security;
alter table public.messages enable row level security;

create policy "profile visible to authenticated users" on public.profiles for select to authenticated using (true);
create policy "user creates own profile" on public.profiles for insert to authenticated with check (auth.uid()=id);
create policy "user updates own profile" on public.profiles for update to authenticated using (auth.uid()=id) with check (auth.uid()=id);
create policy "members can see their rooms" on public.rooms for select to authenticated using (exists(select 1 from public.room_members m where m.room_id=id and m.user_id=auth.uid()));
create policy "members can see membership" on public.room_members for select to authenticated using (exists(select 1 from public.room_members m where m.room_id=room_id and m.user_id=auth.uid()));
create policy "members can read messages" on public.messages for select to authenticated using (exists(select 1 from public.room_members m where m.room_id=messages.room_id and m.user_id=auth.uid()));
create policy "members can send messages" on public.messages for insert to authenticated with check (sender_id=auth.uid() and exists(select 1 from public.room_members m where m.room_id=messages.room_id and m.user_id=auth.uid()));

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path=public as $$
begin
  insert into public.profiles(id,full_name,phone)
  values(new.id,coalesce(new.raw_user_meta_data->>'full_name','New member'),new.phone)
  on conflict(id) do update set full_name=excluded.full_name,phone=excluded.phone;
  return new;
end; $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute procedure public.handle_new_user();

create or replace function public.create_chat_room(room_name text)
returns uuid language plpgsql security definer set search_path=public as $$
declare new_id uuid;
begin
  if auth.uid() is null then raise exception 'Sign in required'; end if;
  insert into public.rooms(name,is_group,created_by) values(room_name,true,auth.uid()) returning id into new_id;
  insert into public.room_members(room_id,user_id) values(new_id,auth.uid());
  return new_id;
end; $$;
grant execute on function public.create_chat_room(text) to authenticated;

-- Enable Realtime for messages in Supabase Dashboard > Database > Replication.
