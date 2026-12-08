import React from "react";
import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { FAQAccordion } from "@/components/storefront/FAQAccordion";

export const metadata: Metadata = pageMetadata({
  title: "Frequently Asked Questions",
  description:
    "Find answers to frequently asked questions regarding Sojar Solutions's precision tooling solutions, custom carbide components, quality assurance, and technical support.",
  path: "/faq",
});

export default function FAQPage() {
  return (
    <div className="min-h-screen bg-white py-12 sm:py-16 lg:py-20">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <FAQAccordion />
      </div>
    </div>
  );
}
