import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Klin Soundbox — Cobros por voz para pagos con CoDi®",
    short_name: "Klin",
    description:
      "Bocina inteligente y Web App de cobro instantáneo por voz, compatible con pagos CoDi® sin comisiones.",
    start_url: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#F7F8FA",
    theme_color: "#FFFFFF",
    categories: ["business", "finance"],
    icons: [
      {
        src: "/icons/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
      {
        src: "/icons/icon.svg",
        sizes: "512x512",
        type: "image/svg+xml",
        purpose: "maskable",
      },
    ],
  };
}
