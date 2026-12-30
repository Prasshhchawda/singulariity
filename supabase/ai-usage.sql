create table if not exists public.ai_usage (
  user_id uuid primary key references auth.users(id) on delete cascade,
  total_tokens bigint not null default 0 check (total_tokens >= 0),
  updated_at timestamptz not null default now()
);

alter table public.ai_usage enable row level security;
revoke all on public.ai_usage from anon, authenticated;
grant select, insert, update on public.ai_usage to service_role;

create or replace function public.record_ai_usage(p_user_id uuid, p_tokens bigint)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  updated_total bigint;
begin
  if p_user_id is null or p_tokens is null or p_tokens < 1 then
    raise exception 'A user and a positive token count are required.';
  end if;

  insert into public.ai_usage (user_id, total_tokens, updated_at)
  values (p_user_id, p_tokens, now())
  on conflict (user_id) do update
    set total_tokens = public.ai_usage.total_tokens + excluded.total_tokens,
        updated_at = now()
  returning total_tokens into updated_total;

  return updated_total;
end;
$$;

revoke all on function public.record_ai_usage(uuid, bigint) from public, anon, authenticated;
grant execute on function public.record_ai_usage(uuid, bigint) to service_role;
