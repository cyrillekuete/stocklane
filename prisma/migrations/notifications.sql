-- Notifications table for stock movements, low stock, customer activity, orders, etc.
create table if not exists public.inventory_notifications (
  id uuid primary key default gen_random_uuid(),
  type text not null, -- 'low-stock' | 'stock-movement' | 'order' | 'customer' | 'inbound' | 'outbound'
  title text not null,
  description text,
  href text,
  icon text default 'package',
  read boolean not null default false,
  metadata jsonb default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists inventory_notifications_created_at_idx on public.inventory_notifications (created_at desc);
create index if not exists inventory_notifications_read_idx on public.inventory_notifications (read);
create index if not exists inventory_notifications_type_idx on public.inventory_notifications (type);

-- Enable RLS
alter table public.inventory_notifications enable row level security;

-- Policies (adjust to your auth setup; allows authenticated users to manage their notifications)
do $$
begin
  if not exists (
    select 1 from pg_policies where tablename = 'inventory_notifications' and policyname = 'notifications_select'
  ) then
    create policy notifications_select on public.inventory_notifications
      for select to authenticated using (true);
  end if;

  if not exists (
    select 1 from pg_policies where tablename = 'inventory_notifications' and policyname = 'notifications_insert'
  ) then
    create policy notifications_insert on public.inventory_notifications
      for insert to authenticated with check (true);
  end if;

  if not exists (
    select 1 from pg_policies where tablename = 'inventory_notifications' and policyname = 'notifications_update'
  ) then
    create policy notifications_update on public.inventory_notifications
      for update to authenticated using (true) with check (true);
  end if;
end $$;

-- Optional: auto-update updated_at
create or replace function public.set_notifications_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists trg_notifications_updated_at on public.inventory_notifications;
create trigger trg_notifications_updated_at
  before update on public.inventory_notifications
  for each row execute function public.set_notifications_updated_at();
