import { useId } from "react";
import { Rectangle, type RectangleProps } from "recharts";
import { useStrike } from "./context";

export function useChartAppearance() {
  const { theme } = useStrike();
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  const dark = theme === "dark";
  return {
    dark,
    orange: dark ? `url(#${id}-orange)` : "var(--chart-1)",
    gray: dark ? `url(#${id}-gray)` : "#93c5f8",
    target: dark ? `url(#${id}-gray)` : "var(--chart-1)",
    completed: `url(#${id}-completed)`,
    tooltip: {
      background: "var(--popover)",
      border: "1px solid var(--border)",
      borderRadius: 12,
      boxShadow: "0 8px 24px rgb(0 0 0 / 20%)",
      color: "var(--foreground)",
      fontSize: 11,
      padding: "10px 12px",
    },
    definitions: (
      <defs>
        <linearGradient id={`${id}-completed`} x1="0" y1="0" x2="1" y2="0.466">
          <stop offset="0%" stopColor="#131313" />
          <stop offset="100%" stopColor="#c94b00" />
        </linearGradient>
        <linearGradient id={`${id}-orange`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ff6d28" />
          <stop offset="45%" stopColor="#ff9a68" />
          <stop offset="100%" stopColor="#fff0e4" />
        </linearGradient>
        <linearGradient id={`${id}-gray`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#555957" />
          <stop offset="50%" stopColor="#353837" />
          <stop offset="100%" stopColor="#242625" />
        </linearGradient>
      </defs>
    ),
  };
}

export function HighlightedBar(props: RectangleProps) {
  const { x = 0, y = 0, width = 0, height = 0 } = props;
  return (
    <g className="premium-active-bar">
      <Rectangle {...props} radius={[4, 4, 2, 2]} stroke="#ffc49f" strokeWidth={1} />
      {height > 0 && (
        <circle cx={x + width / 2} cy={y} r={4} fill="#ff873d" stroke="#fff1e4" strokeWidth={1.5} />
      )}
    </g>
  );
}
