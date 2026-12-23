-- Issue #12: the shops that deliver to an address, and whether each is open now.

-- Opening hours are in India time. A closing time before the opening time is after
-- midnight, so the evening before counts too.
create function private.is_shop_open(hours jsonb, at timestamptz default now())
returns boolean
language sql
stable
set search_path = ''
as $$
  with clock as (select is_shop_open.at at time zone 'Asia/Kolkata' as t),
  periods as (
    select d.days_ago, (p.value ->> 0)::time as opens, (p.value ->> 1)::time as closes
    from clock c
    cross join (values (0), (1)) as d (days_ago)
    cross join lateral jsonb_array_elements(
      is_shop_open.hours -> to_char(c.t - make_interval(days => d.days_ago), 'dy')
    ) p
  )
  select exists (
    select 1 from periods p, clock c
    where case
      when p.opens < p.closes then p.days_ago = 0 and c.t::time >= p.opens and c.t::time < p.closes
      when p.days_ago = 0 then c.t::time >= p.opens
      else c.t::time < p.closes
    end
  );
$$;

-- ADR-011: a straight line, not the road.
create function private.distance_km(
  lat_a double precision, lng_a double precision, lat_b double precision, lng_b double precision
)
returns double precision
language sql
immutable
set search_path = ''
as $$
  select 2 * 6371 * asin(least(1, sqrt(
    sin(radians(lat_b - lat_a) / 2) ^ 2
    + cos(radians(lat_a)) * cos(radians(lat_b)) * sin(radians(lng_b - lng_a) / 2) ^ 2
  )));
$$;

-- A shop is live with a paid subscription (3 days of grace, ADR-013) and something to buy.
create function private.is_shop_live(shop_id uuid)
returns boolean
language sql
stable
set search_path = ''
as $$
  select exists (
      select 1 from public.subscription s
      where s.shop_id = is_shop_live.shop_id
        and s.paid_until + 3 >= (now() at time zone 'Asia/Kolkata')::date
    )
    and exists (
      select 1 from public.catalog_node n
      where n.shop_id = is_shop_live.shop_id
        and n.node_type = 'product' and private.is_node_visible(n.id)
    );
$$;

-- Security definer, because customers cannot read subscriptions. It returns only what a
-- customer needs. Closed shops are included and marked, open ones come first.
create function public.nearby_shops(lat double precision, lng double precision)
returns table (
  id uuid,
  name text,
  category text,
  distance_km double precision,
  is_open boolean,
  min_order_value integer,
  delivery_fee integer,
  free_delivery_above integer
)
language sql
stable
security definer
set search_path = ''
as $$
  select s.id, s.name, c.name, d.km, o.is_open,
    s.min_order_value, s.delivery_fee, s.free_delivery_above
  from public.shop s
  join public.shop_category c on c.id = s.shop_category_id
  cross join lateral (
    select private.distance_km(nearby_shops.lat, nearby_shops.lng, s.lat, s.lng) as km
  ) d
  cross join lateral (select private.is_shop_open(s.opening_hours) as is_open) o
  where private.me() is not null
    and d.km <= s.delivery_radius_km
    and private.is_shop_live(s.id)
  order by o.is_open desc, d.km, s.name;
$$;
revoke all on function public.nearby_shops(double precision, double precision) from public, anon;
grant execute on function public.nearby_shops(double precision, double precision)
  to authenticated, service_role;
