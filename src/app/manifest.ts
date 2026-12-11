import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Report Store",
    short_name: "Reports",
    description: "Scan pathology reports, keep every result in one place and see trends over time.",
    id: "/",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "any",
    background_color: "#f7fbfb",
    theme_color: "#0f8a8a",
    categories: ["health", "medical", "productivity"],
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
      { src: "/pwa-icon/192", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/pwa-icon/512", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/pwa-icon/maskable", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Scan a report", short_name: "Scan", url: "/scan" },
      { name: "Records", url: "/records" },
      { name: "Trends", url: "/trends" },
    ],
  };
}
