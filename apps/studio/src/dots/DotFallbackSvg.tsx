import type { DotSilhouette } from "./types";

interface DotFallbackSvgProps {
  readonly silhouette: DotSilhouette;
  readonly accentHex: string;
  readonly size: number;
}

function renderShape(silhouette: DotSilhouette, fill: string) {
  switch (silhouette) {
    case "sphere":
      return <circle cx="32" cy="32" r="24" fill={fill} />;
    case "squircle":
      return <rect x="10" y="10" width="44" height="44" rx="14" fill={fill} />;
    case "triangle":
      return <path d="M32 8 L55 49 Q56 54 50 54 L14 54 Q8 54 9 49 Z" fill={fill} />;
    case "cylinder":
      return (
        <g fill={fill}>
          <rect x="14" y="11" width="36" height="14" rx="7" />
          <rect x="14" y="25" width="36" height="14" rx="7" />
          <rect x="14" y="39" width="36" height="14" rx="7" />
        </g>
      );
    case "capsule":
      return <rect x="16" y="8" width="32" height="48" rx="16" fill={fill} />;
    case "cloud":
      return (
        <path
          d="M18 46 H46 A10 10 0 0 0 47 26 A13 13 0 0 0 22 23 A11 11 0 0 0 18 46 Z"
          fill={fill}
        />
      );
    case "hexagon":
      return <polygon points="32,8 53,20 53,44 32,56 11,44 11,20" fill={fill} />;
    case "shield":
      return <path d="M32 8 L52 15 V32 C52 44 43 52 32 56 C21 52 12 44 12 32 V15 Z" fill={fill} />;
    case "star":
      return (
        <path
          d="M32 8 L39 22 L54 24 L43 35 L46 51 L32 43 L18 51 L21 35 L10 24 L25 22 Z"
          fill={fill}
        />
      );
    case "rocket":
      return <path d="M32 8 C43 14 48 26 48 44 L32 54 L16 44 C16 26 21 14 32 8 Z" fill={fill} />;
    case "book":
      return <rect x="12" y="10" width="40" height="44" rx="8" fill={fill} />;
    case "teardrop":
      return <path d="M32 8 C44 22 50 32 50 40 A18 18 0 1 1 14 40 C14 32 20 22 32 8 Z" fill={fill} />;
    case "owl":
      return <circle cx="32" cy="34" r="22" fill={fill} />;
  }
}

export function DotFallbackSvg({ silhouette, accentHex, size }: DotFallbackSvgProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      aria-hidden="true"
      data-testid="dot-fallback-svg"
      className="select-none"
    >
      {renderShape(silhouette, accentHex)}
      <circle cx="24" cy="32" r="3.4" fill="#090a0f" />
      <circle cx="40" cy="32" r="3.4" fill="#090a0f" />
      <circle cx="25.2" cy="30.8" r="1.1" fill="#ffffff" />
      <circle cx="41.2" cy="30.8" r="1.1" fill="#ffffff" />
    </svg>
  );
}
