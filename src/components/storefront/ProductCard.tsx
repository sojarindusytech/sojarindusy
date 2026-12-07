import React from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Package } from "lucide-react";
import { ImagePlaceholder } from "@/components/common/ImagePlaceholder";
import { Product } from "@/types/database.types";

interface ProductCardProps {
  product: Product;
  categoryPath?: string;
}

export function ProductCard({ product, categoryPath }: ProductCardProps) {

  // 1. Clean description parser (handles JSON stringified maps or plain text)
  let displayDescription = product.short_description || "";
  if (displayDescription.startsWith("{")) {
    try {
      const parsed = JSON.parse(displayDescription);
      const values = Object.values(parsed);
      const validVal = values.find((v) => typeof v === "string" && v.trim() !== "");
      displayDescription = (validVal as string) || "";
    } catch {
      // Keep as-is if parse fails
    }
  }

  // 2. Intelligent attribute & spec chip deduplication
  const chipSet = new Set<string>();
  const chips: string[] = [];

  // Add from product.attributes
  if (product.attributes && Array.isArray(product.attributes)) {
    product.attributes.forEach((attr: any) => {
      const name = attr?.name?.trim();
      if (name && !chipSet.has(name.toLowerCase())) {
        chipSet.add(name.toLowerCase());
        chips.push(name);
      }
    });
  }

  // Add from product.tags
  if (product.tags && Array.isArray(product.tags)) {
    product.tags.forEach((tag: any) => {
      const name = tag?.name?.trim();
      if (name && !chipSet.has(name.toLowerCase())) {
        chipSet.add(name.toLowerCase());
        chips.push(name);
      }
    });
  }

  // 3. Primary image URL
  const imageUrl =
    product.images && product.images.length > 0 ? product.images[0].url : null;

  // 4. Clean URL construction
  let productHref = `/products/${product.slug}`;
  if (categoryPath) {
    productHref = `/products/${categoryPath}/${product.slug}`;
  } else if (product.categories && product.categories.length > 0) {
    productHref = `/products/${product.categories[0].slug}/${product.slug}`;
  }

  // Only live SKUs count (archived ones are hidden from the store).
  const skuCount = (product.variants ?? []).filter((v) => !v.is_archived).length;

  return (
    <Link
      href={productHref}
      data-skeleton="product"
      className="group block h-full rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#024AE5]"
    >
      <div className="flex h-full flex-col overflow-hidden rounded-xl border border-slate-200 bg-white transition-all group-hover:border-[#024AE5]/50 group-hover:shadow-md">
        <div className="relative aspect-square w-full overflow-hidden border-b border-slate-100 bg-slate-50">
          {imageUrl ? (
            <Image
              src={imageUrl}
              alt={product.title}
              fill
              sizes="(max-width: 768px) 50vw, (max-width: 1280px) 33vw, 300px"
              className="object-contain transition-transform duration-500 group-hover:scale-105"
            />
          ) : (
            <ImagePlaceholder icon={Package} label="No Image" />
          )}
        </div>

        <div className="flex flex-1 flex-col p-3 sm:p-4">
          <h3 className="line-clamp-2 text-sm font-semibold leading-snug text-slate-900 transition-colors group-hover:text-[#024AE5] sm:text-base" title={product.title}>
            {product.title}
          </h3>
          {displayDescription && (
            <p className="mt-1 hidden text-xs leading-relaxed text-slate-500 sm:line-clamp-2">{displayDescription}</p>
          )}
          {chips.length > 0 && (
            <div className="mb-3 mt-2 flex flex-wrap gap-1">
              {chips.slice(0, 3).map((chip) => (
                <span key={chip} className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-700">
                  {chip}
                </span>
              ))}
            </div>
          )}
          <div className="mt-auto flex items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs">
            <span className="text-slate-500">
              {skuCount} {skuCount === 1 ? "SKU" : "SKUs"}
            </span>
            <span className="inline-flex items-center gap-1 font-semibold text-[#024AE5]">
              <span>
                View<span className="hidden sm:inline"> details</span>
              </span>
              <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
            </span>
          </div>
        </div>
      </div>
    </Link>
  );
}
