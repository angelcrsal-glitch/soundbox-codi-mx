"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CircleDollarSign,
  Home,
  Menu,
  QrCode,
  Volume2,
} from "lucide-react";

const TABS = [
  { href: "/", label: "Inicio", icon: Home, center: false },
  { href: "/dueno", label: "Actividad", icon: CircleDollarSign, center: false },
  { href: "/caja", label: "Cobrar", icon: QrCode, center: true },
  { href: "/hardware", label: "Soundbox", icon: Volume2, center: false },
  { href: "/configuracion", label: "Más", icon: Menu, center: false },
];

export function BottomNav() {
  const pathname = usePathname();

  if (pathname.startsWith("/pagar")) {
    return null;
  }

  return (
    <nav
      aria-label="Navegación principal"
      className="pointer-events-none fixed inset-x-0 bottom-0 z-40 mx-auto max-w-md px-3.5 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
    >
      <div className="pointer-events-auto flex items-center justify-between gap-1 rounded-[28px] border border-[#EAECF0] bg-white/95 px-2 py-1.5 shadow-[0_12px_32px_rgba(15,23,42,0.10)] backdrop-blur-md">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const active =
            tab.href === "/" ? pathname === "/" : pathname.startsWith(tab.href);

          if (tab.center) {
            return (
              <Link
                key={tab.href}
                href={tab.href}
                className="flex flex-1 flex-col items-center justify-center gap-0.5 py-0.5 transition active:scale-95"
              >
                <span
                  className={`flex h-10 w-10 items-center justify-center rounded-full text-white shadow-md transition ${
                    active
                      ? "bg-[#3730A3] shadow-indigo-900/30 ring-2 ring-[#C7D2FE]"
                      : "bg-brand-cta shadow-indigo-700/25"
                  }`}
                >
                  <Icon className="h-5 w-5 stroke-[2.3]" />
                </span>
                <span
                  className={`text-[10px] font-extrabold ${
                    active ? "text-[#4F46E5]" : "text-[#0F172A]"
                  }`}
                >
                  {tab.label}
                </span>
              </Link>
            );
          }

          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={`flex min-h-[52px] flex-1 flex-col items-center justify-center gap-1 rounded-2xl px-1.5 py-1.5 text-[10px] font-bold transition active:scale-95 ${
                active
                  ? "bg-[#F2F4F7] text-[#4F46E5]"
                  : "text-[#64748B] hover:text-[#0F172A]"
              }`}
            >
              <Icon
                className={`h-[19px] w-[19px] ${
                  active ? "stroke-[2.4]" : "stroke-[1.9]"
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
