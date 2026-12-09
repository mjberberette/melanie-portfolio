import type { AssetKind } from "@/lib/types";

/** Line icons for the brand-asset tiles. One shape per collection type. */
export function AssetMark({ kind }: { kind: AssetKind }) {
  const common = { viewBox: "0 0 48 48", fill: "none", stroke: "currentColor", strokeWidth: 1.5, "aria-hidden": true as const };
  switch (kind) {
    case "logo":
      return (
        <svg {...common} className="size-10">
          <path d="M24 6 40 24 24 42 8 24Z" />
          <path d="M24 16 32 24 24 32 16 24Z" />
        </svg>
      );
    case "palette":
      return (
        <svg {...common} className="size-10">
          {[10, 18, 26, 34, 42].map((cx, i) => (
            <circle key={cx} cx={cx} cy={24} r={i === 2 ? 4.5 : 3.2} fill="currentColor" stroke="none" opacity={0.35 + i * 0.12} />
          ))}
        </svg>
      );
    case "typography":
      return (
        <svg {...common} className="size-10">
          <text x="24" y="31" textAnchor="middle" fill="currentColor" stroke="none" fontSize="20" fontFamily="var(--font-display), serif">
            Aa
          </text>
        </svg>
      );
    case "guidelines":
      return (
        <svg {...common} className="size-10">
          <path d="M14 10h14l8 8v20H14Z" />
          <path d="M28 10v8h8M18 26h12M18 32h8" />
        </svg>
      );
    case "social":
      return (
        <svg {...common} className="size-10">
          <rect x="10" y="12" width="28" height="24" rx="3" />
          <circle cx="19" cy="21" r="2.2" fill="currentColor" stroke="none" />
          <path d="m14 32 8-7 5 4 4-3 7 6" />
        </svg>
      );
    case "kit":
      return (
        <svg {...common} className="size-10">
          <path d="M10 18h10l3 4h15v16H10Z" />
          <path d="M10 22h28" />
        </svg>
      );
    default:
      return (
        <svg {...common} className="size-10">
          <path d="M16 8h12l8 8v24H16Z" />
          <path d="M28 8v8h8" />
        </svg>
      );
  }
}
