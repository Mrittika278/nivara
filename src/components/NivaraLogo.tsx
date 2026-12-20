interface NivaraLogoProps {
  size?: number;
  variant?: "light" | "dark";
  showText?: boolean;
  subtitle?: string;
}

/**
 * Stylized monogram logo for NIVARA built around an interlocking,
 * ribbon-crafted letter "N" with an emerald-to-cyan-to-amber gradient
 * and a softly pulsing spark at its crest.
 */
export default function NivaraLogo({
  size = 42,
  variant = "light",
  showText = false,
  subtitle = "RESOURCE NETWORK",
}: NivaraLogoProps) {
  const isLight = variant === "light";
  const gradId = isLight ? "nivara-grad-light" : "nivara-grad-dark";

  return (
    <div className="group inline-flex items-center gap-3 select-none nivara-enter">
      <div
        className={`relative shrink-0 rounded-2xl flex items-center justify-center transition-transform duration-300 group-hover:scale-105 ${
          isLight
            ? "bg-gradient-to-br from-[#0b2a21] via-[#124234] to-[#0c3138] ring-1 ring-emerald-300/40 shadow-[0_8px_24px_rgba(16,185,129,0.35)]"
            : "bg-gradient-to-br from-[#0e3528] via-[#123c30] to-[#0f454d] ring-1 ring-emerald-400/35 shadow-[0_8px_22px_rgba(18,60,48,0.28)]"
        }`}
        style={{ width: size, height: size, padding: Math.round(size * 0.14) }}
      >
        <svg
          viewBox="0 0 40 40"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="w-full h-full"
          aria-hidden="true"
        >
          <defs>
            <linearGradient
              id={gradId}
              x1="6"
              y1="34"
              x2="34"
              y2="6"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="#34d399" />
              <stop offset="52%" stopColor="#38bdf8" />
              <stop offset="100%" stopColor="#fbbf24" />
            </linearGradient>
          </defs>

          {/* Left vertical pillar of stylized N */}
          <path
            d="M9.5 32.5V9.5C9.5 7.8 11.6 7.1 12.7 8.4L29.5 30.5"
            stroke={`url(#${gradId})`}
            strokeWidth="4.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Right vertical pillar sweeping up into crest */}
          <path
            d="M30.5 31.5V10.5"
            stroke="#d5f1df"
            strokeWidth="4"
            strokeLinecap="round"
          />

          {/* Warm rising beacon spark above right apex */}
          <circle
            cx="30.5"
            cy="6.8"
            r="2.6"
            fill="#fbbf24"
            className="nivara-spark"
          />
        </svg>
      </div>

      {showText && (
        <div className="leading-tight">
          <div
            className={`nivara-wordmark font-black tracking-[0.18em] text-xl ${
              isLight ? "nivara-wordmark-light" : "nivara-wordmark-dark"
            }`}
          >
            NIVARA
          </div>
          <div
            className={`text-[9px] font-semibold tracking-[0.22em] uppercase mt-0.5 ${
              isLight ? "text-[#b9e6c9]" : "text-[#4e6f5f]"
            }`}
          >
            {subtitle}
          </div>
        </div>
      )}
    </div>
  );
}
