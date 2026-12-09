import type { MetadataRoute } from "next";

/**
 * Makes thoughts? installable: "Add to Home Screen" gives an app icon that opens full screen,
 * with no browser bars, straight into the map. Icons and launch screens are drawn by
 * scripts/make-brand-images.mjs into public/brand/.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "thoughts?",
    short_name: "thoughts?",
    description: "No clout. Just ideas. A living map of questions, perspectives and ideas.",
    start_url: "/explore",
    scope: "/",
    display: "standalone",
    background_color: "#101019",
    theme_color: "#101019",
    categories: ["social", "lifestyle"],
    icons: [
      { src: "/brand/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/brand/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/brand/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "For You", url: "/for-you", icons: [{ src: "/brand/icon-192.png", sizes: "192x192" }] },
      { name: "Activity", url: "/activity", icons: [{ src: "/brand/icon-192.png", sizes: "192x192" }] },
    ],
  };
}
