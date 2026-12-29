-- Issue #86: a shop books a rider of a delivery partner for an order.
--
-- The database cannot talk to the partner. The app's server does, and calls the functions
-- for service_role: it saves a booking before it asks the partner, so that no ride gets lost
-- or booked twice, and then saves what the partner says. A ride moves its order along.
--
-- There can be several partners, and none of these functions knows one by name. Nobody can book
-- until the Super Admin has switched on a partner and the shop.
--
-- Ezyo pays no rider. With some partners the shop does, in cash at the pick-up. With others the
-- customer does, at the door: then the delivery fee of the shop comes off the order.

-- What is allowed -------------------------------------------------------------

alter table public.shop add column can_book_riders boolean not null default false;
drop trigger protect_shop_setup on public.shop;
create trigger protect_shop_setup
  before update on public.shop
  for each row
  when (
    (new.id, new.code, new.name, new.owner_user_id, new.shop_category_id, new.can_book_riders)
    is distinct from
    (old.id, old.code, old.name, old.owner_user_id, old.shop_category_id, old.can_book_riders)
  )
  execute function private.refuse_unless_super_admin();

alter table public.app_setting drop constraint app_setting_minutes_check;
alter table public.app_setting add constraint app_setting_minutes_check check (
  key not in ('order_accept_timeout_min', 'customer_confirm_timeout_min', 'rider_search_timeout_min')
  or value ~ '^[1-9][0-9]{0,2}$'
);
alter table public.app_setting add constraint app_setting_riders_check check (
  key not in ('riders_borzo', 'riders_quick') or value in ('on', 'off')
);
insert into public.app_setting (key, value) values
  ('rider_search_timeout_min', '15'), ('riders_borzo', 'off'), ('riders_quick', 'off');

-- The partners that are on, such as "borzo".
create function private.rider_partners()
returns text[]
language sql
stable
set search_path = ''
as $$
  select coalesce(array_agg(substr(s.key, length('riders_') + 1) order by s.key), '{}')
  from public.app_setting s where s.key in ('riders_borzo', 'riders_quick') and s.value = 'on'
$$;

-- Whether a shop can book riders: a column of "shop" for the API.
create function public.has_riders(shop public.shop)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select shop.can_book_riders and private.rider_partners() <> '{}'
$$;
revoke all on function public.has_riders from public, anon;
grant execute on function public.has_riders to authenticated, service_role;

-- Bookings --------------------------------------------------------------------

create type public.rider_status as enum (
  'requested', 'searching', 'rider_found', 'at_shop', 'picked_up', 'delivered', 'returning',
  'returned', 'no_rider', 'cancelled'
);

create table public.rider_booking (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public."order" (id) on delete restrict,
  shop_id uuid not null references public.shop (id) on delete restrict,
  booked_by uuid not null references public.profiles (id) on delete restrict,
  partner text not null,
  partner_ref text,
  status public.rider_status not null default 'requested',
  weight_kg integer not null check (weight_kg between 1 and 20),
  quoted_fee integer not null check (quoted_fee >= 0),
  fee integer check (fee >= 0),
  customer_pays boolean not null,
  waived_fee integer not null default 0 check (waived_fee >= 0),
  paid integer not null check (paid >= 0),
  rider_name text,
  rider_phone text,
  tracking_url text,
  created_at timestamptz not null default now(),
  search_deadline timestamptz not null,
  asked_at timestamptz,
  cancel_asked_at timestamptz,
  picked_up_at timestamptz,
  finished_at timestamptz,
  constraint rider_booking_finished_check check (
    (finished_at is not null) = (status in ('delivered', 'returned', 'no_rider', 'cancelled'))
  )
);
comment on column public.rider_booking.partner_ref is
  'The number the partner gave it. Empty: the partner has not said yet that it has the booking.';
comment on column public.rider_booking.quoted_fee is
  'The price that the shop agreed to, for itself or for the customer. Ezyo pays nothing.';
comment on column public.rider_booking.customer_pays is
  'True: the customer pays the rider at the door. False: the shop does, in cash at the pick-up.';
comment on column public.rider_booking.waived_fee is
  'The delivery fee that came off the order, because the customer pays the rider. It goes back on when no rider brings the order.';
comment on column public.rider_booking.paid is
  'The total of the order at the booking. The shop has confirmed that the customer paid it by UPI.';
comment on column public.rider_booking.fee is
  'What the partner asks for so far, with waiting and the way back. Empty when the ride was cancelled.';
comment on column public.rider_booking.asked_at is
  'When the server last asked the partner about it. An older answer that arrives later is dropped.';

