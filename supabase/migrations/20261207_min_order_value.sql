-- Minimum order value for online orders, set in Admin > Sales Settings. 0 = no minimum.
-- Compared with the order total including GST, before any coupon discount.
ALTER TABLE public.sales_settings
  ADD COLUMN IF NOT EXISTS min_order_value numeric(12,2) NOT NULL DEFAULT 0 CHECK (min_order_value >= 0);

COMMENT ON COLUMN public.sales_settings.min_order_value IS
  'Smallest order total (including GST, before coupon discount) a customer can place online. 0 = no minimum.';
