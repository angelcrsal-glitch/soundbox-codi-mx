"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, QrCode, ReceiptText, Volume2 } from "lucide-react";

const TABS = [
  { href: "/", label: "Inicio", icon: Home, primary: false },
  { href: "/caja", label: "Cobrar", icon: QrCode, primary: true },
  { href: "/dueno", label: "Ventas", icon: ReceiptText, primary: false },
  { href: "/hardware", label: "Bocina", icon: Volume2, primary: false },
];

export function BottomNav() {
  const pathname = usePathname();

  if (pathname.startsWith("/pagar")) {
    return null;
  }

  return (
    <nav
      aria-label="Navegación principal"
      className="pointer-events-none fixed inset-x-0 bottom-0 z-40 mx-auto max-w-md px-4 pb-[max(0.85rem,env(safe-area-inset-bottom))]"
    >
      <div className="pointer-events-auto flex items-center justify-between gap-1 rounded-full border border-[#ECEEF2] bg-white/95 px-2.5 py-1.5 shadow-[0_10px_30px_rgba(17,24,39,0.10)] backdrop-blur-md">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const active =
            tab.href === "/" ? pathname === "/" : pathname.startsWith(tab.href);

          if (tab.primary) {
            return (
              <Link
                key={tab.href}
                href={tab.href}
                className={`flex min-h-[46px] flex-1 items-center justify-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-extrabold transition active:scale-95 ${
                  active
                    ? "bg-purple-cta text-white shadow-md shadow-purple-700/25"
                    : "bg-[#5F259F] text-white shadow-sm shadow-purple-700/20"
                }`}
              >
                <Icon className="h-4 w-4 stroke-[2.4]" />
                <span>{tab.label}</span>
              </Link>
            );
          }

          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={`flex min-h-[46px] flex-1 flex-col items-center justify-center gap-0.5 rounded-full px-2 py-1.5 text-[11px] font-bold transition active:scale-95 ${
                active
                  ? "bg-[#F5F3FF] text-[#5F259F]"
                  : "text-[#6B7280] hover:text-[#111827]"
              }`}
            >
              <Icon
                className={`h-[18px] w-[18px] ${
                  active ? "stroke-[2.5]" : "stroke-[1.9]"
                }`}
              />
              <span>{tab.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
