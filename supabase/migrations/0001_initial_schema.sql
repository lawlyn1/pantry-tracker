-- Pantry Tracker Initial Schema
-- Follows Supabase Postgres & RLS security best practices

create extension if not exists pgcrypto;

-- Shared updated_at trigger function
create or replace function public.set_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- 1. User profiles & macro/expiration preferences
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  daily_calories_target integer not null default 2000 check (daily_calories_target > 0),
  daily_protein_g integer not null default 150 check (daily_protein_g >= 0),
  daily_carbs_g integer not null default 200 check (daily_carbs_g >= 0),
  daily_fat_g integer not null default 65 check (daily_fat_g >= 0),
  expiring_soon_days integer not null default 3 check (expiring_soon_days >= 1 and expiring_soon_days <= 30),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "Users can view their own profile"
  on public.profiles for select
  to authenticated
  using ((select auth.uid()) = id);

create policy "Users can insert their own profile"
  on public.profiles for insert
  to authenticated
  with check ((select auth.uid()) = id);

create policy "Users can update their own profile"
  on public.profiles for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row
  execute function public.set_updated_at();

-- Auto-create profile when a user signs up
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id)
  values (new.id)
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row
  execute function public.handle_new_user();

revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- 2. Receipts archive (physical photos, online screenshots, online PDFs)
create table if not exists public.receipts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  store_name text not null,
  purchased_at date not null default current_date,
  source_type text not null check (source_type in ('physical_photo', 'online_screenshot', 'online_pdf')),
  storage_path text,
  subtotal numeric(10, 2),
  tax numeric(10, 2),
  total_amount numeric(10, 2),
  currency text not null default 'USD',
  raw_extracted_json jsonb,
  created_at timestamptz not null default now()
);

create index if not exists receipts_user_purchased_idx
  on public.receipts (user_id, purchased_at desc);

alter table public.receipts enable row level security;

create policy "Users can view their own receipts"
  on public.receipts for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can insert their own receipts"
  on public.receipts for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update their own receipts"
  on public.receipts for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete their own receipts"
  on public.receipts for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- 3. Pantry inventory items
create table if not exists public.pantry_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  receipt_id uuid references public.receipts(id) on delete set null,
  name text not null,
  brand text,
  barcode text,
  category text not null default 'Other',
  location text not null default 'pantry' check (location in ('fridge', 'freezer', 'pantry')),
  quantity numeric(10, 2) not null default 1 check (quantity >= 0),
  unit text not null default 'count',
  status text not null default 'in_stock' check (status in ('in_stock', 'low', 'consumed', 'expired')),
  purchase_price numeric(10, 2),
  purchased_at date default current_date,
  expires_at date,
  image_url text,
  calories_per_serving numeric(8, 2),
  protein_g numeric(8, 2),
  carbs_g numeric(8, 2),
  fat_g numeric(8, 2),
  servings_per_container numeric(8, 2) default 1,
  serving_size_label text,
  source text not null default 'manual' check (source in ('receipt', 'barcode', 'photo', 'manual')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists pantry_items_user_status_expires_idx
  on public.pantry_items (user_id, status, expires_at);

create index if not exists pantry_items_receipt_idx
  on public.pantry_items (receipt_id);

alter table public.pantry_items enable row level security;

create policy "Users can view their own pantry items"
  on public.pantry_items for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can insert their own pantry items"
  on public.pantry_items for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update their own pantry items"
  on public.pantry_items for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete their own pantry items"
  on public.pantry_items for delete
  to authenticated
  using ((select auth.uid()) = user_id);

create trigger pantry_items_set_updated_at
  before update on public.pantry_items
  for each row
  execute function public.set_updated_at();

-- 4. Per-item price history across stores
create table if not exists public.item_price_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  receipt_id uuid references public.receipts(id) on delete cascade,
  normalized_name text not null,
  barcode text,
  store_name text not null,
  unit_price numeric(10, 2) not null,
  quantity numeric(10, 2) not null default 1,
  unit text not null default 'count',
  purchased_at date not null default current_date,
  created_at timestamptz not null default now()
);

create index if not exists item_price_history_user_name_date_idx
  on public.item_price_history (user_id, normalized_name, purchased_at desc);

create index if not exists item_price_history_receipt_idx
  on public.item_price_history (receipt_id);

alter table public.item_price_history enable row level security;

create policy "Users can view their own price history"
  on public.item_price_history for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can insert their own price history"
  on public.item_price_history for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update their own price history"
  on public.item_price_history for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete their own price history"
  on public.item_price_history for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- 5. Meal plans & daily macro log
create table if not exists public.meal_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  plan_date date not null default current_date,
  meal_type text not null check (meal_type in ('breakfast', 'lunch', 'dinner', 'snack')),
  title text not null,
  description text,
  ingredients_json jsonb not null default '[]'::jsonb,
  calories numeric(8, 2) not null default 0,
  protein_g numeric(8, 2) not null default 0,
  carbs_g numeric(8, 2) not null default 0,
  fat_g numeric(8, 2) not null default 0,
  is_logged boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists meal_plans_user_date_idx
  on public.meal_plans (user_id, plan_date desc);

alter table public.meal_plans enable row level security;

create policy "Users can view their own meal plans"
  on public.meal_plans for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can insert their own meal plans"
  on public.meal_plans for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update their own meal plans"
  on public.meal_plans for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete their own meal plans"
  on public.meal_plans for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- 6. Private Storage Bucket for Receipt Images & PDFs
insert into storage.buckets (id, name, public)
values ('receipts', 'receipts', false)
on conflict (id) do nothing;

create policy "Users can read own receipt files"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'receipts'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "Users can upload own receipt files"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'receipts'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "Users can update own receipt files"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'receipts'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'receipts'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "Users can delete own receipt files"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'receipts'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
