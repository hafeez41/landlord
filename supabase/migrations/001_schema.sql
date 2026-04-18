-- PropManager Schema
-- Run this in Supabase SQL Editor (Dashboard → SQL Editor → New query)

create extension if not exists "pgcrypto";

-- Cities
create table if not exists cities (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  created_at timestamptz default now()
);

-- Properties
create table if not exists properties (
  id uuid primary key default gen_random_uuid(),
  city_id uuid not null references cities(id) on delete cascade,
  name text not null,
  address text not null,
  created_at timestamptz default now()
);

-- Flat Types (template/category per property)
create table if not exists flat_types (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references properties(id) on delete cascade,
  name text not null,
  size_sqm numeric(8,2),
  amenities text[] default '{}',
  created_at timestamptz default now()
);

-- Individual Flats
create table if not exists flats (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references properties(id) on delete cascade,
  flat_type_id uuid references flat_types(id) on delete set null,
  unit_number text not null,
  floor_number int default 1,
  size_sqm numeric(8,2),
  status text not null default 'vacant' check (status in ('occupied','vacant','under_maintenance')),
  notes text,
  created_at timestamptz default now(),
  unique(property_id, unit_number)
);

-- Tenants
create table if not exists tenants (
  id uuid primary key default gen_random_uuid(),
  flat_id uuid references flats(id) on delete set null,
  full_name text not null,
  phone text,
  email text,
  id_type text,
  id_number text,
  move_in_date date,
  move_out_date date,
  notes text,
  is_active boolean default true,
  created_at timestamptz default now()
);

-- Leases
create table if not exists leases (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete cascade,
  flat_id uuid not null references flats(id) on delete cascade,
  rent_amount numeric(12,2) not null,
  deposit_amount numeric(12,2) default 0,
  payment_frequency text not null check (payment_frequency in ('monthly','bi-annually','annually','every_3_years')),
  lease_start date not null,
  lease_end date,
  is_active boolean default true,
  created_at timestamptz default now()
);

-- Payments
create table if not exists payments (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants(id) on delete cascade,
  flat_id uuid not null references flats(id) on delete cascade,
  lease_id uuid references leases(id) on delete set null,
  amount numeric(12,2) not null,
  payment_date date not null,
  payment_type text not null default 'rent' check (payment_type in ('rent','deposit','late_fee','other')),
  notes text,
  created_at timestamptz default now()
);

-- Expenses
create table if not exists expenses (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references properties(id) on delete cascade,
  flat_id uuid references flats(id) on delete set null,
  category text not null,
  description text,
  amount numeric(12,2) not null,
  vendor text,
  expense_date date not null,
  created_at timestamptz default now()
);

-- Indexes
create index if not exists idx_properties_city on properties(city_id);
create index if not exists idx_flats_property on flats(property_id);
create index if not exists idx_flats_status on flats(status);
create index if not exists idx_tenants_flat on tenants(flat_id);
create index if not exists idx_tenants_active on tenants(is_active);
create index if not exists idx_leases_tenant on leases(tenant_id);
create index if not exists idx_leases_flat on leases(flat_id);
create index if not exists idx_leases_active on leases(is_active);
create index if not exists idx_payments_tenant on payments(tenant_id);
create index if not exists idx_payments_date on payments(payment_date);
create index if not exists idx_expenses_property on expenses(property_id);
create index if not exists idx_expenses_date on expenses(expense_date);

-- Disable RLS (single-user private app — re-enable with policies for production)
alter table cities disable row level security;
alter table properties disable row level security;
alter table flat_types disable row level security;
alter table flats disable row level security;
alter table tenants disable row level security;
alter table leases disable row level security;
alter table payments disable row level security;
alter table expenses disable row level security;
