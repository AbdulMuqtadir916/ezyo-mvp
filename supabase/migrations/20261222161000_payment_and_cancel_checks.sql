-- Checks that were missing from the tables of issue #3. Owners save their shop settings
-- directly, so the table itself has to refuse payment settings that cannot work.
alter table public.shop
  add constraint shop_payment_methods_no_null
    check (array_position(accepted_payment_methods, null) is null),
  add constraint shop_upi_needs_details
    check (
      not ('upi' = any (accepted_payment_methods))
      or coalesce(btrim(upi_id), '') <> ''
      or coalesce(btrim(upi_qr_url), '') <> ''
    );

-- FR12: staff give a reason when they cancel. Customers do not have to.
alter table public."order"
  add constraint order_staff_cancel_needs_reason
    check (
      status <> 'cancelled'
      or cancelled_by <> 'staff'
      or coalesce(btrim(cancel_reason), '') <> ''
    );
