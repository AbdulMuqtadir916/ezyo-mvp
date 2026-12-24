import type { MetadataRoute } from "next";

/** What a phone needs to put Ezyo on the home screen. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Ezyo",
    short_name: "Ezyo",
    description: "Order from the shops in your neighbourhood.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    // A manifest cannot read CSS variables. Same value as --color-app.
    background_color: "#06054b",
    theme_color: "#06054b",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      {
        src: "/icons/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
