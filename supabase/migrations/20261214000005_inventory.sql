-- Ratnai Ornaments — 0005: inventory ledger
-- product_variants.stock_qty is maintained exclusively by this ledger's trigger.

create table public.inventory_movements (
  id bigint generated always as identity primary key,
  variant_id uuid not null references public.product_variants (id) on delete cascade,
  quantity_change int not null check (quantity_change <> 0),
  reason public.inventory_reason not null,
  reference text check (char_length(reference) <= 120),
  note text check (char_length(note) <= 500),
  created_by uuid references auth.users (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);

create index inventory_movements_variant_idx
  on public.inventory_movements (variant_id, created_at desc);

create or replace function public.apply_inventory_movement()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  new_qty int;
begin
  update public.product_variants
     set stock_qty = stock_qty + new.quantity_change
   where id = new.variant_id
  returning stock_qty into new_qty;

  if new_qty is null then
    raise exception 'Variant % not found', new.variant_id;
  end if;
  -- stock_qty >= 0 check constraint rejects negative stock.
  return new;
end;
$$;

create trigger inventory_movements_apply
  after insert on public.inventory_movements
  for each row execute function public.apply_inventory_movement();

-- Block direct edits of stock_qty: it may only change via the ledger trigger above.
create or replace function public.guard_variant_stock_qty()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.stock_qty := 0;
  elsif new.stock_qty is distinct from old.stock_qty and pg_trigger_depth() < 2 then
    raise exception 'stock_qty can only be changed by recording an inventory movement';
  end if;
  return new;
end;
$$;

create trigger product_variants_guard_stock
  before insert or update of stock_qty on public.product_variants
  for each row execute function public.guard_variant_stock_qty();

alter table public.inventory_movements enable row level security;
