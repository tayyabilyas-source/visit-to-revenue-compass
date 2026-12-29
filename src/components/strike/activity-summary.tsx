import { ReferenceLink } from "./references";
import { HighlightedBar, useChartAppearance } from "./chart-appearance";
import { useState, type ReactNode } from "react";
import {
  BarChart,
  Bar,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
import { useStrike } from "./context";
import { activitySummary } from "../../domain/dashboard";
import { customer, fmt, pretty, who } from "../../domain/rules";
import type { Visit } from "../../domain/model";
import { DataTable, Modal, Segmented, StatusTag } from "./ui";
const compact = (n: number) =>
  n.toLocaleString("en-US", { notation: "compact", maximumFractionDigits: 2 });
export function ActivitySummary({ visits }: { visits: Visit[] }) {
  const paint = useChartAppearance();
  const { db } = useStrike(),
    [view, setView] = useState("Table"),
    [modal, setModal] = useState<ReactNode>(null),
    rows = activitySummary(db, visits);
  const details = (label: string, records: Visit[]) =>
    setModal(
      <Modal title={label + " activities"} onClose={() => setModal(null)} large>
        <div className="wide">
          <DataTable
            headers={["Date", "Customer", "Person", "Purpose", "Status"]}
            rows={records.map((v) => [
              pretty(v.date),
              <ReferenceLink id={v.customer} onNavigate={() => setModal(null)} />,
              who(db, v.owner),
              v.purpose,
              <StatusTag status={v.status} />,
            ])}
          />
        </div>
      </Modal>,
    );
  return (
    <section className="card agent-activity" aria-label="Your activities">
      <div className="section-heading">
        <div>
          <span className="eyebrow">YOUR ACTIVITIES</span>
          <h2>Activity summary</h2>
        </div>
        <Segmented
          options={["Table", "Chart"]}
          value={view}
          onChange={setView}
          label="Activity view"
        />
      </div>
      <p className="activity-caption">Completed physical visits · Applied filters · PKR</p>
      {view === "Chart" && (
        <div className="activity-chart">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={rows} margin={{ left: -10, right: 5, bottom: 15 }}>
              {paint.definitions}
              <CartesianGrid stroke="var(--border)" vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tickFormatter={compact}
                tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                contentStyle={paint.tooltip}
                formatter={(v: number, name: string) => ["PKR " + fmt(v), name]}
              />
              <Legend wrapperStyle={{ fontSize: 10 }} />
              <Bar
                name="TPR"
                dataKey="potential"
                fill={paint.orange}
                radius={[4, 4, 2, 2]}
                activeBar={paint.dark ? <HighlightedBar /> : undefined}
              />
              <Bar
                name="TCR"
                dataKey="committed"
                fill={paint.gray}
                radius={[4, 4, 2, 2]}
                activeBar={paint.dark ? <HighlightedBar /> : undefined}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
      <table className="activity-summary-table">
        <thead>
          <tr>
            <th>Activities</th>
            <th>Activity Count</th>
            <th>
              <abbr title="Total Potential Revenue">TPR</abbr>
            </th>
            <th>
              <abbr title="Expected/Committed Revenue">TCR</abbr>
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.label}>
              <td>{r.label}</td>
              <td>
                {r.count ? (
                  <button
                    className="text-link"
                    aria-label={`${r.label}: ${r.count} activities`}
                    onClick={() => details(r.label, r.visits)}
                  >
                    {r.count}
                  </button>
                ) : (
                  0
                )}
              </td>
              <td title={"PKR " + fmt(r.potential)}>{compact(r.potential)}</td>
              <td title={"PKR " + fmt(r.committed)}>{compact(r.committed)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="activity-note">
        TPR: total potential · TCR: expected/committed revenue. Each customer’s revenue counts once
        per activity type.
      </p>
      {modal}
    </section>
  );
}
