-- Migration for family groups and members
-- Table: family_groups
create table public.family_groups (
  id uuid default gen_random_uuid() primary key,
  name text not null,
  owner_id uuid references auth.users(id) on delete cascade,
  created_at timestamp with time zone default now()
);

-- Table: family_members
create table public.family_members (
  id uuid default gen_random_uuid() primary key,
  group_id uuid references public.family_groups(id) on delete cascade,
  user_id uuid references auth.users(id) on delete cascade,
  role text not null default 'member',
  invited_at timestamp with time zone default now()
);

-- RLS policies
alter table public.family_groups enable row level security;
create policy "Owners can manage their groups" on public.family_groups for all using (auth.uid() = owner_id);
create policy "Members can read groups" on public.family_groups for select using (
  exists (select 1 from public.family_members where group_id = family_groups.id and user_id = auth.uid())
);

alter table public.family_members enable row level security;
create policy "Group members can read/write their membership" on public.family_members for all using (
  exists (select 1 from public.family_groups where id = family_members.group_id and owner_id = auth.uid())
  or user_id = auth.uid()
);
