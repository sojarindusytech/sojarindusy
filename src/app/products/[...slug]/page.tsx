import { getProductBySlug, getProductsByCategory } from "@/lib/server/catalog";
import { subCategoryCounts } from "@/components/storefront/CategoryCard";
import { compareCategories } from "@/lib/category-order";
import { getStorefrontViewer, isVisibleOnStorefront, toStorefrontProduct, toStorefrontProducts } from "@/lib/server/storefront";
import { fetchCategoriesTree, fetchCategoryBySlug } from "@/actions/category";
import { notFound } from "next/navigation";
import { ProductDetailsClient } from "@/components/storefront/ProductDetailsClient";
import { CategoryView } from "@/components/storefront/CategoryView";
import { Category } from "@/types/database.types";
import { ENQUIRY_PRODUCTS } from "@/lib/enquiry-products";
import { EnquiryProductPage } from "@/components/storefront/EnquiryProductPage";

export const dynamic = "force-dynamic";

export default async function CatchAllProductPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string[] | string }>;
  searchParams: Promise<{ sku?: string | string[] }>;
}) {
  const { slug: rawSlug } = await params;
  const slugSegments = Array.isArray(rawSlug) ? rawSlug : [rawSlug];
  const targetSlug = slugSegments[slugSegments.length - 1];

  if (!targetSlug) {
    notFound();
  }

  // 0. Made-to-order products with a fixed content page and an enquiry form
  const enquiryProduct = ENQUIRY_PRODUCTS[targetSlug];
  if (enquiryProduct) return <EnquiryProductPage product={enquiryProduct} />;

  // 1. Check if the target slug is a Product
  const viewer = await getStorefrontViewer();
  const found = await getProductBySlug(targetSlug);
  const product = found && isVisibleOnStorefront(found, viewer) ? toStorefrontProduct(found, viewer) : null;

  if (product) {
    const { flatCategories } = await fetchCategoriesTree();

    // Build breadcrumb
    let breadcrumb: Category[] = [];
    if (product.categories && product.categories.length > 0) {
      let maxDepth = -1;
      let deepestPath: Category[] = [];

      for (const cat of product.categories) {
        let currentDepth = 0;
        let path: Category[] = [];
        let current = flatCategories.find((c) => c.id === cat.id);

        while (current) {
          path.unshift(current);
          currentDepth++;
          current = flatCategories.find((c) => c.id === current?.parent_id);
        }

        if (currentDepth > maxDepth) {
          maxDepth = currentDepth;
          deepestPath = path;
        }
      }

      breadcrumb = deepestPath;
    }

    // ?sku= (from the store search) filters the SKU table to that code.
    const { sku } = await searchParams;
    const initialSku = typeof sku === "string" ? sku : "";

    return (
      <ProductDetailsClient
        key={`${product.id}:${initialSku}`}
        initialSku={initialSku}
        product={product}
        breadcrumb={breadcrumb}
        isLoggedIn={viewer.isLoggedIn}
        canViewPrices={viewer.canViewPrices}
        isPendingApproval={viewer.isPendingApproval}
      />
    );
  }

  // 2. Check if the target slug is a Category
  const category = await fetchCategoryBySlug(targetSlug);

  if (category) {
    const { flatCategories } = await fetchCategoriesTree();
    const subCategories = flatCategories
      .filter((c) => c.parent_id === category.id && c.is_active)
      .sort(compareCategories);

    // Categories with subcategories show the subcategory cards plus only products linked directly to them;
    // the full product list appears at the leaf level.
    const products = toStorefrontProducts(
      await getProductsByCategory(targetSlug, subCategories.length > 0),
      viewer
    );

    // Build breadcrumb
    let breadcrumb: typeof category[] = [];
    let current: typeof category | undefined = flatCategories.find((c) => c.id === category.id);
    while (current) {
      breadcrumb.unshift(current);
      current = flatCategories.find((c) => c.id === current?.parent_id);
    }

    return (
      <CategoryView
        category={category}
        subCategories={subCategories}
        subCounts={subCategoryCounts(flatCategories)}
        products={products}
        breadcrumb={breadcrumb}
      />
    );
  }

  // Neither product nor category
  notFound();
}
