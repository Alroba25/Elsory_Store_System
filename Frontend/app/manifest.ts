import type { MetadataRoute } from "next";
import {
  SITE_DEFAULT_DESCRIPTION,
  SITE_LOGO_ICON,
  SITE_NAME,
} from "@/src/config/site-metadata";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: SITE_NAME,
    short_name: "ELSORY STORE",
    description: SITE_DEFAULT_DESCRIPTION,
    start_url: "/",
    display: "standalone",
    background_color: "#0B0F19",
    theme_color: "#2563EB",
    dir: "rtl",
    lang: "ar",
    icons: [
      {
        src: SITE_LOGO_ICON,
        sizes: "513x468",
        type: "image/png",
      },
    ],
  };
}
