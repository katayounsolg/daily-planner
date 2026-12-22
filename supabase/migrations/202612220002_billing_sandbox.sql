-- Sandbox-only subscriptions. Run in Supabase SQL Editor once.
begin;

create table if not exists public.billing_payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  amount_rial integer not null check (amount_rial > 0),
  mode text not null default 'sandbox' check (mode = 'sandbox'),
  status text not null default 'initiated' check (status in ('initiated','pending','paid','cancelled','failed')),
  authority text unique,
  ref_id text,
  created_at timestamptz not null default now(),
  paid_at timestamptz,
  expires_at timestamptz
);
create index if not exists billing_payments_user_created_idx on public.billing_payments (user_id, created_at desc);

create table if not exists public.billing_subscriptions (
  user_id uuid primary key references auth.users(id) on delete cascade,
  expires_at timestamptz not null,
  updated_at timestamptz not null default now()
);

alter table public.billing_payments enable row level security;
alter table public.billing_subscriptions enable row level security;
revoke all on public.billing_payments, public.billing_subscriptions from public, anon, authenticated;
grant select on public.billing_payments, public.billing_subscriptions to authenticated;
grant select, insert, update, delete on public.billing_payments, public.billing_subscriptions to service_role;
drop policy if exists "Read own sandbox payments" on public.billing_payments;
create policy "Read own sandbox payments" on public.billing_payments for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "Read own sandbox subscription" on public.billing_subscriptions;
create policy "Read own sandbox subscription" on public.billing_subscriptions for select to authenticated using ((select auth.uid()) = user_id);

-- Only the trusted backend calls this AFTER verifying the stored authority
-- and amount with the sandbox API. A replay cannot grant another 30 days.
create or replace function public.settle_sandbox_payment(p_id uuid, p_authority text, p_ref_id text)
returns timestamptz
language plpgsql
security invoker
set search_path = ''
as $$
declare
  payment public.billing_payments%rowtype;
  new_expiry timestamptz;
begin
  select * into payment from public.billing_payments
    where id = p_id and authority = p_authority and mode = 'sandbox'
    for update;
  if not found then raise exception 'Payment not found'; end if;
  if payment.status = 'paid' then return payment.expires_at; end if;
  if payment.status not in ('pending','cancelled') then raise exception 'Payment not ready'; end if;
  insert into public.billing_subscriptions as subscription (user_id, expires_at, updated_at)
    values (payment.user_id, pg_catalog.now() + interval '30 days', pg_catalog.now())
    on conflict (user_id) do update set
      expires_at = greatest(subscription.expires_at, pg_catalog.now()) + interval '30 days',
      updated_at = pg_catalog.now()
    returning expires_at into new_expiry;
  update public.billing_payments set status = 'paid', ref_id = p_ref_id,
    paid_at = pg_catalog.now(), expires_at = new_expiry where id = p_id;
  return new_expiry;
end;
$$;
revoke all on function public.settle_sandbox_payment(uuid,text,text) from public, anon, authenticated;
grant execute on function public.settle_sandbox_payment(uuid,text,text) to service_role;

commit;
