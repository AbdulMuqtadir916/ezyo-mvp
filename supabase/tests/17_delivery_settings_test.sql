-- Issue #34: who changes the delivery settings, and what the next checkout does with them.
begin;
\ir fixtures.psql
select plan(19);

update public.shop set delivery_radius_km = 5,
  opening_hours = '{"mon": [["00:00", "12:00"], ["12:00", "00:00"]], "tue": [["00:00", "12:00"], ["12:00", "00:00"]], "wed": [["00:00", "12:00"], ["12:00", "00:00"]], "thu": [["00:00", "12:00"], ["12:00", "00:00"]], "fri": [["00:00", "12:00"], ["12:00", "00:00"]], "sat": [["00:00", "12:00"], ["12:00", "00:00"]], "sun": [["00:00", "12:00"], ["12:00", "00:00"]]}';
update public.subscription set status = 'active', paid_until = current_date + 10;

select is(tests.who_can($$ update public.shop set opening_hours = '{}', delivery_radius_km = 2, min_order_value = 5000,
    delivery_fee = 1000, free_delivery_above = 20000, accepted_payment_methods = '{cash,upi}', upi_id = 'a@example',
    address = 'New street', lat = 17.41, lng = 78.41 where id = tests.id('shop_a') $$),
  'admin owner_a', 'only the owner and the Super Admin change the settings');

-- Done when: changes apply at the next checkout ------------------------------------------------

create function tests.quote() returns jsonb language plpgsql as $$
declare
  answer jsonb;
begin
  perform tests.login('customer_1');
  answer := to_jsonb(q) from public.quote_order(tests.id('shop_a'), tests.id('address_1'),
    jsonb_build_array(jsonb_build_object('product_id', tests.id('apples'), 'amount', 1, 'variant_mode', 'weight'))) q;
  perform tests.logout();
  return answer;
end;
$$;
create function tests.change(setting text) returns void language plpgsql as $$
begin
  perform tests.login('owner_a');
  execute 'update public.shop set ' || setting || ' where id = tests.id(''shop_a'')';
  perform tests.logout();
end;
$$;

select is(tests.quote() ->> 'blocked_by', null, 'at first the order is fine');
select tests.change('delivery_fee = 3000');
select is((tests.quote() ->> 'delivery_fee')::int, 3000, 'a new delivery fee counts at once');
select tests.change('free_delivery_above = 12000');
select is((tests.quote() ->> 'delivery_fee')::int, 0, 'and so does free delivery');
select tests.change('min_order_value = 12001');
select is(tests.quote() ->> 'blocked_by', 'minimum', 'and the minimum order');
select tests.change('min_order_value = null');
select tests.change($$opening_hours = '{}'$$);
select is(tests.quote() ->> 'blocked_by', 'closed', 'and the opening hours');
select tests.change('lat = 18');
select is(tests.quote() ->> 'blocked_by', 'address', 'and the map pin');

-- Payment ------------------------------------------------------------------------------------

select tests.login('owner_a');
select matches(tests.outcome($$ update public.shop set accepted_payment_methods = '{}' where id = tests.id('shop_a') $$),
  '^23514', 'a shop takes cash or UPI');
select matches(tests.outcome($$ update public.shop set accepted_payment_methods = '{upi}', upi_id = null where id = tests.id('shop_a') $$),
  '^23514', 'UPI needs a phone number, an ID or a QR code');
select is(tests.outcome($$ update public.shop set accepted_payment_methods = '{upi}', upi_id = null,
    upi_phone = '+911234567890' where id = tests.id('shop_a') $$), 'done', 'a phone number alone is enough');
select matches(tests.outcome($$ update public.shop set upi_phone = '1234567890' where id = tests.id('shop_a') $$),
  '^23514', 'the phone number has the country code');
select matches(tests.outcome($$ update public.shop set upi_phone = '+16505550101' where id = tests.id('shop_a') $$),
  '^23514', 'and is an Indian one');
select matches(tests.outcome($$ update public.shop set upi_phone = null where id = tests.id('shop_a') $$),
  '^23514', 'and the only way to pay cannot be taken away');
select matches(tests.outcome($$ update public.shop set upi_qr_url = tests.id('shop_b') || '/upi/code.jpg' where id = tests.id('shop_a') $$),
  '^23514', 'the QR code is one of the shop itself');
select matches(tests.outcome($$ update public.shop set upi_qr_url = tests.id('shop_a') || '/photo.jpg' where id = tests.id('shop_a') $$),
  '^23514', 'and never a photo that staff can replace');
select is(tests.outcome($$ update public.shop set accepted_payment_methods = '{upi}', upi_phone = null, upi_id = null,
    upi_qr_url = tests.id('shop_a') || '/upi/code.jpg' where id = tests.id('shop_a') $$), 'done', 'a QR code alone is enough');
select tests.logout();

select is(tests.who_can($$ insert into storage.objects (bucket_id, name)
    values ('catalogue-images', tests.id('shop_a') || '/upi/code.jpg') $$),
  'owner_a', 'only the owner uploads a QR code');
insert into storage.objects (bucket_id, name) values ('catalogue-images', tests.id('shop_a') || '/upi/old.jpg');
set local storage.allow_delete_query = 'true';
select is(tests.who_can($$ delete from storage.objects $$), 'owner_a', 'and only the owner deletes it');
select is(tests.who_can($$ insert into storage.objects (bucket_id, name)
    values ('catalogue-images', tests.id('shop_a') || '/apples.jpg') $$),
  'catalogue_a manager_a owner_a', 'staff still add photos of products');

select * from finish();
rollback;
