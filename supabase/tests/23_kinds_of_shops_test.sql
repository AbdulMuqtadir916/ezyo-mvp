-- Issue #95, part 1: the picture, order, words and hiding of a kind of shop.
begin;
\ir fixtures.psql
select plan(25);
grant execute on all functions in schema tests to authenticated, anon;

create function tests.visit() returns void
language plpgsql as $$
begin
  perform tests.logout();
  perform set_config('request.jwt.claims', '{"role": "anon"}', true);
  perform set_config('role', 'anon', true);
end $$;
create function tests.shown() returns text
language sql as $$ select string_agg(name, ', ') from public.shown_shop_categories() $$;

-- What the migration made --------------------------------------------------------------------

select is((select string_agg(name, ', ' order by sort_order) from public.shop_category where cardinality(find_words) > 0),
  'Grocery, Fruits, Dairy, Bakery, Meat and fish, Food, General', 'the kinds that Home had, in the same order');
select is((select count(*)::int from public.shop_category where is_hidden or image_url is not null), 0,
  'nothing is hidden, and there are no pictures yet');

-- Who may change them ------------------------------------------------------------------------

select is(tests.who_can($$ update public.shop_category set is_hidden = true where id = tests.id('groceries') $$),
  'admin', 'only the Super Admin hides a kind of shop');
select is(tests.who_can($$ select public.reorder_shop_categories(array[tests.id('groceries')]) $$),
  'admin', 'only the Super Admin puts them in order');
select is(tests.who_can($$ insert into storage.objects (bucket_id, name) values ('catalogue-images', 'ezyo/new.jpg') $$),
  'admin', 'only the Super Admin adds a picture of Ezyo');
insert into storage.objects (bucket_id, name) values ('catalogue-images', 'ezyo/old.jpg');
select is(tests.who_can($$ select 1 from storage.objects where name = 'ezyo/old.jpg' $$), 'admin', 'and lists them');
set local storage.allow_delete_query = 'true';
select is(tests.who_can($$ delete from storage.objects where name = 'ezyo/old.jpg' $$), 'admin', 'and deletes them');

-- What is refused ------------------------------------------------------------------------------

select matches(tests.outcome($$ update public.shop_category set image_url = tests.id('shop_a') || '/apples.jpg' where id = tests.id('groceries') $$),
  '^23514', 'the picture of a shop is not one of Ezyo');
select matches(tests.outcome($$ update public.shop_category set image_url = 'https://example.com/a.jpg' where id = tests.id('groceries') $$),
  '^23514', 'nor is one from somewhere else');
select matches(tests.outcome($$ update public.shop_category set find_words = '{milk,""}' where id = tests.id('groceries') $$),
  '^23514', 'an empty word would find everything');
select matches(tests.outcome($$ delete from public.shop_category where id = tests.id('groceries') $$),
  '^23503', 'a kind with shops cannot be deleted');

-- Order ------------------------------------------------------------------------------------------

select tests.login('admin');
select is(tests.outcome($$ select public.reorder_shop_categories(array(
    select id from public.shop_category where name in ('Dairy', 'Bakery') order by name)) $$), 'done', 'a new order');
select tests.logout();
select matches(tests.shown(), '^Bakery, Dairy, .*Grocery, Fruits, Meat and fish, Food, General',
  'the ones that were not in it follow, in the order they had');
select is((select count(distinct sort_order) from public.shop_category), (select count(*) from public.shop_category),
  'each has its own place');

-- Hidden -----------------------------------------------------------------------------------------

create function tests.save(key text, kind text) returns text language sql as $$
  select tests.outcome(format(
    'select public.save_shop(%L, %L, %L, %L, %L, 17.4, 78.4, %L, 49900)', tests.id(key), 'code-' || replace(key, '_', '-'), key,
    (select c.id from public.shop_category c where c.name = kind), 'Street',
    coalesce((select p.phone from public.shop s join public.profiles p on p.id = s.owner_user_id where s.id = tests.id(key)), '+12025550119')))
$$;
update public.shop set delivery_radius_km = 5;
update public.subscription set status = 'active', paid_until = current_date + 10;
update public.shop_category set is_hidden = true, image_url = 'ezyo/a.jpg' where id = tests.id('groceries');

select tests.visit();
select ok(tests.shown() !~ 'Test groceries', 'customers do not see a hidden kind');
select is((select string_agg(k, ' ' order by k) from public.shown_shop_categories() c, jsonb_object_keys(to_jsonb(c)) k where c.name = 'Dairy'),
  'find_words id image_url name sort_order', 'what someone gets who is not signed in');
select results_eq(
  $$ select name, category, category_id, category_image_url, category_is_hidden from public.nearby_shops(17.4, 78.4)
     where name in ('Shop A', 'Shop B') order by name $$,
  $$ values ('Shop A', 'Test groceries', tests.id('groceries'), 'ezyo/a.jpg', true),
            ('Shop B', 'Test groceries', tests.id('groceries'), 'ezyo/a.jpg', true) $$,
  'its shops stay, with its picture');
select tests.logout();

select tests.login('admin');
select is(tests.save('new_shop', 'Test groceries'), '422 category This category is hidden. Choose another one.', 'a new shop cannot get it');
select is(tests.save('shop_a', 'Test groceries'), 'done', 'a shop that has it can still be changed');
select is(tests.save('shop_a', 'Bakery'), 'done', 'also to another kind');
select is(tests.save('shop_a', 'Test groceries'), '422 category This category is hidden. Choose another one.', 'but not back');
select is(tests.save('new_shop', 'Dairy'), 'done', 'a new shop gets one that is shown');
select tests.logout();
select is((select count(*)::int from public.profiles where phone = '+12025550119'), 1, 'the refused shop left nothing behind');

update public.shop_category set is_hidden = false where id = tests.id('groceries');
select ok(tests.shown() ~ 'Test groceries', 'shown again');
select tests.login('admin');
select is(tests.save('shop_a', 'Test groceries'), 'done', 'and shops can get it again');
select tests.logout();

select * from finish();
rollback;
