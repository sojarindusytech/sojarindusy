import React from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Package } from "lucide-react";
import { ImagePlaceholder } from "@/components/common/ImagePlaceholder";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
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

  // 5. Category label
  // Only live SKUs count (archived ones are hidden from the store).
  const skuCount = (product.variants ?? []).filter((v) => !v.is_archived).length;

  const primaryCategory =
    product.categories && product.categories.length > 0
      ? product.categories[0].name
      : null;

  return (
    <Link href={productHref} data-skeleton="product" className="block h-full group">
      <Card className="h-full flex flex-col justify-between rounded-xl sm:rounded-2xl border border-slate-200/90 bg-white transition-all duration-300 hover:shadow-xl hover:shadow-blue-500/5 hover:border-[#024AE5]/50 overflow-hidden">
        {/* 1:1 Square Image Container */}
        <div className="relative aspect-square w-full bg-slate-50/70 border-b border-slate-100 overflow-hidden">
          {/* Subtle Ambient Radial Glow */}
          <div className="absolute inset-0 bg-radial from-white via-transparent to-slate-100/50 opacity-60 pointer-events-none" />

          {/* Floating Badges Overlay */}
          <div className="absolute top-2 inset-x-2 sm:top-3 sm:inset-x-3 z-10 flex items-center justify-between gap-2 pointer-events-none">
            {primaryCategory ? (
              <span className="hidden sm:inline-flex items-center px-2.5 py-0.5 rounded-full text-[12px] font-semibold bg-white/95 backdrop-blur-xs text-slate-700 border border-slate-200/80 shadow-2xs truncate max-w-[60%]">
                {primaryCategory}
              </span>
            ) : (
              <span />
            )}
            <span className="inline-flex items-center gap-1 rounded-md bg-[#024AE5] px-1.5 sm:px-2 py-0.5 text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider text-white shadow-2xs">
              <Package className="h-3 w-3" /> Product
            </span>
          </div>

          {/* Image */}
          {imageUrl ? (
            <div className="relative w-full h-full">
              <Image
                src={imageUrl}
                alt={product.title}
                fill
                sizes="(max-width: 1024px) 50vw, 380px"
                className="object-contain transition-transform duration-500 ease-out group-hover:scale-105"
              />
            </div>
          ) : (
            <ImagePlaceholder icon={Package} label="No Image" />
          )}
        </div>

        {/* Card Content */}
        <div className="flex flex-col justify-between flex-1 p-3 sm:p-5 space-y-3 sm:space-y-3.5">
          <div>
            {/* Attribute Badges Row */}
            {chips.length > 0 && (
              <div className="flex items-center gap-1 sm:gap-1.5 flex-wrap mb-2">
                {chips.slice(0, 3).map((chip, idx) => (
                  <Badge
                    key={idx}
                    variant="outline"
                    className={`${idx === 2 ? "hidden sm:inline-flex" : ""} text-[10px] sm:text-[11px] font-semibold tracking-wide bg-blue-50/70 text-[#024AE5] border-blue-200/80 px-1.5 sm:px-2 py-0.5 rounded-md`}
                  >
                    {chip}
                  </Badge>
                ))}
              </div>
            )}

            {/* Product Title */}
            <h3
              className="text-sm sm:text-base font-bold text-slate-900 group-hover:text-[#024AE5] transition-colors line-clamp-2 leading-snug tracking-tight"
              title={product.title}
            >
              {product.title}
            </h3>

            {/* Short Description */}
            {displayDescription && (
              <p className="text-[11px] sm:text-xs text-slate-500 line-clamp-2 leading-relaxed mt-1.5 sm:mt-2">
                {displayDescription}
              </p>
            )}
          </div>


          {/* Card Footer with CTA */}
          <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2 mt-auto">
            <span className="text-[11px] sm:text-xs font-semibold text-slate-500">
              {skuCount} {skuCount === 1 ? "SKU" : "SKUs"}
            </span>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-white bg-[#024AE5] group-hover:bg-[#023ecc] px-2 sm:px-3.5 py-1.5 rounded-lg transition-all shadow-xs group-hover:shadow-md">
              <span className="hidden sm:inline">View Details</span>
              <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
            </div>
          </div>
        </div>
      </Card>
    </Link>
  );
}
