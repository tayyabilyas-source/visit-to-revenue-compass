import type { CSSProperties } from "react";

function achievementTone(percentage: number | null) {
  return percentage === null
    ? "neutral"
    : percentage >= 100
      ? "complete"
      : percentage >= 80
        ? "strong"
        : percentage >= 50
          ? "progress"
          : "low";
}

export function AchievementRing({ percentage }: { percentage: number | null }) {
  const fill = percentage === null ? 0 : Math.min(100, Math.max(0, percentage));
  const label =
    percentage === null
      ? "No visit target assigned"
      : `${Math.round(percentage)}% of visit target completed`;
  return (
    <span
      className={"achievement-ring " + achievementTone(percentage)}
      role="img"
      aria-label={label}
      style={{ "--achievement-fill": 100 - fill } as CSSProperties}
    >
      <svg viewBox="0 0 44 44" aria-hidden="true">
        <circle
          className="achievement-track"
          cx="22"
          cy="22"
          r="18"
          fill="none"
          strokeWidth="3.5"
        />
        <circle
          className="achievement-fill"
          cx="22"
          cy="22"
          r="18"
          fill="none"
          strokeWidth="3.5"
          pathLength="100"
          strokeDasharray="100"
          opacity={fill > 0 ? 1 : 0}
          strokeLinecap="round"
          transform="rotate(-90 22 22)"
        />
      </svg>
      <span>{percentage === null ? "—" : `${Math.round(percentage)}%`}</span>
    </span>
  );
}
