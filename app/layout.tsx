import type { Metadata, Viewport } from "next";
import { BottomNav } from "@/components/mobile/BottomNav";
import { PwaRegistrar } from "@/components/mobile/PwaRegistrar";
import "./globals.css";

export const metadata: Metadata = {
  title: "Cobro Fácil CoDi — Caja con Voz",
  description:
    "Cobra con QR sin comisiones y escucha el pago confirmado en voz alta en tu celular.",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Cobro CoDi",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
  themeColor: "#5F259F",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es-MX">
      <body className="min-h-[100dvh] bg-[#F3ECFF] text-[#1F1235] antialiased">
        <PwaRegistrar />
        <div className="bg-lavender-canvas relative mx-auto flex min-h-[100dvh] w-full max-w-md flex-col text-[#1F1235] shadow-xl shadow-purple-900/10 sm:border-x sm:border-[#DDD0FA]">
          <main className="flex-1 pb-24">{children}</main>
          <BottomNav />
        </div>
      </body>
    </html>
  );
}
