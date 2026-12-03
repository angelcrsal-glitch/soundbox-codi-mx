"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Calculator, ClipboardList, Volume2 } from "lucide-react";

const NAV_ITEMS = [
  { href: "/caja", label: "Cobrar", icon: Calculator },
  { href: "/dueno", label: "Mis Ventas", icon: ClipboardList },
  { href: "/hardware", label: "Bocina", icon: Volume2 },
];

export function BottomNav() {
  const pathname = usePathname();

  if (pathname.startsWith("/pagar")) {
    return null;
  }

  return (
    <nav
      aria-label="Menú principal"
      className="fixed bottom-0 left-0 right-0 z-40 mx-auto max-w-md border-t-2 border-[#E4D9FC] bg-white/95 shadow-[0_-6px_20px_rgba(95,37,159,0.08)] backdrop-blur-md pb-[max(0.5rem,env(safe-area-inset-bottom))]"
    >
      <div className="grid grid-cols-3 gap-1.5 px-3 pt-2">
        {NAV_ITEMS.map((item) => {
          const active =
            pathname === item.href ||
            (item.href === "/caja" && pathname === "/");
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex min-h-[58px] flex-col items-center justify-center gap-1 rounded-2xl text-sm font-extrabold transition-all ${
                active
                  ? "bg-lavender-pill text-[#5F259F] ring-2 ring-[#A78BFA]/60"
                  : "text-[#5E4B7B] active:bg-[#F3EEFF]"
              }`}
            >
              <Icon className="h-6 w-6" strokeWidth={active ? 2.6 : 2} />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
