-- Show "Oscillating Blades" and "Customized Carbide Wear Parts" on /products.
-- /products lists the top-level rows of `categories`; these slugs open the made-to-order
-- enquiry pages (src/lib/enquiry-products.ts), not a category listing.
-- Safe to re-run: an existing row with the same slug is updated and re-activated.

INSERT INTO public.categories (name, slug, parent_id, description, image_url, display_order, is_active)
SELECT v.name, v.slug, NULL, v.description, v.image_url,
       (SELECT coalesce(max(display_order), 0) FROM public.categories WHERE parent_id IS NULL) + v.n,
       true
FROM (VALUES
  (1, 'Oscillating Blades', 'oscillating-blades',
   'Custom oscillating carbide blades for CNC digital cutting machines',
   '/assets/category/oscillating blades.png'),
  (2, 'Customized Carbide Wear Parts', 'carbide-parts',
   'Solid carbide wear parts made to your application',
   '/assets/category/carbide parts.png')
) AS v(n, name, slug, description, image_url)
ON CONFLICT (slug) DO UPDATE
SET name = EXCLUDED.name,
    description = EXCLUDED.description,
    image_url = EXCLUDED.image_url,
    parent_id = NULL,
    is_active = true,
    updated_at = now();

SELECT name, slug, display_order, is_active FROM public.categories WHERE parent_id IS NULL ORDER BY display_order;
