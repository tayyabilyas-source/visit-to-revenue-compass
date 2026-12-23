import { useId } from "react";
import type { distribution } from "../../domain/dashboard";
const colors = [
  "#8fc4e9",
  "#171b1c",
  "#bc83df",
  "#e5e5e4",
  "#e9a18c",
  "#acdcd0",
  "#b4bee8",
  "#e9cc93",
];
export function BreakdownChart({
  title,
  rows,
  caption,
  onSelect,
}: {
  title: string;
  rows: ReturnType<typeof distribution>;
  caption: string;
  onSelect: (label: string) => void;
}) {
  const id = useId(),
    total = rows.reduce((s, r) => s + r.count, 0);
  let offset = -80;
  const visible = rows.filter((r) => r.count > 0);
  const point = (angle: number) => {
    const radians = (angle * Math.PI) / 180;
    return { x: 160 + 106 * Math.cos(radians), y: 160 + 106 * Math.sin(radians) };
  };
  const patternId = id.replace(/[^a-zA-Z0-9]/g, "");
  return (
    <section className="card breakdown">
      <div className="section-heading">
        <h2>{title}</h2>
        <span className="count-badge">{total}</span>
      </div>
      <div className="breakdown-body">
        <div className="distribution-chart">
          <svg viewBox="0 0 320 320" role="img" aria-labelledby={id}>
            <title id={id}>
              {title}:{" "}
              {rows.map((r) => `${r.label} ${r.count}, ${r.percentage.toFixed(1)}%`).join("; ")}
            </title>
            <defs>
              <pattern
                id={patternId + "-dark"}
                width="5"
                height="5"
                patternUnits="userSpaceOnUse"
                patternTransform="rotate(20)"
              >
                <rect width="5" height="5" fill="#171b1c" />
                <path d="M0 0V5" stroke="#777d7b" strokeWidth="1" opacity=".35" />
              </pattern>
              <pattern
                id={patternId + "-coral"}
                width="5"
                height="5"
                patternUnits="userSpaceOnUse"
                patternTransform="rotate(20)"
              >
                <rect width="5" height="5" fill="#fff9f4" />
                <path d="M0 0V5" stroke="#e9a18c" strokeWidth="2" />
              </pattern>
            </defs>
            {!total && (
              <circle
                cx="160"
                cy="160"
                r="106"
                fill="none"
                stroke="var(--border)"
                strokeWidth="44"
              />
            )}
            {rows.map((r, i) => {
              if (!r.count) return null;
              const paint =
                i % colors.length === 1
                  ? `url(#${patternId}-dark)`
                  : i % colors.length === 4
                    ? `url(#${patternId}-coral)`
                    : colors[i % colors.length];
              if (visible.length === 1)
                return (
                  <circle
                    key={r.label}
                    cx="160"
                    cy="160"
                    r="106"
                    fill="none"
                    stroke={paint}
                    strokeWidth="44"
                  />
                );
              const sweep = r.percentage * 3.6,
                gap = Math.min(5, sweep * 0.22),
                width = Math.min(44, (106 * (sweep - gap) * Math.PI) / 180),
                cap = (2 * Math.asin(width / 212) * 180) / Math.PI;
              const start = point(offset + gap / 2 + cap / 2),
                end = point(offset + sweep - gap / 2 - cap / 2),
                middle = point(offset + sweep / 2);
              offset += sweep;
              return sweep - gap - cap < 0.05 ? (
                <circle key={r.label} cx={middle.x} cy={middle.y} r={width / 2} fill={paint} />
              ) : (
                <path
                  key={r.label}
                  d={`M ${start.x} ${start.y} A 106 106 0 ${sweep - gap - cap > 180 ? 1 : 0} 1 ${end.x} ${end.y}`}
                  fill="none"
                  stroke={paint}
                  strokeWidth={width}
                  strokeLinecap="round"
                />
              );
            })}
            <text x="160" y="145" textAnchor="middle" fill="var(--muted-foreground)" fontSize="18">
              Total
            </text>
            <text
              x="160"
              y="174"
              textAnchor="middle"
              dominantBaseline="middle"
              fill="currentColor"
              fontSize="38"
              fontWeight="700"
            >
              {total}
            </text>
          </svg>
        </div>
        <div className="breakdown-legend">
          {rows.map((r, i) => (
            <button key={r.label} className="breakdown-item" onClick={() => onSelect(r.label)}>
              <span>
                <i className="legend-dot" style={{ background: colors[i % colors.length] }} />
                {r.label}
              </span>
              <strong>
                {r.count}
                <small>{r.percentage.toFixed(1)}%</small>
              </strong>
            </button>
          ))}
        </div>
      </div>
      <p className="distribution-caption">{caption}</p>
    </section>
  );
}
