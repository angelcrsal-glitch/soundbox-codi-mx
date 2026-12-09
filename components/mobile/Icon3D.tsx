"use client";

import { useId } from "react";

export type Icon3DName =
  | "qr"
  | "activity"
  | "soundbox"
  | "settings"
  | "home"
  | "savings"
  | "user"
  | "bank"
  | "store"
  | "team"
  | "device"
  | "lock"
  | "shield"
  | "receipt"
  | "support"
  | "phone";

interface Icon3DProps {
  name: Icon3DName;
  size?: number;
  className?: string;
}

export function Icon3D({ name, size = 28, className = "" }: Icon3DProps) {
  const uid = useId().replace(/:/g, "");
  const p = (key: string) => `${uid}_${key}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      className={`shrink-0 drop-shadow-[0_3px_5px_rgba(15,23,42,0.14)] ${className}`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={p("indigo")} x1="6" y1="4" x2="42" y2="44" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#818CF8" />
          <stop offset="55%" stopColor="#4F46E5" />
          <stop offset="100%" stopColor="#312E81" />
        </linearGradient>
        <linearGradient id={p("indigoSoft")} x1="8" y1="6" x2="40" y2="42" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#EEF2FF" />
          <stop offset="100%" stopColor="#C7D2FE" />
        </linearGradient>
        <linearGradient id={p("emerald")} x1="8" y1="6" x2="40" y2="42" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#6EE7B7" />
          <stop offset="55%" stopColor="#10B981" />
          <stop offset="100%" stopColor="#047857" />
        </linearGradient>
        <linearGradient id={p("slate")} x1="8" y1="6" x2="40" y2="42" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#E2E8F0" />
          <stop offset="55%" stopColor="#94A3B8" />
          <stop offset="100%" stopColor="#475569" />
        </linearGradient>
        <linearGradient id={p("obsidian")} x1="8" y1="6" x2="40" y2="42" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#475569" />
          <stop offset="100%" stopColor="#0F172A" />
        </linearGradient>
        <linearGradient id={p("amber")} x1="8" y1="6" x2="40" y2="42" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FDE68A" />
          <stop offset="55%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#B45309" />
        </linearGradient>
        <linearGradient id={p("gloss")} x1="24" y1="4" x2="24" y2="24" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.72" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>
      </defs>

      {name === "qr" && (
        <>
          <rect x="6" y="6" width="36" height="36" rx="11" fill={`url(#${p("indigo")})`} />
          <path d="M9 14C9 9.5 13 7 18 7H30C35 7 39 9.5 39 14V18H9V14Z" fill={`url(#${p("gloss")})`} />
          <rect x="12" y="12" width="10" height="10" rx="3" fill="#FFFFFF" />
          <rect x="15" y="15" width="4" height="4" rx="1" fill="#4F46E5" />
          <rect x="26" y="12" width="10" height="10" rx="3" fill="#FFFFFF" />
          <rect x="29" y="15" width="4" height="4" rx="1" fill="#4F46E5" />
          <rect x="12" y="26" width="10" height="10" rx="3" fill="#FFFFFF" />
          <rect x="15" y="29" width="4" height="4" rx="1" fill="#4F46E5" />
          <rect x="26" y="26" width="10" height="10" rx="3.5" fill={`url(#${p("emerald")})`} />
          <circle cx="31" cy="31" r="2" fill="#FFFFFF" />
        </>
      )}

      {name === "home" && (
        <>
          <path
            d="M8 21.5L22.2 9.4C23.2 8.5 24.8 8.5 25.8 9.4L40 21.5V36C40 38.8 37.8 41 35 41H13C10.2 41 8 38.8 8 36V21.5Z"
            fill={`url(#${p("indigoSoft")})`}
          />
          <path
            d="M6 21.5L21.8 8.2C23.1 7.1 24.9 7.1 26.2 8.2L42 21.5C43.1 22.4 42.4 24.2 41 24.2H7C5.6 24.2 4.9 22.4 6 21.5Z"
            fill={`url(#${p("indigo")})`}
          />
          <rect x="19" y="27" width="10" height="14" rx="4" fill={`url(#${p("indigo")})`} />
          <circle cx="26.5" cy="34" r="1.2" fill="#FFFFFF" />
        </>
      )}

      {name === "activity" && (
        <>
          <rect x="7" y="17" width="9" height="23" rx="4.5" fill={`url(#${p("indigoSoft")})`} />
          <rect x="19.5" y="11" width="9" height="29" rx="4.5" fill={`url(#${p("indigo")})`} />
          <rect x="32" y="6" width="9" height="34" rx="4.5" fill={`url(#${p("emerald")})`} />
          <ellipse cx="24" cy="14" rx="3" ry="1.5" fill="#FFFFFF" fillOpacity="0.5" />
          <ellipse cx="36.5" cy="9" rx="3" ry="1.5" fill="#FFFFFF" fillOpacity="0.6" />
        </>
      )}

      {name === "soundbox" && (
        <>
          <rect x="6" y="11" width="24" height="28" rx="7" fill={`url(#${p("emerald")})`} />
          <path d="M9 16C9 13 11 12 14 12H22C25 12 27 13 27 16V20H9V16Z" fill={`url(#${p("gloss")})`} />
          <circle cx="18" cy="23" r="6.5" fill="#FFFFFF" fillOpacity="0.92" />
          <circle cx="18" cy="23" r="3" fill="#047857" />
          <rect x="13" y="32.5" width="10" height="2.6" rx="1.3" fill="#D1FAE5" />
          <path d="M34 18C37 21.5 37 28.5 34 32" stroke={`url(#${p("indigo")})`} strokeWidth="3.8" strokeLinecap="round" />
          <path d="M39 14C43.5 19.5 43.5 30.5 39 36" stroke={`url(#${p("indigo")})`} strokeWidth="3.8" strokeLinecap="round" strokeOpacity="0.7" />
        </>
      )}

      {name === "settings" && (
        <>
          <circle cx="24" cy="24" r="16" fill={`url(#${p("slate")})`} />
          <path
            d="M24 6L27.2 10.2L32.4 9.2L33.2 14.4L38.4 15.6L36.8 20.6L41 24L36.8 27.4L38.4 32.4L33.2 33.6L32.4 38.8L27.2 37.8L24 42L20.8 37.8L15.6 38.8L14.8 33.6L9.6 32.4L11.2 27.4L7 24L11.2 20.6L9.6 15.6L14.8 14.4L15.6 9.2L20.8 10.2L24 6Z"
            fill={`url(#${p("obsidian")})`}
          />
          <circle cx="24" cy="24" r="9" fill={`url(#${p("indigoSoft")})`} />
          <circle cx="24" cy="24" r="4.5" fill={`url(#${p("indigo")})`} />
        </>
      )}

      {name === "savings" && (
        <>
          <circle cx="24" cy="25" r="16" fill={`url(#${p("emerald")})`} />
          <circle cx="24" cy="25" r="12" stroke="#D1FAE5" strokeWidth="1.5" strokeOpacity="0.6" />
          <ellipse cx="24" cy="15" rx="9" ry="4" fill={`url(#${p("gloss")})`} />
          <path
            d="M24 17V33M28 20.5C28 18.8 26.2 17.8 24 17.8C21.8 17.8 20 18.8 20 20.5C20 22.3 21.8 23.2 24 23.8C26.2 24.4 28 25.3 28 27.2C28 29 26.2 30.2 24 30.2C21.8 30.2 20 29 20 27.2"
            stroke="#FFFFFF"
            strokeWidth="2.8"
            strokeLinecap="round"
          />
        </>
      )}

      {name === "user" && (
        <>
          <circle cx="24" cy="15" r="8" fill={`url(#${p("indigo")})`} />
          <circle cx="22" cy="13" r="3" fill={`url(#${p("gloss")})`} />
          <path
            d="M10 38C10 30.5 16.2 25.5 24 25.5C31.8 25.5 38 30.5 38 38C38 39.7 36.7 41 35 41H13C11.3 41 10 39.7 10 38Z"
            fill={`url(#${p("indigo")})`}
          />
        </>
      )}

      {name === "bank" && (
        <>
          <path d="M7 18L24 7L41 18H7Z" fill={`url(#${p("indigo")})`} />
          <rect x="9" y="18" width="30" height="4" rx="2" fill={`url(#${p("indigoSoft")})`} />
          <rect x="12" y="23" width="5" height="12" rx="2" fill={`url(#${p("slate")})`} />
          <rect x="21.5" y="23" width="5" height="12" rx="2" fill={`url(#${p("slate")})`} />
          <rect x="31" y="23" width="5" height="12" rx="2" fill={`url(#${p("slate")})`} />
          <rect x="7" y="36" width="34" height="5" rx="2.5" fill={`url(#${p("obsidian")})`} />
        </>
      )}

      {name === "store" && (
        <>
          <rect x="10" y="18" width="28" height="22" rx="5" fill={`url(#${p("indigoSoft")})`} />
          <path d="M7 12C7 9.8 8.8 8 11 8H37C39.2 8 41 9.8 41 12V19C41 21.2 39.2 23 37 23H11C8.8 23 7 21.2 7 19V12Z" fill={`url(#${p("indigo")})`} />
          <rect x="18" y="27" width="12" height="13" rx="3" fill={`url(#${p("emerald")})`} />
          <path d="M11 10H37V14H11V10Z" fill={`url(#${p("gloss")})`} />
        </>
      )}

      {name === "team" && (
        <>
          <circle cx="31" cy="17" r="6" fill={`url(#${p("slate")})`} />
          <path d="M23 36C23 30.8 26.8 27 32 27C37.2 27 41 30.8 41 36V38H23V36Z" fill={`url(#${p("slate")})`} />
          <circle cx="18" cy="15" r="7" fill={`url(#${p("indigo")})`} />
          <path d="M7 37C7 30.5 11.8 26 18 26C24.2 26 29 30.5 29 37V39C29 40.1 28.1 41 27 41H9C7.9 41 7 40.1 7 39V37Z" fill={`url(#${p("indigo")})`} />
        </>
      )}

      {name === "device" && (
        <>
          <rect x="8" y="10" width="26" height="28" rx="6" fill={`url(#${p("indigo")})`} />
          <rect x="12" y="14" width="18" height="14" rx="3" fill="#FFFFFF" fillOpacity="0.92" />
          <circle cx="21" cy="33" r="2.2" fill="#C7D2FE" />
          <rect x="26" y="18" width="14" height="22" rx="4.5" fill={`url(#${p("emerald")})`} />
          <circle cx="33" cy="29" r="3.5" fill="#FFFFFF" />
        </>
      )}

      {name === "lock" && (
        <>
          <path
            d="M16 21V15.5C16 11.1 19.6 7.5 24 7.5C28.4 7.5 32 11.1 32 15.5V21"
            stroke={`url(#${p("slate")})`}
            strokeWidth="4.5"
            strokeLinecap="round"
          />
          <rect x="10" y="20" width="28" height="21" rx="7" fill={`url(#${p("amber")})`} />
          <rect x="12" y="21" width="24" height="7" rx="4" fill={`url(#${p("gloss")})`} />
          <circle cx="24" cy="29.5" r="3" fill="#FFFFFF" />
          <rect x="22.8" y="30" width="2.4" height="5.5" rx="1.2" fill="#FFFFFF" />
        </>
      )}

      {name === "shield" && (
        <>
          <path
            d="M24 6L39 12V23C39 32.5 32.5 39.8 24 42.5C15.5 39.8 9 32.5 9 23V12L24 6Z"
            fill={`url(#${p("emerald")})`}
          />
          <path
            d="M24 7L38 12.6V20C30 22 18 22 10 20V12.6L24 7Z"
            fill={`url(#${p("gloss")})`}
          />
          <path
            d="M17.5 24.5L22 29L31 19.5"
            stroke="#FFFFFF"
            strokeWidth="3.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      )}

      {name === "receipt" && (
        <>
          <path
            d="M11 8C11 6.3 12.3 5 14 5H34C35.7 5 37 6.3 37 8V41L32.5 38L28 41L24 38L20 41L15.5 38L11 41V8Z"
            fill={`url(#${p("indigoSoft")})`}
          />
          <rect x="16" y="13" width="16" height="3.5" rx="1.75" fill={`url(#${p("indigo")})`} />
          <rect x="16" y="20" width="12" height="3.2" rx="1.6" fill="#6366F1" fillOpacity="0.65" />
          <rect x="16" y="27" width="14" height="3.2" rx="1.6" fill={`url(#${p("emerald")})`} />
        </>
      )}

      {name === "support" && (
        <>
          <path
            d="M11 26V22C11 14.8 16.8 9 24 9C31.2 9 37 14.8 37 22V26"
            stroke={`url(#${p("indigo")})`}
            strokeWidth="4.2"
            strokeLinecap="round"
          />
          <rect x="8" y="22" width="7" height="12" rx="3.5" fill={`url(#${p("indigo")})`} />
          <rect x="33" y="22" width="7" height="12" rx="3.5" fill={`url(#${p("indigo")})`} />
          <path d="M36 32C36 37 32 39.5 26 39.5" stroke={`url(#${p("emerald")})`} strokeWidth="3.2" strokeLinecap="round" />
          <circle cx="24" cy="39.5" r="2.8" fill={`url(#${p("emerald")})`} />
        </>
      )}

      {name === "phone" && (
        <>
          <rect x="13" y="5" width="22" height="38" rx="6.5" fill={`url(#${p("obsidian")})`} />
          <rect x="16" y="9" width="16" height="27" rx="3.5" fill={`url(#${p("emerald")})`} />
          <rect x="16" y="9" width="16" height="12" rx="3.5" fill={`url(#${p("gloss")})`} />
          <path
            d="M20 22.5L23 25.5L28.5 19.5"
            stroke="#FFFFFF"
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="24" cy="39" r="1.6" fill="#94A3B8" />
        </>
      )}
    </svg>
  );
}
