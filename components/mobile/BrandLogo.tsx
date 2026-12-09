interface BrandLogoProps {
  size?: "xs" | "sm" | "md";
  showWordmark?: boolean;
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<BrandLogoProps["size"]>, string> = {
  xs: "h-5 w-5 rounded-[6px] p-[2.5px]",
  sm: "h-6 w-6 rounded-[7px] p-[3px]",
  md: "h-8 w-8 rounded-[9px] p-[4px]",
};

export function BrandLogo({
  size = "xs",
  showWordmark = false,
  className = "",
}: BrandLogoProps) {
  return (
    <span className={`inline-flex items-center gap-1.5 ${className}`}>
      <span
        aria-hidden="true"
        className={`relative inline-flex shrink-0 items-center justify-center overflow-hidden bg-gradient-to-br from-[#6366F1] via-[#4F46E5] to-[#312E81] shadow-[0_6px_14px_rgba(79,70,229,0.34)] ${SIZE_CLASSES[size]}`}
      >
        <svg
          viewBox="0 0 120 120"
          fill="none"
          className="relative z-0 h-full w-full"
        >
          <rect x="14" y="24" width="50" height="68" rx="11" fill="#FFFFFF" />
          <rect
            x="23"
            y="33"
            width="14"
            height="14"
            rx="4"
            stroke="#3730A3"
            strokeWidth="3.5"
          />
          <rect x="43" y="33" width="12" height="14" rx="4" fill="#EEF2FF" />
          <rect x="23" y="53" width="14" height="14" rx="4" fill="#EEF2FF" />
          <rect x="43" y="53" width="12" height="14" rx="4" fill="#10B981" />
          <rect x="29" y="75" width="20" height="4.5" rx="2.25" fill="#C7D2FE" />
          <path
            d="M75 44C82 52 82 66 75 74"
            stroke="#FFFFFF"
            strokeWidth="6.5"
            strokeLinecap="round"
          />
          <path
            d="M87 34C98 47 98 71 87 84"
            stroke="#C7D2FE"
            strokeWidth="6.5"
            strokeLinecap="round"
          />
          <circle cx="96" cy="24" r="6.5" fill="#10B981" />
        </svg>

        {/* Capa Liquid Glass estilo iPhone encima del logo */}
        <span className="iphone-glass-cap pointer-events-none absolute inset-0 z-10 rounded-[inherit]" />
        <span className="pointer-events-none absolute inset-x-0 top-0 z-20 h-[48%] rounded-t-[inherit] bg-gradient-to-b from-white/55 via-white/15 to-transparent" />
      </span>
      {showWordmark && (
        <span className="text-xs font-extrabold tracking-tight text-[#0F172A]">
          soundbox
        </span>
      )}
    </span>
  );
}
