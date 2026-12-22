import type { MetadataRoute } from "next";
import { THEME_COLOR } from "@/lib/theme";

/** Lets people add Pilott to their phone's home screen, where it opens without the browser's bars. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Pilott",
    short_name: "Pilott",
    description: "The calm way to run an IEEE student branch.",
    start_url: "/",
    display: "standalone",
    background_color: THEME_COLOR.light,
    theme_color: THEME_COLOR.light,
    icons: [
      { src: "/brand/app-192.png", sizes: "192x192", type: "image/png" },
      { src: "/brand/app-512.png", sizes: "512x512", type: "image/png" },
      { src: "/brand/app-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
