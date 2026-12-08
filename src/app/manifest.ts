import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Lịch trình – Kế hoạch chuyến đi",
    short_name: "Lịch trình",
    description: "Lên kế hoạch, nhắc việc và ghi lại chuyến đi",
    start_url: "/",
    display: "standalone",
    background_color: "#f9fafa",
    theme_color: "#85ced1",
    lang: "vi",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" }],
  };
}
