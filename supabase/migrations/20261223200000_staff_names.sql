-- Issue #26: an owner adds staff with a name, and reads a sentence when that is not possible.

-- With the new parameter it would be a second function of the same name, and the API could
-- not tell them apart.
drop function public.add_staff(uuid, text, public.staff_role_preset, jsonb, boolean);

-- By phone number, never by id. Ids are easy to find (every shop shows its owner's), and
-- an owner reads the phone numbers of their staff.
create function public.add_staff(
  shop_id uuid, phone text, role_preset public.staff_role_preset,
  permissions jsonb default '{}', receives_order_alerts boolean default false,
  name text default null
)
returns public.staff_member
language plpgsql
security definer
set search_path = ''
as $$
declare
  person public.profiles;
  added public.staff_member;
begin
  if not exists (select 1 from private.my_shops() mine where mine = add_staff.shop_id) then
    raise insufficient_privilege using message = 'You do not have permission to do this.';
  end if;

  insert into public.profiles (phone) values (add_staff.phone) on conflict do nothing;
  select * into person from public.profiles p where p.phone = add_staff.phone;
  if person.id = private.me() then
    perform private.refuse('staff', 'This is your own number. You can do everything already.');
  end if;

  insert into public.staff_member (shop_id, user_id, role_preset, permissions, receives_order_alerts)
  values (
    add_staff.shop_id, person.id, add_staff.role_preset, add_staff.permissions,
    add_staff.receives_order_alerts
  )
  on conflict on constraint staff_member_shop_id_user_id_key do nothing
  returning * into added;
  if added.id is null then
    -- The same again is fine: a second tap, or a try that got no answer.
    select * into added from public.staff_member s
    where s.shop_id = add_staff.shop_id and s.user_id = person.id
      and s.role_preset = add_staff.role_preset and s.permissions = add_staff.permissions
      and s.receives_order_alerts = add_staff.receives_order_alerts;
    if added.id is null then
      perform private.refuse('staff', 'This person already works in your shop.');
    end if;
  end if;

  -- A name that the person has already stays.
  update public.profiles p set name = btrim(add_staff.name, E' \t\r\n')
  where p.id = person.id and p.name is null and btrim(add_staff.name, E' \t\r\n') <> '';
  return added;
end;
$$;
revoke all on function public.add_staff from public, anon;
grant execute on function public.add_staff to authenticated, service_role;
