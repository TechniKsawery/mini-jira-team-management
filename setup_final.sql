-- 🚀 MINI JIRA SAAS - FULL DATABASE SETUP (ETAP 4)
-- Skrypt można uruchamiać wielokrotnie (Supabase -> SQL Editor), także na istniejącej bazie:
-- nie usuwa danych, uzupełnia brakujące kolumny i ustawia od nowa polityki dostępu (RLS).

-- 1. PROFILES
create table if not exists profiles (
  id uuid references auth.users on delete cascade primary key,
  email text unique not null,
  full_name text,
  role text default 'user' check (role in ('root', 'admin', 'moderator', 'user')),
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table profiles add column if not exists full_name text;

-- 2. TEAMS
create table if not exists teams (
  id uuid default gen_random_uuid() primary key,
  name text not null,
  owner_id uuid references auth.users on delete cascade not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 3. TEAM MEMBERS
-- Rola nie przechowywana tutaj - brana z profilu użytkownika
create table if not exists team_members (
  id uuid default gen_random_uuid() primary key,
  team_id uuid references teams on delete cascade not null,
  user_id uuid references auth.users on delete cascade not null,
  status text default 'accepted' check (status in ('pending', 'accepted')),
  unique(team_id, user_id)
);

-- Na wypadek gdy tabela już istnieje
alter table team_members add column if not exists status text default 'accepted';

-- 4. PROJECTS
create table if not exists projects (
  id uuid default gen_random_uuid() primary key,
  name text not null,
  description text,
  owner_id uuid references auth.users on delete cascade not null,
  team_id uuid references teams on delete set null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- ZAPEWNIENIE ŻE KOLUMNY ISTNIEJĄ (NA WYPADEK GDYBY TABELE JUŻ BYŁY)
alter table projects add column if not exists team_id uuid references teams(id);
alter table projects add column if not exists owner_id uuid references auth.users(id);

-- 5. TASKS
create table if not exists tasks (
  id uuid default gen_random_uuid() primary key,
  project_id uuid references projects on delete cascade not null,
  title text not null,
  description text,
  status text default 'todo' check (status in ('todo', 'in_progress', 'done')),
  priority text default 'medium' check (priority in ('low', 'medium', 'high')),
  assigned_to uuid references auth.users on delete set null,
  assigned_to_name text,
  deadline date,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table tasks add column if not exists assigned_to_name text;
alter table tasks add column if not exists priority text default 'medium';
alter table tasks add column if not exists deadline date;
alter table tasks add column if not exists assigned_to uuid references auth.users(id);
alter table tasks add column if not exists is_approved boolean default false;
alter table tasks add column if not exists pending_assignee uuid references auth.users(id);
alter table tasks add column if not exists pending_assignee_name text;
-- Bez "on delete set null" nie dałoby się usunąć konta, które czeka na przypisanie
alter table tasks drop constraint if exists tasks_pending_assignee_fkey;
alter table tasks add constraint tasks_pending_assignee_fkey
  foreign key (pending_assignee) references auth.users(id) on delete set null;

-- 6. COMMENTS (OPTIONAL FEATURE)
create table if not exists comments (
  id uuid default gen_random_uuid() primary key,
  task_id uuid references tasks on delete cascade not null,
  user_id uuid references auth.users on delete cascade not null,
  content text not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 6.5 MESSAGES (CHAT HISTORY)
create table if not exists messages (
  id uuid default gen_random_uuid() primary key,
  sender_id uuid references auth.users on delete cascade not null,
  receiver_id uuid references auth.users on delete cascade,
  team_id uuid references teams on delete cascade,
  sender_email text,
  content text not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table messages add column if not exists sender_email text;

-- WAŻNE: wiadomość bez zespołu i bez odbiorcy to czat ogólny. Dawne "on delete set null" sprawiało,
-- że po usunięciu zespołu lub konta prywatne wiadomości stawały się publiczne. Teraz są usuwane.
alter table messages drop constraint if exists messages_receiver_id_fkey;
alter table messages add constraint messages_receiver_id_fkey
  foreign key (receiver_id) references auth.users(id) on delete cascade;
alter table messages drop constraint if exists messages_team_id_fkey;
alter table messages add constraint messages_team_id_fkey
  foreign key (team_id) references teams(id) on delete cascade;

-- Starsze bazy mają te klucze bez reguły usuwania, przez co nie da się usunąć konta ani zespołu
alter table messages drop constraint if exists messages_sender_id_fkey;
alter table messages add constraint messages_sender_id_fkey
  foreign key (sender_id) references auth.users(id) on delete cascade;
alter table teams drop constraint if exists teams_owner_id_fkey;
alter table teams add constraint teams_owner_id_fkey
  foreign key (owner_id) references auth.users(id) on delete cascade;
alter table projects drop constraint if exists projects_team_id_fkey;
alter table projects add constraint projects_team_id_fkey
  foreign key (team_id) references teams(id) on delete set null;
do $$
begin
  if to_regclass('public.notifications') is not null then
    alter table notifications drop constraint if exists notifications_user_id_fkey;
    alter table notifications add constraint notifications_user_id_fkey
      foreign key (user_id) references auth.users(id) on delete cascade;
  end if;
end;
$$;

-- 7. ACTIVITIES
create table if not exists activities (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users on delete cascade not null,
  action text not null,
  resource_id uuid,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 8. DOSTĘP DO DANYCH (RLS)
-- Klucz "anon" jest jawny (trafia do przeglądarki), więc każdy może z nim pytać bazę bezpośrednio.
-- Dlatego klient może tylko czytać to, co wolno mu zobaczyć, i zmienić własne full_name.
-- Wszystkie zapisy idą przez backend (klucz service_role), który sam sprawdza uprawnienia.
alter table profiles enable row level security;
alter table teams enable row level security;
alter table team_members enable row level security;
alter table projects enable row level security;
alter table tasks enable row level security;
alter table comments enable row level security;
alter table messages enable row level security;
alter table activities enable row level security;

-- Usuwamy wszystkie dotychczasowe polityki tych tabel, żeby nie została żadna stara i zbyt luźna
do $$
declare p record;
begin
  for p in
    select policyname, tablename from pg_policies
    where schemaname = 'public'
      and tablename in ('profiles', 'teams', 'team_members', 'projects', 'tasks', 'comments', 'messages', 'activities')
  loop
    execute format('drop policy %I on public.%I', p.policyname, p.tablename);
  end loop;
end;
$$;

revoke insert, update, delete, truncate
  on profiles, teams, team_members, projects, tasks, comments, messages, activities
  from anon, authenticated;
grant update (full_name) on profiles to authenticated;

-- Funkcje pomocnicze: "security definer" omija RLS, dzięki czemu polityki się nie zapętlają.
-- Każda mówi wyłącznie o użytkowniku, który wykonuje zapytanie.
create or replace function public.my_role()
returns text language sql stable security definer set search_path = public as $$
  select role from profiles where id = auth.uid()
$$;

create or replace function public.can_view_team(p_team uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(my_role() in ('root', 'admin'), false)
    or exists (select 1 from teams where id = p_team and owner_id = auth.uid())
    or exists (select 1 from team_members where team_id = p_team and user_id = auth.uid() and status = 'accepted')
$$;

create or replace function public.can_view_project(p_project uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(my_role() in ('root', 'admin'), false)
    or exists (
      select 1 from projects p
      where p.id = p_project
        and (p.owner_id = auth.uid() or (p.team_id is not null and exists (
          select 1 from team_members m
          where m.team_id = p.team_id and m.user_id = auth.uid() and m.status = 'accepted')))
    )
$$;

create policy "Profiles view" on profiles for select using (auth.uid() is not null);
create policy "Profiles update own" on profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);
create policy "Teams view" on teams for select using (can_view_team(id));
create policy "Team members view" on team_members for select using (auth.uid() = user_id or can_view_team(team_id));
create policy "Projects view" on projects for select using (can_view_project(id));
create policy "Tasks view" on tasks for select using (can_view_project(project_id));
create policy "Comments view" on comments for select using (
  exists (select 1 from tasks t where t.id = task_id and can_view_project(t.project_id))
);
-- Czat ogólny widzą zalogowani, prywatny nadawca i odbiorca, zespołowy członkowie zespołu
create policy "Messages view" on messages for select using (
  auth.uid() is not null and (
    (team_id is null and receiver_id is null)
    or auth.uid() in (sender_id, receiver_id)
    or (team_id is not null and can_view_team(team_id))
  )
);
-- Historię czytają tylko root, admin i moderator (z wymagań)
create policy "Activities view" on activities for select using (my_role() in ('root', 'admin', 'moderator'));

-- Druga blokada roli: nawet gdyby ktoś przywrócił prawo zapisu, klient nie zmieni swojej roli
create or replace function public.prevent_client_role_change()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.role is distinct from old.role and coalesce(auth.role(), '') in ('anon', 'authenticated') then
    raise exception 'Zmiana roli jest niedozwolona z poziomu klienta.' using errcode = '42501';
  end if;
  return new;
end;
$$;
drop trigger if exists profiles_prevent_role_change on public.profiles;
create trigger profiles_prevent_role_change before update on public.profiles
  for each row execute function public.prevent_client_role_change();

-- Bucket na załączniki zadań (zapisuje do niego tylko backend)
insert into storage.buckets (id, name, public)
values ('attachments', 'attachments', true)
on conflict (id) do nothing;

-- 9. HELPER FUNCTIONS
-- Function to automatically create a profile on signup
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, email, role)
  values (new.id, new.email, 'user');
  return new;
end;
$$ language plpgsql security definer set search_path = public;

-- Trigger for new user
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();
