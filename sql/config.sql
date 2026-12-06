-- TontinePro : coffre des clés serveur (Supabase > SQL Editor, une seule fois)
create table if not exists public.app_config (
  name text primary key,
  value text not null,
  updated_at timestamptz not null default now()
);
alter table public.app_config enable row level security;
revoke all on table public.app_config from anon, authenticated;

create or replace function public.set_config_secret(p_code text, p_name text, p_value text)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  if p_code is distinct from 'TP9K4Q7M2X8D' then raise exception 'code_invalide'; end if;
  insert into public.app_config(name, value) values (p_name, p_value)
  on conflict (name) do update set value = excluded.value, updated_at = now();
  return true;
end $$;

create or replace function public.get_config_secret(p_code text, p_name text)
returns text language plpgsql security definer set search_path = public as $$
declare v text;
begin
  if p_code is distinct from 'TP9K4Q7M2X8D' then return null; end if;
  select value into v from public.app_config where name = p_name;
  return v;
end $$;

revoke all on function public.set_config_secret(text,text,text) from public;
revoke all on function public.get_config_secret(text,text) from public;
grant execute on function public.set_config_secret(text,text,text) to anon, authenticated;
grant execute on function public.get_config_secret(text,text) to anon, authenticated;
