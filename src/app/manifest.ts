import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Maiway – Lịch trình & chi phí chuyến đi",
    short_name: "Maiway",
    description: "Lên kế hoạch, nhắc việc, chia chi phí và ghi lại chuyến đi",
    start_url: "/",
    display: "standalone",
    background_color: "#f9fafa",
    theme_color: "#85ced1",
    lang: "vi",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" }],
  };
}
