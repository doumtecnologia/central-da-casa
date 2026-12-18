import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Central da Casa",
    short_name: "Casa",
    start_url: "/",
    display: "standalone",
    background_color: "#f1f2f7",
    theme_color: "#5b4cf0",
    icons: [{ src: "/favicon.ico", sizes: "any", type: "image/x-icon" }],
  };
}
