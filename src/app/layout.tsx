import type { Metadata, Viewport } from "next";
import { Be_Vietnam_Pro, Momo_Signature, Playpen_Sans } from "next/font/google";
import { SyncBanner } from "@/components/SyncBanner";
import "./globals.css";

/* Type system from the design: Be Vietnam Pro for body text, times and amounts;
   Playpen Sans for headings and destination names; Momo Signature only for "Mai" in the logo. */
const font = Be_Vietnam_Pro({
  variable: "--font-vn",
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700"],
});
const display = Playpen_Sans({
  variable: "--font-heading",
  subsets: ["latin", "vietnamese"],
  weight: ["500", "600", "700"],
});
const script = Momo_Signature({
  variable: "--font-hand",
  subsets: ["latin"],
  weight: "400",
});

export const metadata: Metadata = {
  title: "Maiway",
  description: "Lên kế hoạch, nhắc việc, chia chi phí và ghi lại chuyến đi",
  appleWebApp: { capable: true, title: "Maiway", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f9fafa" },
    { media: "(prefers-color-scheme: dark)", color: "#0f1717" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // Browser extensions (e.g. SwiftRead) add attributes to <html> before React hydrates;
    // this only ignores attribute differences on this one element, not its children.
    <html
      lang="vi"
      className={`${font.variable} ${display.variable} ${script.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="min-h-full font-sans">
        <div className="app-glow" aria-hidden />
        {/* Phone-width column; a page whose root has data-wide gets the full desktop width on large screens. */}
        <div className="mx-auto min-h-full w-full max-w-md px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(2rem,env(safe-area-inset-bottom))] lg:has-[>[data-wide]]:max-w-[1440px] lg:has-[>[data-wide]]:px-6 lg:has-[>[data-wide]]:pt-6">
          {children}
        </div>
        <SyncBanner />
      </body>
    </html>
  );
}
