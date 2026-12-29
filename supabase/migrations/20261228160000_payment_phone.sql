-- Issue #97: UPI apps decline payments that start from a link, but customers can still pay
-- to a mobile number, a UPI ID or a QR code. So a shop can also give a number, which may
-- be another one than the owner logs in with. UPI works with Indian numbers only.
alter table public.shop
  add column upi_phone text
    constraint shop_upi_phone_check check (upi_phone ~ '^\+91[0-9]{10}$');

alter table public.shop
  drop constraint shop_upi_needs_details,
  add constraint shop_upi_needs_details
    check (
      not ('upi' = any (accepted_payment_methods))
      or upi_phone is not null
      or coalesce(btrim(upi_id), '') <> ''
      or coalesce(btrim(upi_qr_url), '') <> ''
    );
