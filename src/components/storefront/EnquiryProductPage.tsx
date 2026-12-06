"use client";

import Image from "next/image";
import { Send } from "lucide-react";
import { CATALOG_CONTAINER, CatalogHeader } from "@/components/storefront/CatalogHeader";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { ContactSection } from "@/components/storefront/ContactSection";
import type { EnquiryProduct } from "@/lib/enquiry-products";

/** Made-to-order product page: content plus an Enquiry Now popup with the contact form pre-filled. */
export function EnquiryProductPage({ product }: { product: EnquiryProduct }) {
  const enquiry = (
    <Dialog>
      <DialogTrigger asChild>
        <button
          type="button"
          className="inline-flex items-center gap-2 rounded-sm bg-[#024AE5] px-6 py-3 text-sm font-bold text-white shadow-sm transition-colors hover:bg-[#013BB8] cursor-pointer"
        >
          <Send className="h-4 w-4" /> Enquiry Now
        </button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Enquiry: {product.name}</DialogTitle>
        </DialogHeader>
        <ContactSection compact initialMessage={`Hello, I would like to enquire about ${product.name}. Please share details and pricing.`} />
      </DialogContent>
    </Dialog>
  );

  return (
    <div className="min-h-screen bg-white">
      <CatalogHeader
        crumbs={[{ label: "Home", href: "/" }, { label: "Products", href: "/products" }, { label: product.name }]}
        title={product.name}
        description={product.tagline}
      />
      <div className={`${CATALOG_CONTAINER} py-6 sm:py-10 lg:py-12`}>
        <div className="grid grid-cols-1 items-start gap-6 sm:gap-8 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-12">
          <div className="relative aspect-square w-full overflow-hidden rounded-sm border border-slate-200 bg-slate-50">
            <Image src={product.image} alt={product.name} fill sizes="(min-width: 1024px) 40vw, 100vw" className="object-cover" priority />
          </div>

          <div className="space-y-4 text-sm leading-relaxed text-slate-700 sm:space-y-5 sm:text-base">
            {product.paragraphs.map((p) => (
              <p key={p}>{p}</p>
            ))}
            {product.idealFor && (
              <div>
                <p className="font-semibold text-slate-900">{product.idealFor.title}</p>
                <ul className="mt-2 list-disc space-y-1 pl-5">
                  {product.idealFor.items.map((i) => (
                    <li key={i}>{i}</li>
                  ))}
                </ul>
              </div>
            )}
            <div className="pt-1 sm:pt-2">{enquiry}</div>
          </div>
        </div>
      </div>
    </div>
  );
}
