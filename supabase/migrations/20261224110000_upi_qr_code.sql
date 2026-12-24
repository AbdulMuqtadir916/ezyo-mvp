-- Issue #34: the owner uploads a UPI QR code. Customers pay to it, so nobody else in the
-- shop may replace it. Staff who edit products can add and delete the photos in the shop's
-- folder; the QR code gets a folder of its own inside it: <shop_id>/upi/<name>.jpg
create policy "Only the owner adds, reads and deletes the UPI QR code"
  on storage.objects as restrictive for all to authenticated
  using (
    bucket_id <> 'catalogue-images'
    or (storage.foldername(name))[2] is distinct from 'upi'
    or (storage.foldername(name))[1] in (select id::text from private.my_shops() id)
  )
  with check (
    bucket_id <> 'catalogue-images'
    or (storage.foldername(name))[2] is distinct from 'upi'
    or (storage.foldername(name))[1] in (select id::text from private.my_shops() id)
  );

-- So the code that customers see is always one that the owner uploaded.
alter table public.shop add constraint shop_upi_qr_check
  check (upi_qr_url ~ ('^' || id || '/upi/[A-Za-z0-9_-]+\.(jpg|png|webp)$'));
