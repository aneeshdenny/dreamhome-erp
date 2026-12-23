import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "DreamHome ERP",
    short_name: "DreamHome",
    description: "Manage home construction, expenses, loans and site progress.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#f5f8f8",
    theme_color: "#075e58",
    icons: [
      {
        src: "/dream-192.png",
        type: "image/png",
        sizes: "192x192",
        purpose: "any",
      },
      {
        src: "/dream-512.png",
        type: "image/png",
        sizes: "512x512",
        purpose: "any",
      },
      {
        src: "/dream-mask.png",
        type: "image/png",
        sizes: "512x512",
        purpose: "maskable",
      },
    ],
    shortcuts: [
      { name: "Expenses", url: "/expenses" },
      { name: "Notifications", url: "/notifications" },
      { name: "Offline access", url: "/offline.html" },
    ],
  };
}
