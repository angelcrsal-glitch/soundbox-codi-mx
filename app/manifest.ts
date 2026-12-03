import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Cobro Fácil CoDi — Caja con Voz",
    short_name: "Cobro CoDi",
    description:
      "Cobra con código QR sin comisiones y escucha la confirmación en voz alta desde tu celular.",
    start_url: "/caja",
    display: "standalone",
    orientation: "portrait",
    background_color: "#FAF8FF",
    theme_color: "#5F259F",
    lang: "es-MX",
    icons: [
      {
        src: "/icons/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
    ],
  };
}
