import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Maiway – Lịch trình & chi phí chuyến đi",
    short_name: "Maiway",
    description: "Lên kế hoạch, nhắc việc, chia chi phí và ghi lại chuyến đi",
    id: "/",
    start_url: "/",
    display: "standalone",
    background_color: "#f4faf9",
    theme_color: "#167d91",
    lang: "vi",
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
