import { brandAssets } from "@/lib/brandAssets";
import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "RollVault",
    short_name: "RollVault",
    description: "Organize film and digital photos into rolls and share your portfolio.",
    start_url: "/vault",
    // Keep sign-in and shared galleries inside the installed app.
    scope: "/",
    display: "standalone",
    background_color: "#0c0c0f",
    theme_color: "#0c0c0f",
    icons: [
      { src: brandAssets.icon192, sizes: "192x192", type: "image/png", purpose: "any" },
      { src: brandAssets.icon512, sizes: "512x512", type: "image/png", purpose: "any" },
      { src: brandAssets.maskable, sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
