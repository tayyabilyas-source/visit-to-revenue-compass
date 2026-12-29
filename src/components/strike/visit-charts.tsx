import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { Visit } from "../../domain/model";
import { pretty } from "../../domain/rules";
import { Achievement, EmptyState, Segmented } from "./ui";
import { HighlightedBar, useChartAppearance } from "./chart-appearance";

export function VisitCharts({
  daily,
  target,
  completed,
}: {
  daily: { date: string; target: number; done: Visit[] }[];
  target: number;
  completed: number;
}) {
  const [view, setView] = useState("Bar");
  const paint = useChartAppearance();
  const data = daily.map((d) => ({
    date: pretty(d.date).slice(0, 6),
    Target: d.target,
    Completed: d.done.length,
  }));
  const tooltipStyle = {
    borderRadius: 12,
    border: "1px solid var(--border)",
    background: "var(--card)",
    color: "var(--foreground)",
    fontSize: 11,
  };
  const axes = [
    <CartesianGrid key="grid" vertical={false} stroke="var(--border)" strokeDasharray="3 5" />,
    <XAxis
      key="x"
      dataKey="date"
      axisLine={false}
      tickLine={false}
      tick={{ fill: "var(--muted-foreground)", fontSize: 10 }}
      minTickGap={18}
    />,
    <YAxis
      key="y"
      axisLine={false}
      tickLine={false}
      allowDecimals={false}
      width={32}
      tick={{ fill: "var(--muted-foreground)", fontSize: 10 }}
    />,
  ];
  return (
    <div className="visit-chart-stack">
      <section className="card performance-chart visit-overview" aria-label="Visit overview">
        <div className="section-heading">
          <div>
            <span className="eyebrow">VISIT OVERVIEW</span>
            <h2>Target vs completed</h2>
          </div>
          <Segmented
            options={["Bar", "Line"]}
            value={view}
            onChange={setView}
            label="Visit chart style"
          />
        </div>
        <div className="chart-legend">
          <span>
            <i className="legend-dot lavender" />
            Target
          </span>
          <span>
            <i className="legend-dot completed" />
            Completed
          </span>
          <span className="chart-legend-end">
            <Achievement actual={completed} base={target} /> of target
          </span>
        </div>
        <div
          className="chart-container visit-bar-chart"
          role="img"
          aria-label={`Daily target versus completed visits ${view.toLowerCase()} chart`}
        >
          {data.length ? (
            <ResponsiveContainer width="100%" height="100%">
              {view === "Bar" ? (
                <BarChart data={data} margin={{ top: 12, right: 8, bottom: 0, left: 0 }} barGap={5}>
                  {paint.definitions}
                  {axes}
                  <Tooltip
                    contentStyle={paint.tooltip}
                    cursor={{ fill: "var(--chart-hover, #db8b5511)" }}
                  />
                  <Bar
                    dataKey="Target"
                    fill={paint.target}
                    radius={[4, 4, 2, 2]}
                    maxBarSize={32}
                    activeBar={paint.dark ? <HighlightedBar /> : undefined}
                  />
                  <Bar
                    dataKey="Completed"
                    fill={paint.completed}
                    radius={[4, 4, 2, 2]}
                    maxBarSize={32}
                    activeBar={paint.dark ? <HighlightedBar /> : undefined}
                  />
                </BarChart>
              ) : (
                <LineChart data={data} margin={{ top: 12, right: 8, bottom: 0, left: 0 }}>
                  {axes}
                  <Tooltip contentStyle={tooltipStyle} />
                  <Line
                    type="monotone"
                    dataKey="Target"
                    stroke={paint.dark ? "#9b9f9a" : "var(--chart-1)"}
                    strokeWidth={2}
                    strokeDasharray="4 5"
                    dot={{ r: 2.5 }}
                    activeDot={{ r: 4 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="Completed"
                    stroke="#c94b00"
                    strokeWidth={2.5}
                    dot={{ r: 3 }}
                    activeDot={{ r: 5 }}
                  />
                </LineChart>
              )}
            </ResponsiveContainer>
          ) : (
            <EmptyState title="No days in this range." />
          )}
        </div>
        <div className="chart-bottom">
          <span>Completed visits count once per customer and date.</span>
          <Link to="/$page" params={{ page: "daily" }}>
            View full report <ArrowUpRight size={13} />
          </Link>
        </div>
      </section>
    </div>
  );
}
