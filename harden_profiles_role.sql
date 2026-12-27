-- Blokada zmiany własnej roli przez klienta Supabase (eskalacja uprawnień)
-- Polityka "Users can update own profile" pozwalała każdemu zrobić:
--   supabase.from('profiles').update({ role: 'admin' }).eq('id', <moje id>)
-- Rolę może teraz zmienić wyłącznie backend (service_role) albo administrator bazy (SQL editor).

create or replace function public.prevent_client_role_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.role is distinct from old.role
     and coalesce(auth.role(), '') in ('anon', 'authenticated') then
    raise exception 'Zmiana roli jest niedozwolona z poziomu klienta.' using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_prevent_role_change on public.profiles;
create trigger profiles_prevent_role_change
  before update on public.profiles
  for each row execute function public.prevent_client_role_change();

-- Użytkownik aktualizuje tylko własny wiersz (admin/root zmienia role przez API, nie przez klienta)
drop policy if exists "Users can update own profile" on profiles;
create policy "Users can update own profile" on profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);
