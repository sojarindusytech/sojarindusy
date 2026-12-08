import type { Metadata, Viewport } from "next";
import { DM_Sans } from "next/font/google";
import localFont from "next/font/local";
import "./globals.css";
import { GlobalHeader } from "@/components/common/GlobalHeader";
import { ThemeProvider } from "@/components/theme/ThemeProvider";
import { Toaster } from "react-hot-toast";
import { Suspense } from "react";
import { TopProgressBar } from "@/components/common/TopProgressBar";
import { CatalogLoadingBoundary } from "@/components/common/CatalogLoadingBoundary";
import { SHARE_IMAGE, SITE_DESCRIPTION, SITE_NAME, SITE_URL } from "@/lib/seo";

const dmSans = DM_Sans({
  variable: "--font-dm-sans",
  subsets: ["latin"],
  display: "swap",
});

const skodaPro = localFont({
  src: "../../public/assets/fonts/SkodaProLight.ttf",
  variable: "--font-skoda",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  // Defaults for pages without their own (lib/seo.ts pageMetadata). No canonical here: every page would inherit it.
  title: `${SITE_NAME} - Solid Carbide Tools & Custom Wear Parts`,
  description: SITE_DESCRIPTION,
  openGraph: { type: "website", siteName: SITE_NAME, locale: "en_IN", images: [SHARE_IMAGE] },
  twitter: { card: "summary_large_image" },
  // Google Search Console, "HTML tag" method: the content="..." value.
  verification: { google: process.env.GOOGLE_SITE_VERIFICATION },
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "48x48" },
      { url: "/favicon-32x32.png", sizes: "32x32", type: "image/png" },
      { url: "/favicon-16x16.png", sizes: "16x16", type: "image/png" },
    ],
    apple: "/apple-touch-icon.png",
  },
  manifest: "/site.webmanifest",
  // Name and full-screen mode when added to an iPhone home screen.
  appleWebApp: { capable: true, title: "Sojar", statusBarStyle: "default" },
};

export const viewport: Viewport = { themeColor: "#ffffff" };

import { CartProvider } from "@/context/CartContext";
import { CartDrawer } from "@/components/storefront/CartDrawer";
import { Footer } from "@/components/common/Footer";

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${dmSans.variable} ${skodaPro.variable} font-sans h-full antialiased`}
    >
      <head>
        <link rel="preconnect" href="https://maps.google.com" />
        <link rel="preconnect" href="https://maps.gstatic.com" crossOrigin="anonymous" />
        <link rel="dns-prefetch" href="https://maps.google.com" />
        <link rel="dns-prefetch" href="https://maps.gstatic.com" />
      </head>
      <body className="min-h-full flex flex-col bg-white text-slate-900 font-sans selection:bg-[#024AE5] selection:text-white">
        <ThemeProvider>
          <CartProvider>
            <GlobalHeader />
            {/* At least a screen tall (less the header), so the footer is never in view while a page loads. */}
            <main className="min-h-[calc(100vh-65px)] flex-1 bg-white">
              <CatalogLoadingBoundary>{children}</CatalogLoadingBoundary>
            </main>
            <Footer />
            <CartDrawer />
          </CartProvider>
        </ThemeProvider>
        <Toaster position="top-right" />
        {/* useSearchParams needs a Suspense boundary so static pages still render. */}
        <Suspense fallback={null}>
          <TopProgressBar />
        </Suspense>
      </body>
    </html>
  );
}