create unique index rider_booking_open_idx on public.rider_booking (order_id) where finished_at is null;
create index rider_booking_order_idx on public.rider_booking (order_id, created_at);
create index rider_booking_shop_idx on public.rider_booking (shop_id);
create index rider_booking_booked_by_idx on public.rider_booking (booked_by);
create unique index rider_booking_ref_idx on public.rider_booking (partner, partner_ref);

alter table public.rider_booking enable row level security;
revoke all on public.rider_booking from anon, authenticated;
grant select on public.rider_booking to authenticated;
create policy "Shops read the bookings for their orders"
  on public.rider_booking for select to authenticated
  using (
    shop_id in (select private.shops_where_i_can('orders.view'))
    or (select private.is_super_admin())
  );

-- The order screens of the shop and of the customer load again. asked_at alone is no news.
create function private.announce_ride()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform realtime.send('{}', 'changed', 'orders:' || new.shop_id, true);
  perform realtime.send('{}', 'changed', 'customer:' || o.customer_id, true)
  from public."order" o where o.id = new.order_id;
  return null;
end;
$$;
revoke all on function private.announce_ride from public;
create trigger announce
  after insert on public.rider_booking
  for each row execute function private.announce_ride();
create trigger announce_change
  after update on public.rider_booking
  for each row
  when (
    old.finished_at is null
    and (old.status, old.fee, old.rider_name, old.rider_phone, old.tracking_url, old.cancel_asked_at)
      is distinct from
      (new.status, new.fee, new.rider_name, new.rider_phone, new.tracking_url, new.cancel_asked_at)
  )
  execute function private.announce_ride();

-- What a customer may know about the last rider of their order: a column of "order" for the API.
-- The rider's name and number only while they have to do with each other.
create function public.rider(held public."order")
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'status', b.status,
    'paid', b.paid,
    'fee', case when b.customer_pays then coalesce(b.fee, b.quoted_fee) end
  ) || case when b.status in ('rider_found', 'at_shop', 'picked_up')
    then jsonb_build_object(
      'name', b.rider_name, 'phone', b.rider_phone, 'tracking_url', b.tracking_url
    )
    else '{}'
  end
  from public.rider_booking b
  -- Not from what the caller says: anyone can call this with an order of their own making.
  join public."order" o on o.id = b.order_id and o.customer_id = private.me()
  where b.order_id = held.id
  order by b.created_at desc
  limit 1
$$;
revoke all on function public.rider from public, anon;
grant execute on function public.rider to authenticated, service_role;

-- Booking ---------------------------------------------------------------------

-- Both steps of a booking check this. Between them the partner names its price, and that
-- takes a moment in which the order can change.
create function private.check_rider(held public."order")
returns void
language plpgsql
stable
set search_path = ''
as $$
begin
  if held.fulfilment = 'pickup' then
    perform private.refuse('fulfilment', 'The customer collects this order.');
  end if;
  if not exists (
    select from public.shop s where s.id = held.shop_id and public.has_riders(s)
  ) then
    perform private.refuse('riders', 'Your shop can''t book riders yet.');
  end if;
  if held.status not in ('accepted', 'preparing') then
    perform private.refuse_status(held.status);
  end if;
  if held.payment_method <> 'upi' then
    perform private.refuse('payment', 'Riders don''t take cash for a shop. Deliver this order yourself.');
  end if;
  if exists (
    select from public.order_item i
    where i.order_id = held.id and i.ordered_weight is not null and i.actual_weight is null
      and not i.removed_by_seller
  ) then
    perform private.refuse('weights', 'Enter the weights first. The customer pays when the total is final.');
  end if;
  if exists (
    select from public.rider_booking b where b.order_id = held.id and b.finished_at is null
  ) then
    perform private.refuse('booking', 'A rider is already booked for this order.');
  end if;
end;
$$;

create function private.rider_search_deadline()
returns timestamptz
language sql
stable
set search_path = ''
as $$
  select now() + make_interval(mins => s.value::integer)
  from public.app_setting s where s.key = 'rider_search_timeout_min'
$$;

