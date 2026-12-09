"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon3D, type Icon3DName } from "@/components/mobile/Icon3D";

const TABS: {
  href: string;
  label: string;
  icon: Icon3DName;
  center: boolean;
}[] = [
  { href: "/", label: "Inicio", icon: "home", center: false },
  { href: "/dueno", label: "Actividad", icon: "activity", center: false },
  { href: "/caja", label: "Cobrar", icon: "qr", center: true },
  { href: "/hardware", label: "Soundbox", icon: "soundbox", center: false },
  { href: "/configuracion", label: "Más", icon: "settings", center: false },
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
                  className={`relative flex h-11 w-11 items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-[#6366F1] via-[#4F46E5] to-[#312E81] shadow-md transition ${
                    active
                      ? "shadow-indigo-900/35 ring-2 ring-[#C7D2FE]"
                      : "shadow-indigo-700/25"
                  }`}
                >
                  <Icon3D name="qr" size={24} className="relative z-0" />
                  <span className="iphone-glass-cap pointer-events-none absolute inset-0 z-10 rounded-full" />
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
              className={`flex min-h-[54px] flex-1 flex-col items-center justify-center gap-1 rounded-2xl px-1.5 py-1.5 text-[10px] font-bold transition active:scale-95 ${
                active
                  ? "bg-[#F2F4F7] text-[#4F46E5]"
                  : "text-[#64748B] hover:text-[#0F172A]"
              }`}
            >
              <span
                className={`transition-all ${
                  active ? "scale-105 opacity-100" : "opacity-80"
                }`}
              >
                <Icon3D name={tab.icon} size={22} />
              </span>
              <span>{tab.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
