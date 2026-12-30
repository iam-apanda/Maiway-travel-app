import type { Metadata, Viewport } from "next";
import { Fraunces, Montserrat, Plus_Jakarta_Sans } from "next/font/google";
import { SyncBanner } from "@/components/SyncBanner";
import "./globals.css";

/* Type system from Design System v1.0: Plus Jakarta Sans for headings, body, UI and numbers;
   Fraunces italic for short emotional lines; Montserrat 800 only for the "maiway" wordmark. */
const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700", "800"],
});
const fraunces = Fraunces({
  variable: "--font-fraunces",
  subsets: ["latin", "vietnamese"],
  weight: ["500", "600"],
  style: ["italic"],
});
const montserrat = Montserrat({
  variable: "--font-montserrat",
  subsets: ["latin"],
  weight: ["800"],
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
  themeColor: "#f4faf9", // Sea Mist; always light, like the app
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // Browser extensions (e.g. SwiftRead) add attributes to <html> before React hydrates;
    // this only ignores attribute differences on this one element, not its children.
    <html
      lang="vi"
      className={`${jakarta.variable} ${fraunces.variable} ${montserrat.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="min-h-full font-sans">
        {/* Phone-width column; a page whose root has data-wide (DesktopShell) gets the full desktop width from 1024px. */}
        <div className="mx-auto min-h-full w-full max-w-md px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(2rem,env(safe-area-inset-bottom))] lg:has-[>[data-wide]]:max-w-[1440px] lg:has-[>[data-wide]]:px-6 lg:has-[>[data-wide]]:pt-6">
          {children}
        </div>
        <SyncBanner />
      </body>
    </html>
  );
}
