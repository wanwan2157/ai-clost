import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "StyleMate",
    short_name: "StyleMate",
    description: "StyleMate wardrobe and styling web MVP",
    start_url: "/",
    display: "standalone",
    background_color: "#fbf8f2",
    theme_color: "#8fa892",
    lang: "en-US",
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml"
      }
    ]
  };
}
