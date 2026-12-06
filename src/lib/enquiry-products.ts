/** Made-to-order products shown as a content page with an Enquiry Now form (no variants or prices). */
export interface EnquiryProduct {
  name: string;
  image: string;
  tagline?: string;
  paragraphs: string[];
  idealFor?: { title: string; items: string[] };
}

const WEAR_PARTS: EnquiryProduct = {
  name: "Customized Carbide Wear Parts",
  image: "/assets/category/carbide parts.png",
  paragraphs: [
    "We design and manufacture high-quality solid carbide wear parts tailored to the unique requirements of the engineering industry. Each component is crafted for durability and precision, with carbide grades carefully selected based on specific application needs to ensure optimal performance and reliability in even the most demanding environments.",
  ],
};

const OSCILLATING_BLADES: EnquiryProduct = {
  name: "Oscillating Blades",
  image: "/assets/category/oscillating blades.png",
  tagline: "Oscillating Carbide Blades for Digital Cutting Machines",
  paragraphs: [
    "At Sojar Indusy, we manufacture customized oscillating carbide blades designed for high precision, clean edge finish, fast and efficient cutting, long-lasting durability, low maintenance, noise-free operation, and minimal heat generation.",
    "Each blade is custom-designed to meet your specific cutting requirements and is fully compatible with all major CNC digital cutting machines, including: ZUND, IECHO, ESKO-KONGSBERG, LECTRA, ATOM, BULLMER, MULTICAM, ARISTO, COMELZ, EASTMAN, TESEO, RUIZHOU, and more.",
    "We provide premium-quality oscillating carbide blades crafted using advanced technology and high-grade materials to ensure long life, accuracy, and efficiency. Whether for intricate designs or heavy-duty materials, our blades deliver clean, consistent, and high-performance cutting across a wide range of applications.",
  ],
  idealFor: {
    title: "Oscillating carbide blades are ideal for:",
    items: [
      "Packaging – cardboard, foam, plastics",
      "Textiles & Leather – fabrics, synthetic leather",
      "Automotive & Industrial – composites, insulation",
      "Signage & Displays – acrylic, PVC, foam boards",
      "Electronics – PCB and components",
      "Woodworking – wood, MDF, plywood",
    ],
  },
};

/** Keyed by URL slug (/products/<slug>); these win over a category with the same slug. */
export const ENQUIRY_PRODUCTS: Record<string, EnquiryProduct> = {
  "oscillating-blades": OSCILLATING_BLADES,
  "carbide-parts": WEAR_PARTS,
  "customized-carbide-wear-parts": WEAR_PARTS,
};

/** Main slug of each enquiry page, in menu order (the alias above is left out). */
const LISTED: [string, EnquiryProduct, string][] = [
  ["oscillating-blades", OSCILLATING_BLADES, "Custom oscillating carbide blades for CNC digital cutting machines"],
  ["carbide-parts", WEAR_PARTS, "Solid carbide wear parts made to your application"],
];

/**
 * Top-level categories plus the enquiry pages, so they show in the Products menu and on
 * /products even without a `categories` row. A row with the same slug (made in admin) wins.
 */
export function withEnquiryCategories<T extends { slug: string; display_order: number }>(
  categories: T[],
  make: (c: { id: string; name: string; slug: string; description: string; image_url: string; display_order: number }) => T
): T[] {
  const taken = new Set(categories.map((c) => c.slug));
  const last = categories.reduce((m, c) => Math.max(m, c.display_order), 0);
  const extra = LISTED.filter(([slug]) => !taken.has(slug)).map(([slug, p, description], i) =>
    make({ id: `enquiry-${slug}`, name: p.name, slug, description, image_url: p.image, display_order: last + i + 1 })
  );
  return [...categories, ...extra];
}
