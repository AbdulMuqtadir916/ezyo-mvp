-- Issue #3: every table in docs/04-data-model.md.
--
-- Row-level security is switched on for each table here, so everything starts
-- locked. The policies that open it up are in the access rules migration (#4).
-- Money is integer paise. Ids are UUIDs.

create extension if not exists pg_trgm with schema extensions;

-- Helpers and trigger functions live here. The API only exposes "public".
create schema if not exists private;
grant usage on schema private to authenticated, service_role;

-- Types -----------------------------------------------------------------------

create type public.node_type as enum ('category', 'product');
create type public.child_kind as enum ('empty', 'categories', 'products');
create type public.variant_mode as enum ('none', 'size', 'weight');
create type public.weight_unit as enum ('kg', 'litre');
create type public.payment_method as enum ('cash', 'upi');

create type public.order_status as enum (
  'new', 'awaiting_customer', 'accepted', 'preparing',
  'out_for_delivery', 'delivered', 'rejected', 'cancelled'
);
create type public.order_canceller as enum ('customer', 'staff', 'system');

create type public.staff_role_preset as enum (
  'order_handler', 'catalogue_manager', 'manager'
);
create type public.shop_permission as enum (
  'orders.view', 'orders.accept', 'orders.update', 'catalogue.edit', 'stock.edit'
);

-- payment_sent: the owner tapped "Paid, notify Ezyo" and we have not confirmed.
create type public.subscription_status as enum ('active', 'payment_sent', 'lapsed');

-- People ---------------------------------------------------------------------

create table public.profiles (
  id uuid primary key default gen_random_uuid(),
  firebase_uid text unique,
  phone text not null unique check (phone ~ '^\+[1-9][0-9]{7,14}$'),
  name text check (btrim(name) <> ''),
  is_super_admin boolean not null default false,
  referred_by_shop uuid
);
comment on column public.profiles.firebase_uid is
  'Empty until the first OTP login. Owners and staff are added by phone number before that.';

create table public.customer_address (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  label text not null check (btrim(label) <> ''),
  address text not null check (btrim(address) <> ''),
  landmark text,
  lat double precision not null check (lat between -90 and 90),
  lng double precision not null check (lng between -180 and 180)
);
create index customer_address_user_idx on public.customer_address (user_id);

create table public.device (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  fcm_token text not null unique,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);
create index device_user_idx on public.device (user_id);

-- Shops ----------------------------------------------------------------------

create table public.shop_category (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (btrim(name) <> ''),
  icon text
);

-- {"mon": [["09:00", "13:00"], ["16:00", "21:00"]], "tue": [...]}, India time.
-- A missing day is closed. A closing time before the opening time is after midnight.
create function private.is_valid_opening_hours(hours jsonb)
returns boolean
language plpgsql
immutable
set search_path = ''
as $$
declare
  hh_mm constant text := '^([01][0-9]|2[0-3]):[0-5][0-9]$';
  day text;
  periods jsonb;
  period jsonb;
begin
  if jsonb_typeof(hours) <> 'object' then
    return false;
  end if;
  for day, periods in select e.key, e.value from jsonb_each(hours) e loop
    if day not in ('mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun')
      or jsonb_typeof(periods) <> 'array' then
      return false;
    end if;
    for period in select e.value from jsonb_array_elements(periods) e loop
      if jsonb_typeof(period) <> 'array'
        or jsonb_array_length(period) <> 2
        or coalesce(period ->> 0, '') !~ hh_mm
        or coalesce(period ->> 1, '') !~ hh_mm
        or period ->> 0 = period ->> 1 then
        return false;
      end if;
    end loop;
  end loop;
  return true;
end;
$$;

create table public.shop (
  id uuid primary key default gen_random_uuid(),
  code text not null unique
    check (code ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(code) between 3 and 40),
  owner_user_id uuid not null references public.profiles (id) on delete restrict,
  shop_category_id uuid not null references public.shop_category (id) on delete restrict,
  name text not null check (btrim(name) <> ''),
  lat double precision not null check (lat between -90 and 90),
  lng double precision not null check (lng between -180 and 180),
  address text not null check (btrim(address) <> ''),
  opening_hours jsonb not null default '{}'
    check (private.is_valid_opening_hours(opening_hours)),
  delivery_radius_km numeric(5, 2) not null default 0 check (delivery_radius_km >= 0),
  min_order_value integer check (min_order_value >= 0),
  delivery_fee integer not null default 0 check (delivery_fee >= 0),
  free_delivery_above integer check (free_delivery_above >= 0),
  accepted_payment_methods public.payment_method[] not null default '{cash}'
    check (cardinality(accepted_payment_methods) > 0),
  upi_id text,
  upi_qr_url text
);
comment on column public.shop.code is
  'Used in ?shop=<code> links. Changing it breaks links the shop has already shared.';
comment on column public.shop.opening_hours is
  'Empty until the owner sets it, which means closed. The radius starts at 0 for the same reason.';
create index shop_location_idx on public.shop (lat, lng);
create index shop_owner_idx on public.shop (owner_user_id);
create index shop_category_idx on public.shop (shop_category_id);

alter table public.profiles
  add constraint profiles_referred_by_shop_fkey
  foreign key (referred_by_shop) references public.shop (id) on delete set null;

-- The tick boxes: {"orders.view": true, "stock.edit": false}. A missing one is off.
-- Accepting or updating orders is no use without seeing them, so those need orders.view.
create function private.is_valid_permissions(permissions jsonb)
returns boolean
language sql
stable
set search_path = ''
as $$
  select case
    when jsonb_typeof(permissions) <> 'object' then false
    else not exists (
        select 1 from jsonb_each(permissions) p
        where jsonb_typeof(p.value) <> 'boolean'
          or p.key <> all (enum_range(null::public.shop_permission)::text[])
      )
      and (
        permissions @> '{"orders.view": true}'
        or not (
          permissions @> '{"orders.accept": true}'
          or permissions @> '{"orders.update": true}'
        )
      )
  end;
$$;

create table public.staff_member (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shop (id) on delete restrict,
  user_id uuid not null references public.profiles (id) on delete restrict,
  role_preset public.staff_role_preset not null,
  permissions jsonb not null default '{}'
    check (private.is_valid_permissions(permissions)),
  receives_order_alerts boolean not null default false,
  unique (shop_id, user_id)
);
create index staff_member_user_idx on public.staff_member (user_id);

create table public.subscription (
  shop_id uuid primary key references public.shop (id) on delete restrict,
  status public.subscription_status not null default 'lapsed',
  paid_until date,
  monthly_amount integer not null check (monthly_amount >= 0),
  owner_marked_paid_at timestamptz,
  confirmed_by uuid references public.profiles (id) on delete restrict,
  payment_note text,
  constraint subscription_active_needs_date
    check (status <> 'active' or paid_until is not null),
  constraint subscription_payment_sent_needs_time
    check (status <> 'payment_sent' or owner_marked_paid_at is not null)
);
comment on column public.subscription.paid_until is
  'Empty until the first payment is confirmed.';

-- Catalogue ------------------------------------------------------------------

create table public.catalog_node (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shop (id) on delete restrict,
  parent_id uuid,
  node_type public.node_type not null,
  name text not null check (btrim(name) <> ''),
  image_urls text[] not null default '{}',
  sort_order integer not null default 0,
  is_hidden boolean not null default false,
  depth smallint not null,
  unique (shop_id, id),
  -- The parent has to be in the same shop.
  foreign key (shop_id, parent_id) references public.catalog_node (shop_id, id),
  -- Five levels of categories, with products allowed inside the fifth (R3).
  constraint catalog_node_depth_check
    check (depth between 1 and case node_type when 'category' then 5 else 6 end),
  constraint catalog_node_images_check
    check (cardinality(image_urls) <= case node_type when 'category' then 1 else 5 end)
);
create index catalog_node_children_idx
  on public.catalog_node (shop_id, parent_id, sort_order);
create index catalog_node_name_idx
  on public.catalog_node using gin (name extensions.gin_trgm_ops);

-- Worked out from the children, so it can never be out of date.
-- The API returns it like a column: select=*,child_kind
create function public.child_kind(node public.catalog_node)
returns public.child_kind
language sql
stable
set search_path = ''
as $$
  select case (
      select c.node_type from public.catalog_node c
      where c.shop_id = node.shop_id and c.parent_id = node.id
      limit 1
    )
    when 'category' then 'categories'::public.child_kind
    when 'product' then 'products'::public.child_kind
    else 'empty'::public.child_kind
  end;
$$;

create table public.product_details (
  -- No cascade: the details go first, while the log can still see which shop they are in.
  node_id uuid primary key references public.catalog_node (id) on delete restrict,
  brand text,
  unit text not null check (btrim(unit) <> ''),
  mrp integer check (mrp > 0),
  selling_price integer check (selling_price > 0),
  in_stock boolean not null default true,
  variant_mode public.variant_mode not null default 'none',
  -- The price sits here only when there are no sizes and no weight.
  constraint product_details_price_mode_check
    check ((variant_mode = 'none') = (selling_price is not null)),
  constraint product_details_mrp_mode_check
    check (variant_mode = 'none' or mrp is null)
);

create table public.size_template (
  id uuid primary key default gen_random_uuid(),
  name text not null check (btrim(name) <> ''),
  "values" text[] not null check (cardinality("values") > 0),
  owner_shop_id uuid references public.shop (id) on delete restrict,
  linked_shop_category_ids uuid[] not null default '{}'
);
comment on column public.size_template.owner_shop_id is
  'Empty for the admin presets. Set for a list a shop made with "+ Custom".';
create index size_template_owner_idx on public.size_template (owner_shop_id);

create table public.size_variant (
  id uuid primary key default gen_random_uuid(),
  product_node_id uuid not null references public.product_details (node_id) on delete cascade,
  size_template_id uuid not null references public.size_template (id) on delete restrict,
  label text not null check (btrim(label) <> ''),
  mrp integer not null check (mrp > 0),
  selling_price integer not null check (selling_price > 0),
  in_stock boolean not null default true,
  stock_count integer check (stock_count >= 0),
  image_url text,
  sort_order integer not null default 0,
  unique (product_node_id, label)
);
create index size_variant_template_idx on public.size_variant (size_template_id);

create table public.weight_config (
  product_node_id uuid primary key references public.product_details (node_id) on delete cascade,
  unit public.weight_unit not null,
  price_per_unit integer not null check (price_per_unit > 0),
  mrp_per_unit integer check (mrp_per_unit > 0),
  min_qty numeric(8, 3) not null check (min_qty > 0),
  max_qty numeric(8, 3) not null,
  step numeric(8, 3) not null default 0.25 check (step > 0),
  in_stock boolean not null default true,
  constraint weight_config_range_check check (max_qty >= min_qty)
);

-- Orders ---------------------------------------------------------------------

create table public."order" (
  id uuid primary key default gen_random_uuid(),
  idempotency_key uuid not null unique,
  shop_id uuid not null references public.shop (id) on delete restrict,
  customer_id uuid not null references public.profiles (id) on delete restrict,
  status public.order_status not null default 'new',
  items_total integer not null check (items_total >= 0),
  delivery_fee integer not null check (delivery_fee >= 0),
  grand_total integer not null,
  payment_method public.payment_method not null,
  payment_method_recorded public.payment_method,
  reject_reason text,
  cancel_reason text,
  cancelled_by public.order_canceller,
  delivery_address_snapshot jsonb not null,
  created_at timestamptz not null default now(),
  accept_deadline timestamptz not null,
  confirm_deadline timestamptz,
  constraint order_total_check check (grand_total = items_total + delivery_fee),
  constraint order_delivered_needs_payment
    check (status <> 'delivered' or payment_method_recorded is not null),
  constraint order_rejected_needs_reason
    check (status <> 'rejected' or coalesce(btrim(reject_reason), '') <> ''),
  constraint order_cancelled_needs_canceller
    check (status <> 'cancelled' or cancelled_by is not null),
  constraint order_awaiting_needs_deadline
    check (status <> 'awaiting_customer' or confirm_deadline is not null)
);
comment on column public."order".payment_method is
  'What the customer chose at checkout.';
comment on column public."order".payment_method_recorded is
  'What the seller recorded on delivery.';
create index order_shop_status_idx on public."order" (shop_id, status, created_at);
create index order_accept_deadline_idx on public."order" (status, accept_deadline);
create index order_confirm_deadline_idx on public."order" (status, confirm_deadline);
create index order_customer_idx on public."order" (customer_id, shop_id, created_at);

create table public.order_item (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public."order" (id) on delete restrict,
  node_id uuid references public.catalog_node (id) on delete set null,
  size_variant_id uuid references public.size_variant (id) on delete set null,
  quantity integer check (quantity > 0),
  ordered_weight numeric(8, 3) check (ordered_weight > 0),
  actual_weight numeric(8, 3),
  name_snapshot text not null check (btrim(name_snapshot) <> ''),
  unit_price integer not null check (unit_price >= 0),
  line_total integer not null check (line_total >= 0),
  removed_by_seller boolean not null default false,
  constraint order_item_amount_check
    check (num_nonnulls(quantity, ordered_weight) = 1),
  constraint order_item_actual_weight_check
    check (
      actual_weight is null
      or (ordered_weight is not null
        and actual_weight between ordered_weight * 0.9 and ordered_weight * 1.1)
    )
);
comment on column public.order_item.node_id is
  'Empty once the product is deleted. The name and price copies stay.';
create index order_item_order_idx on public.order_item (order_id);
create index order_item_node_idx on public.order_item (node_id);
create index order_item_size_variant_idx on public.order_item (size_variant_id);

create table public.order_event (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public."order" (id) on delete restrict,
  from_status public.order_status,
  to_status public.order_status not null,
  actor_id uuid references public.profiles (id) on delete restrict,
  created_at timestamptz not null default now()
);
comment on column public.order_event.actor_id is
  'Empty when the timeout job made the change.';
create index order_event_order_idx on public.order_event (order_id, created_at);

-- Platform -------------------------------------------------------------------

create table public.activity_log (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid references public.shop (id) on delete restrict,
  actor_id uuid references public.profiles (id) on delete restrict,
  entity text not null,
  entity_id uuid,
  action text not null check (action in ('insert', 'update', 'delete')),
  before jsonb,
  after jsonb,
  created_at timestamptz not null default now()
);
comment on column public.activity_log.shop_id is
  'Empty for platform changes such as shop categories and settings.';
create index activity_log_shop_idx on public.activity_log (shop_id, created_at desc);

create table public.app_setting (
  key text primary key,
  value text not null,
  constraint app_setting_minutes_check
    check (
      key not in ('order_accept_timeout_min', 'customer_confirm_timeout_min')
      or value ~ '^[1-9][0-9]{0,2}$'
    )
);
insert into public.app_setting (key, value) values
  ('order_accept_timeout_min', '15'),
  ('customer_confirm_timeout_min', '10');

-- Lock everything ------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.customer_address enable row level security;
alter table public.device enable row level security;
alter table public.shop_category enable row level security;
alter table public.shop enable row level security;
alter table public.staff_member enable row level security;
alter table public.subscription enable row level security;
alter table public.catalog_node enable row level security;
alter table public.product_details enable row level security;
alter table public.size_template enable row level security;
alter table public.size_variant enable row level security;
alter table public.weight_config enable row level security;
alter table public."order" enable row level security;
alter table public.order_item enable row level security;
alter table public.order_event enable row level security;
alter table public.activity_log enable row level security;
alter table public.app_setting enable row level security;
