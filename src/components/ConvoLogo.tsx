import { useId } from "react";
import { cn } from "@/lib/utils";

interface ConvoLogoProps {
  size?: number;
  variant?: "badge" | "mark" | "inverted";
  showWordmark?: boolean;
  wordmarkClassName?: string;
  className?: string;
}

const ConvoLogo = ({
  size = 32,
  variant = "badge",
  showWordmark = false,
  wordmarkClassName,
  className,
}: ConvoLogoProps) => {
  const uid = useId();
  const bgId = `convo-bg-${uid}`;
  const ribbonAId = `convo-ra-${uid}`;
  const ribbonBId = `convo-rb-${uid}`;

  const isInverted = variant === "inverted";
  const isMark = variant === "mark";

  const topFill = isInverted || isMark ? "#008f76" : `url(#${ribbonAId})`;
  const bottomFill = isInverted || isMark ? "#0ea5a0" : `url(#${ribbonBId})`;
  const sparkFill = isInverted || isMark ? "#25d366" : "#a7f3d0";

  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <svg
        xmlns="http://www.w3.org/2000/svg"
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        role="img"
        aria-label="Convo logo"
        className="shrink-0"
      >
        <defs>
          <linearGradient
            id={bgId}
            x1="6"
            y1="4"
            x2="58"
            y2="60"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#0ea5a0" />
            <stop offset="48%" stopColor="#008f76" />
            <stop offset="100%" stopColor="#065f5b" />
          </linearGradient>
          <linearGradient
            id={ribbonAId}
            x1="16"
            y1="14"
            x2="48"
            y2="34"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="100%" stopColor="#ccfbf1" />
          </linearGradient>
          <linearGradient
            id={ribbonBId}
            x1="16"
            y1="30"
            x2="48"
            y2="52"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#99f6e4" stopOpacity="0.92" />
            <stop offset="100%" stopColor="#ffffff" />
          </linearGradient>
        </defs>

        {!isMark && (
          <>
            <rect
              x="2"
              y="2"
              width="60"
              height="60"
              rx="17"
              fill={isInverted ? "#ffffff" : `url(#${bgId})`}
            />
            {!isInverted && (
              <rect
                x="2.75"
                y="2.75"
                width="58.5"
                height="58.5"
                rx="16.25"
                stroke="#ffffff"
                strokeOpacity="0.22"
                strokeWidth="1.5"
              />
            )}
          </>
        )}

        {/* Interlocking stylized "C" speech-wave ribbons */}
        <path
          d="M44.5 22.8A16.5 16.5 0 0 0 15.8 31.2c0 1.9 1.6 3.5 3.5 3.5h3.2c1.8 0 3.3-1.4 3.5-3.2a8.2 8.2 0 0 1 13.7-5.4c1.4 1.2 3.5 1.1 4.7-.3l.1-.1a3.4 3.4 0 0 0 0-4.9Z"
          fill={topFill}
        />
        <path
          d="M15.8 33.4A16.5 16.5 0 0 0 43.2 43.5l5.4 2.7a1.5 1.5 0 0 0 2.1-1.7l-1.4-5.2a3.3 3.3 0 0 0-5.4-1.6 8.2 8.2 0 0 1-13.9-4.5c-.2-1.8-1.7-3.2-3.5-3.2h-7.2c-1.9 0-3.5 1.5-3.5 3.4Z"
          fill={bottomFill}
        />

        {/* Live spark dot */}
        <circle cx="44.8" cy="31.5" r="3.4" fill={sparkFill} />
      </svg>

      {showWordmark && (
        <span
          className={cn(
            "text-lg font-bold tracking-tight text-foreground",
            wordmarkClassName
          )}
        >
          Convo
        </span>
      )}
    </span>
  );
};

export default ConvoLogo;