-- What the partner has to know about the way, for someone who may book. The rider calls the
-- person who books: they are in the shop with the order.
create function public.rider_trip(order_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  held public."order" := private.order_to_change(order_id, 'orders.update');
begin
  perform private.check_rider(held);
  return (
    select jsonb_build_object(
      'booked_by', me.id,
      'partners', private.rider_partners(),
      'goods', c.name,
      'value', held.items_total,
      'from', jsonb_build_object(
        'name', s.name, 'address', s.address, 'lat', s.lat, 'lng', s.lng, 'phone', me.phone
      ),
      'to', jsonb_build_object(
        'address', held.delivery_address_snapshot -> 'address',
        'lat', held.delivery_address_snapshot -> 'lat',
        'lng', held.delivery_address_snapshot -> 'lng',
        'note', held.delivery_address_snapshot -> 'landmark',
        'phone', customer.phone
      )
    )
    from public.shop s
    join public.shop_category c on c.id = s.shop_category_id
    join public.profiles me on me.id = private.me()
    join public.profiles customer on customer.id = held.customer_id
    where s.id = held.shop_id
  );
end;
$$;
revoke all on function public.rider_trip from public, anon;
grant execute on function public.rider_trip to authenticated, service_role;

-- Saves the booking before the partner hears of it. Its id is the number the partner gets.
-- Only for the server: the fee is what the partner has just told it, never what a browser says.
--
-- paid is the total that the shop has confirmed as paid by UPI. It has to be the total of now.
create function public.request_rider(
  order_id uuid, booked_by uuid, partner text, weight_kg integer, quoted_fee integer,
  customer_pays boolean, paid integer
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  held public."order";
  waived integer;
  booking_id uuid;
begin
  select * into strict held from public."order" o where o.id = request_rider.order_id for update;
  perform private.check_rider(held);
  if request_rider.partner <> all (private.rider_partners()) then
    perform private.refuse('partner', 'This delivery service is switched off. Look at the prices again.');
  end if;
  waived := case when request_rider.customer_pays then held.delivery_fee else 0 end;
  if request_rider.paid <> held.grand_total - waived then
    perform private.refuse('paid', 'The total has changed. Look at what the customer has to pay again.');
  end if;

  if waived > 0 then
    update public."order" o set delivery_fee = 0, grand_total = o.items_total where o.id = held.id;
  end if;
  insert into public.rider_booking as b (
    order_id, shop_id, booked_by, partner, weight_kg, quoted_fee, customer_pays, waived_fee, paid,
    search_deadline
  )
  values (
    held.id, held.shop_id, request_rider.booked_by, request_rider.partner, request_rider.weight_kg,
    request_rider.quoted_fee, request_rider.customer_pays, waived, request_rider.paid,
    private.rider_search_deadline()
  )
  returning b.id into booking_id;
  return booking_id;
end;
$$;
revoke all on function public.request_rider from public, anon, authenticated;
grant execute on function public.request_rider to service_role;

-- What the partner says --------------------------------------------------------

-- asked_at is when the server asked the partner. Two answers can arrive in the wrong order.
--
-- Returns what the shop has to hear about, with the phones for it, or null: a rider who waits at
-- the shop, one who does not come, and an order that comes back.
create function public.save_ride(
  booking_id uuid, asked_at timestamptz, partner_ref text, status public.rider_status,
  fee integer default null, rider_name text default null, rider_phone text default null,
  tracking_url text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  held public.rider_booking;
  next public.rider_status := save_ride.status;
begin
  -- The order first, like everywhere else, so that two changes never wait for each other.
  perform from public."order" o
  where o.id = (select b.order_id from public.rider_booking b where b.id = save_ride.booking_id)
  for update;
  select * into held from public.rider_booking b where b.id = save_ride.booking_id for update;
  if held.id is null or held.finished_at is not null or held.asked_at > save_ride.asked_at then
    return null;
  end if;

  if next = 'cancelled' and held.cancel_asked_at is null and held.search_deadline <= now()
    and held.status in ('requested', 'searching') then
    next := 'no_rider';
  end if;

  update public.rider_booking b set
    asked_at = save_ride.asked_at,
    partner_ref = coalesce(save_ride.partner_ref, held.partner_ref),
    status = next,
    fee = save_ride.fee,
    rider_name = save_ride.rider_name,
    rider_phone = save_ride.rider_phone,
    tracking_url = save_ride.tracking_url,
    -- The rider cancelled, and the partner looks for another one.
    search_deadline = case when next = 'searching' and held.status in ('rider_found', 'at_shop')
      then private.rider_search_deadline() else held.search_deadline end,
    picked_up_at = case when next in ('picked_up', 'delivered', 'returning', 'returned')
      then coalesce(held.picked_up_at, now()) end,
    finished_at = case when next in ('delivered', 'returned', 'no_rider', 'cancelled') then now() end
  where b.id = held.id;

  -- One step after the other, also when the news about the first one never came.
  if next in ('picked_up', 'delivered', 'returning', 'returned') then
    update public."order" o set status = 'out_for_delivery'
    where o.id = held.order_id and o.status in ('accepted', 'preparing');
  end if;
  if next = 'delivered' then
    update public."order" o set status = 'delivered', payment_method_recorded = 'upi'
    where o.id = held.order_id and o.status = 'out_for_delivery';
  end if;
  -- No rider brings it, so the shop does, for its own fee.
  if next in ('returned', 'no_rider', 'cancelled') and held.waived_fee > 0 then
    update public."order" o set
      delivery_fee = held.waived_fee, grand_total = o.items_total + held.waived_fee
    where o.id = held.order_id;
  end if;

  if next = held.status or not (
    next in ('at_shop', 'no_rider', 'returning')
    or next = 'cancelled' and held.cancel_asked_at is null
  ) then
    return null;
  end if;
  return jsonb_build_object('order_id', held.order_id, 'status', next, 'tokens', (
    select coalesce(jsonb_agg(d.fcm_token), '[]') from public.device d
    where d.user_id = (select s.owner_user_id from public.shop s where s.id = held.shop_id)
      or d.user_id in (
        select m.user_id from public.staff_member m
        where m.shop_id = held.shop_id and m.receives_order_alerts
      )
  ));
end;
$$;
revoke all on function public.save_ride from public, anon, authenticated;
grant execute on function public.save_ride to service_role;
comment on column public.order_event.actor_id is
  'Empty when nobody of ours made the change: the timeout job cancels, a delivery partner moves on.';

-- The rides to ask the partners about: all that are open, also of a partner that is off by now,
-- or the one with this number. A ride is late when no rider was found in time. If one was, and
-- cancels, the time starts again.
create function public.open_rides(only_partner text default null, only_ref text default null)
returns table (
  id uuid, partner text, partner_ref text, requested_at timestamptz, is_late boolean,
  is_cancel_asked boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select b.id, b.partner, b.partner_ref, b.created_at,
    b.search_deadline <= now() and b.status in ('requested', 'searching'),
    b.cancel_asked_at is not null
  from public.rider_booking b
  where b.finished_at is null
    and (open_rides.only_partner is null or b.partner = open_rides.only_partner)
    and (open_rides.only_ref is null or b.partner_ref = open_rides.only_ref)
  order by b.created_at
$$;
revoke all on function public.open_rides from public, anon, authenticated;
grant execute on function public.open_rides to service_role;

-- Asks the app's server to look after the open rides: every minute, because a message of the
-- partner can get lost, and at once when a ride has to be cancelled. The address is the one
-- for push alerts with another end, so there is nothing more to set up.
create function private.ask_for_rides()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  url text;
  secret text;
begin
  if not exists (select from public.rider_booking b where b.finished_at is null) then
    return;
  end if;
  url := (select s.decrypted_secret from vault.decrypted_secrets s where s.name = 'push_url');
  secret := (select s.decrypted_secret from vault.decrypted_secrets s where s.name = 'push_secret');
  if url is not null and secret is not null then
    perform net.http_post(
      url => regexp_replace(url, '[^/]*$', 'rides'),
      headers => jsonb_build_object('content-type', 'application/json', 'authorization', 'Bearer ' || secret),
      timeout_milliseconds => 60000
    );
  end if;
exception when others then
  raise warning 'Nobody looks after the open rides: %', sqlerrm;
end;
$$;
revoke all on function private.ask_for_rides from public;
select cron.schedule('check-rides', '* * * * *', 'select private.ask_for_rides()');

-- Cancelling ------------------------------------------------------------------

-- The server cancels at the partner, and tries again every minute until it is done.
create function private.drop_rider(order_id uuid, while_status public.rider_status[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.rider_booking b set cancel_asked_at = now()
  where b.order_id = drop_rider.order_id and b.finished_at is null
    and b.cancel_asked_at is null and b.status = any (while_status);
  if found then
    perform private.ask_for_rides();
  end if;
end;
$$;
revoke all on function private.drop_rider from public;

create function public.cancel_rider(order_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  held public."order" := private.order_to_change(order_id, 'orders.update');
begin
  if exists (
    select from public.rider_booking b
    where b.order_id = held.id and b.status in ('picked_up', 'returning')
  ) then
    perform private.refuse('status', 'The rider has the order already.');
  end if;
  perform private.drop_rider(held.id, '{requested,searching,rider_found,at_shop}');
end;
$$;
revoke all on function public.cancel_rider from public, anon;
grant execute on function public.cancel_rider to authenticated, service_role;

-- An order that a rider brought back is in the shop again, like a pickup that nobody
-- collected, so the shop can cancel it. Any other order on its way still can't be.
create or replace function public.cancel_order(order_id uuid, reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  held public."order" := private.order_to_change(order_id, 'orders.update');
  why text := btrim(reason, E' \t\r\n');
  -- It is the last ride: nobody can book another one for an order that is out for delivery.
  is_back boolean := held.status = 'out_for_delivery' and exists (
    select from public.rider_booking b where b.order_id = held.id and b.status = 'returned'
  );
begin
  if coalesce(why, '') = '' then
    perform private.refuse('reason', 'Choose a reason.');
  end if;
  -- The same answer again: a try that got no answer.
  if held.status = 'cancelled' and held.cancelled_by = 'staff' and held.cancel_reason = why then
    return;
  end if;
  if not (is_back or held.status in ('accepted', 'preparing', 'ready_for_pickup')) then
    perform private.refuse_status(held.status);
  end if;
  update public."order" o
  set status = 'cancelled', cancelled_by = 'staff', cancel_reason = why
  where o.id = held.id;
end;
$$;

-- The shop cancels the order, or takes it to the customer itself. When a rider is there, "Out
-- for delivery" means that the rider has the goods, and only the partner's news is late.
create function private.drop_rider_of_order()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.drop_rider(new.id, case new.status
    when 'out_for_delivery' then '{requested,searching}'
    else '{requested,searching,rider_found,at_shop}'
  end::public.rider_status[]);
  return null;
end;
$$;
revoke all on function private.drop_rider_of_order from public;
create trigger drop_rider
  after update of status on public."order"
  for each row
  when (new.status in ('out_for_delivery', 'delivered', 'cancelled'))
  execute function private.drop_rider_of_order();

-- Privacy ---------------------------------------------------------------------

-- A rider's name and number are of no use a month later.
select cron.schedule('forget-riders', '20 22 * * *', $$
  update public.rider_booking set rider_name = null, rider_phone = null, tracking_url = null
  where finished_at < now() - interval '30 days'
    and (rider_name is not null or rider_phone is not null or tracking_url is not null)
$$);

-- The Super Admin ---------------------------------------------------------------

-- As before, and it also switches riders on or off for a shop. Left out, that stays as it is.
drop function public.save_shop;
create function public.save_shop(
  shop_id uuid, code text, name text, shop_category_id uuid, address text,
  lat double precision, lng double precision, owner_phone text, monthly_amount integer,
  owner_name text default null, can_book_riders boolean default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  owner_id uuid;
begin
  if not private.is_super_admin() then
    raise insufficient_privilege using message = 'You do not have permission to do this.';
  end if;

  if exists (select 1 from public.shop s where s.code = save_shop.code and s.id <> save_shop.shop_id) then
    perform private.refuse('code', 'Another shop has this code already.');
  end if;

  insert into public.profiles (phone) values (save_shop.owner_phone) on conflict do nothing;
  select p.id into owner_id from public.profiles p where p.phone = save_shop.owner_phone;
  -- The app opens one shop for each person, so a second one could never be reached.
  if exists (select 1 from public.shop s where s.owner_user_id = owner_id and s.id <> save_shop.shop_id) then
    perform private.refuse('owner', 'This number already owns another shop.');
  end if;
  -- A name that the person has already stays.
  update public.profiles p set name = btrim(save_shop.owner_name)
  where p.id = owner_id and p.name is null and btrim(save_shop.owner_name) <> '';

  insert into public.shop as s (
    id, code, name, shop_category_id, address, lat, lng, owner_user_id, can_book_riders
  )
  values (
    save_shop.shop_id, save_shop.code, btrim(save_shop.name), save_shop.shop_category_id,
    btrim(save_shop.address), save_shop.lat, save_shop.lng, owner_id,
    coalesce(save_shop.can_book_riders, false)
  )
  on conflict (id) do update set
    code = excluded.code, name = excluded.name, shop_category_id = excluded.shop_category_id,
    address = excluded.address, lat = excluded.lat, lng = excluded.lng,
    owner_user_id = excluded.owner_user_id,
    can_book_riders = coalesce(save_shop.can_book_riders, s.can_book_riders);

  -- A new shop has not paid yet, so customers do not see it.
  insert into public.subscription as sub (shop_id, monthly_amount)
  values (save_shop.shop_id, save_shop.monthly_amount)
  on conflict on constraint subscription_pkey do update set monthly_amount = excluded.monthly_amount
  where sub.monthly_amount <> excluded.monthly_amount;
end;
$$;
revoke all on function public.save_shop from public, anon;
grant execute on function public.save_shop to authenticated, service_role;
