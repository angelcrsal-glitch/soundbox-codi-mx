import type { Metadata, Viewport } from "next";
import { BottomNav } from "@/components/mobile/BottomNav";
import { PwaRegistrar } from "@/components/mobile/PwaRegistrar";
import { SplashIntro } from "@/components/mobile/SplashIntro";
import "./globals.css";

export const metadata: Metadata = {
  title: "Klin Soundbox — Bocina de cobro por voz para pagos con CoDi®",
  description:
    "Klin Soundbox: terminal Web App y bocina inteligente de cobro por voz, compatible con pagos CoDi® sin comisiones.",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: "/icons/icon.svg",
    apple: "/icons/icon.svg",
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Klin Soundbox",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
  themeColor: "#FFFFFF",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es-MX">
      <body className="min-h-[100dvh] bg-[#F7F8FA] text-[#0F172A] antialiased">
        <PwaRegistrar />
        <SplashIntro />
        <div className="bg-clip-canvas relative mx-auto flex min-h-[100dvh] w-full max-w-md flex-col text-[#0F172A] sm:border-x sm:border-[#EAECF0]">
          <main className="flex-1 pb-24">{children}</main>
          <BottomNav />
        </div>
      </body>
    </html>
  );
}
