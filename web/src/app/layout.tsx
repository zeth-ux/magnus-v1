import type { Metadata, Viewport } from "next";
import "@fontsource-variable/newsreader/opsz.css";
import "@fontsource-variable/newsreader/opsz-italic.css";
import "@fontsource-variable/inter-tight";
import "./globals.css";
import { RegisterServiceWorker } from "@/components/pwa/register-sw";
import { ThemeSync } from "@/components/theme/theme-sync";
import { SITE_URL } from "@/lib/site/url";
import { SHARE_CARD } from "@/lib/site/share-card";
import { PAPER_THEME_COLOR, THEME_SCRIPT } from "@/lib/theme";

export const metadata: Metadata = {
  // Absolute addresses for the share card, canonical links and the sitemap.
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Bayu: books that breeze through",
    template: "%s · Bayu",
  },
  description:
    "Give and lend English books with readers near you in Ansan. Credits keep every swap fair.",
  applicationName: "Bayu",
  openGraph: {
    ...SHARE_CARD,
    title: "Bayu: books that breeze through",
    description: "Give and lend English books with readers near you in Ansan. Credits keep every swap fair.",
  },
  twitter: { card: "summary_large_image" },
  appleWebApp: { capable: true, title: "Bayu", statusBarStyle: "default" },
};

// Every page is printed paper, by day or by night (light and dark mode).
export const viewport: Viewport = {
  themeColor: PAPER_THEME_COLOR,
  colorScheme: "light dark",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // suppressHydrationWarning: THEME_SCRIPT sets data-theme on <html> before React loads.
    <html lang="en" className="antialiased" suppressHydrationWarning>
      <head>
        {/* Before paint, so the page never flashes the wrong colours. */}
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="min-h-svh">
        {children}
        <RegisterServiceWorker />
        <ThemeSync />
      </body>
    </html>
  );
}
