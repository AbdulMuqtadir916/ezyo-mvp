-- Issue #85: the two steps of an order that the customer collects.
--
-- On their own, because Postgres can only use a new value after this file is saved.
alter type public.order_status add value 'ready_for_pickup' after 'delivered';
alter type public.order_status add value 'picked_up' after 'ready_for_pickup';
