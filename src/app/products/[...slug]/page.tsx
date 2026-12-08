import { getProductBySlug, getProductsByCategory } from "@/lib/server/catalog";
import { subCategoryCounts } from "@/components/storefront/CategoryCard";
import { compareCategories } from "@/lib/category-order";
import { getStorefrontViewer, isVisibleOnStorefront, toStorefrontProduct, toStorefrontProducts } from "@/lib/server/storefront";
import { fetchCategoriesTree, fetchCategoryBySlug } from "@/actions/category";
import { notFound } from "next/navigation";
import { ProductDetailsClient } from "@/components/storefront/ProductDetailsClient";
import { CategoryView } from "@/components/storefront/CategoryView";
import { JsonLd } from "@/components/common/JsonLd";
import {
  breadcrumbLd,
  catalogPath,
  categoryDescription,
  categoryTitle,
  categoryTrail,
  enquiryPath,
  pageMetadata,
  productDescription,
  productLd,
  trailCrumbs,
} from "@/lib/seo";
import type { Metadata } from "next";
import { ENQUIRY_PRODUCTS } from "@/lib/enquiry-products";
import { EnquiryProductPage } from "@/components/storefront/EnquiryProductPage";

export const dynamic = "force-dynamic";

type Props = {
  params: Promise<{ slug: string[] | string }>;
  searchParams: Promise<{ sku?: string | string[] }>;
};

/** The last part of the address decides the page; the category parts before it are for reading. */
async function lastSlug(params: Props["params"]) {
  const { slug } = await params;
  return Array.isArray(slug) ? slug[slug.length - 1] : slug;
}

/** Looks the slug up in the same order as the page below. */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const slug = await lastSlug(params);

  const enquiry = ENQUIRY_PRODUCTS[slug];
  if (enquiry) {
    return pageMetadata({
      title: enquiry.tagline ?? enquiry.name,
      description: enquiry.paragraphs[0],
      path: enquiryPath(slug),
      image: enquiry.image,
    });
  }

  const [product, { flatCategories }] = await Promise.all([getProductBySlug(slug), fetchCategoriesTree()]);
  // An inactive product is shown to admins only, so it gets no details here either.
  if (product && product.is_active !== false) {
    const trail = categoryTrail((product.categories ?? []).map((c) => c.id), flatCategories);
    return pageMetadata({
      title: product.title,
      description: productDescription(product),
      path: catalogPath(trail, product.slug),
      image: (product.images?.find((i) => i.is_primary) ?? product.images?.[0])?.url,
    });
  }

  const category = await fetchCategoryBySlug(slug);
  if (!category) return { robots: { index: false } };
  const trail = categoryTrail([category.id], flatCategories);
  return pageMetadata({
    title: categoryTitle(category, trail),
    description: categoryDescription(category, trail),
    path: trail.length > 0 ? catalogPath(trail) : `/products/${category.slug}`,
    image: category.image_url,
    // Hidden, or one of the starter categories that is not in the catalogue.
    noindex: trail.length === 0 || !trail.every((c) => c.is_active),
  });
}

export default async function CatchAllProductPage({ params, searchParams }: Props) {
  const targetSlug = await lastSlug(params);

  if (!targetSlug) {
    notFound();
  }

  // 0. Made-to-order products with a fixed content page and an enquiry form
  const enquiryProduct = ENQUIRY_PRODUCTS[targetSlug];
  if (enquiryProduct) {
    return (
      <>
        <JsonLd graph={[breadcrumbLd([{ name: enquiryProduct.name, path: enquiryPath(targetSlug) }])]} />
        <EnquiryProductPage product={enquiryProduct} />
      </>
    );
  }

  // 1. Check if the target slug is a Product
  const viewer = await getStorefrontViewer();
  const found = await getProductBySlug(targetSlug);
  const product = found && isVisibleOnStorefront(found, viewer) ? toStorefrontProduct(found, viewer) : null;

  if (product) {
    const { flatCategories } = await fetchCategoriesTree();

    const breadcrumb = categoryTrail((product.categories ?? []).map((c) => c.id), flatCategories);
    const path = catalogPath(breadcrumb, product.slug);

    // ?sku= (from the store search) filters the SKU table to that code.
    const { sku } = await searchParams;
    const initialSku = typeof sku === "string" ? sku : "";

    return (
      <>
        <JsonLd
          graph={[productLd(product, path), breadcrumbLd([...trailCrumbs(breadcrumb), { name: product.title, path }])]}
        />
        <ProductDetailsClient
          key={`${product.id}:${initialSku}`}
          initialSku={initialSku}
          product={product}
          breadcrumb={breadcrumb}
          isLoggedIn={viewer.isLoggedIn}
          canViewPrices={viewer.canViewPrices}
          isPendingApproval={viewer.isPendingApproval}
        />
      </>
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

    const breadcrumb = categoryTrail([category.id], flatCategories);

    return (
      <>
        <JsonLd graph={[breadcrumbLd(trailCrumbs(breadcrumb))]} />
        <CategoryView
          category={category}
          subCategories={subCategories}
          subCounts={subCategoryCounts(flatCategories)}
          products={products}
          breadcrumb={breadcrumb}
        />
      </>
    );
  }

  // Neither product nor category
  notFound();
}
