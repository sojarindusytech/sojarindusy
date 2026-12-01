-- ==============================================================================
-- Migration: 20261031_product_series
--
-- Brochure order for product families. Products are uploaded in any order, but the shop lists
-- them by series number (lowest first), the same order as the printed brochure. Products without
-- a number come after, newest first. numeric (not integer) so a new product can slot in between
-- two existing ones, e.g. 10.5.
-- ==============================================================================

ALTER TABLE public.products ADD COLUMN IF NOT EXISTS series_no numeric;
ALTER TABLE public.products DROP CONSTRAINT IF EXISTS products_series_no_positive;
ALTER TABLE public.products ADD CONSTRAINT products_series_no_positive CHECK (series_no IS NULL OR series_no >= 0);

CREATE INDEX IF NOT EXISTS idx_products_series_no ON public.products (series_no ASC NULLS LAST, created_at DESC);

NOTIFY pgrst, 'reload schema';
