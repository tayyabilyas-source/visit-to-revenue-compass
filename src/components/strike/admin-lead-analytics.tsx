import { useState } from "react";
import { HighlightedBar, useChartAppearance } from "./chart-appearance";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
import type { Lead, LeadFilters } from "../../domain/model";
import { leadAnalytics, analyticsVisits } from "../../domain/lead-analytics";
import { activitySummary } from "../../domain/dashboard";
import { days, fmt, metrics, staffScope } from "../../domain/rules";
import { useStrike } from "./context";
import { DataTable, Notice, Segmented, StatCard } from "./ui";
type GroupRow = { label: string; count: number; tpr: number; tcr: number; aging?: number | null };
const money = (v: number | null) => (v === null ? "Not Available" : "PKR " + fmt(v));
function AnalyticsGroup({
  title,
  rows,
  aging = false,
}: {
  title: string;
  rows: GroupRow[];
  aging?: boolean;
}) {
  const [view, setView] = useState("Table");
  const paint = useChartAppearance();
  return (
    <section className="card analytics-group">
      <div className="section-heading">
        <h2>{title}</h2>
        <Segmented
          options={["Table", "Chart"]}
          value={view}
          onChange={setView}
          label={title + " view"}
        />
      </div>
      {view === "Chart" && (
        <div className="analytics-chart">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={rows} margin={{ left: 0, right: 10, bottom: 30 }}>
              {paint.definitions}
              <CartesianGrid stroke="var(--border)" vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
                angle={-20}
                textAnchor="end"
                interval={0}
              />
              <YAxis
                tickFormatter={(v) => Number(v).toLocaleString("en-US", { notation: "compact" })}
                tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
              />
              <Tooltip contentStyle={paint.tooltip} formatter={(v: number) => money(v)} />
              <Legend />
              <Bar
                name="TPR"
                dataKey="tpr"
                fill={paint.orange}
                radius={[4, 4, 2, 2]}
                activeBar={paint.dark ? <HighlightedBar /> : undefined}
              />
              <Bar
                name="TCR"
                dataKey="tcr"
                fill={paint.gray}
                radius={[4, 4, 2, 2]}
                activeBar={paint.dark ? <HighlightedBar /> : undefined}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
      <DataTable
        headers={[
          title,
          title === "Activities" ? "Activity Count" : "Customer Count",
          "TPR",
          "TCR",
          ...(aging ? ["Avg Opportunity Aging (Days)"] : []),
        ]}
        rows={rows.map((r) => [
          r.label,
          r.count,
          fmt(r.tpr),
          fmt(r.tcr),
          ...(aging ? [r.aging == null ? "Not Available" : r.aging.toFixed(1)] : []),
        ])}
      />
    </section>
  );
}
export function AdminLeadAnalytics({
  leads,
  scope,
}: {
  leads: Lead[];
  scope: Partial<LeadFilters>;
}) {
  const paint = useChartAppearance();
  const { db, role } = useStrike(),
    a = leadAnalytics(db, leads),
    [view, setView] = useState("Table"),
    activities = activitySummary(db, analyticsVisits(db, scope, role)).map((r) => ({
      label: r.label,
      count: r.count,
      tpr: r.potential,
      tcr: r.committed,
    }));
  const when = (s: string | null) =>
    s
      ? new Date(s).toLocaleString("en-GB", {
          timeZone: "Asia/Karachi",
          dateStyle: "medium",
          timeStyle: "short",
        })
      : "Not Available";
  return (
    <div className="admin-lead-analytics">
      <div className="stats-grid three-stats">
        <StatCard
          label="Total Won"
          value={leads.filter((lead) => lead.stage === "Won").length}
          subtitle="Won leads · Current scope"
          color="lavender"
        />
        <StatCard
          label="Total TPR"
          value={money(a.tpr)}
          subtitle="Total Potential Revenue"
          color="sky"
        />
        <StatCard
          label="Total TCR"
          value={money(a.tcr)}
          subtitle="Expected / Committed Revenue"
          color="mint"
        />
      </div>
      <div className="analytics-dates">
        <section className="card">
          <span className="eyebrow">NEW LEAD GENERATED</span>
          <h3>{when(a.newest)}</h3>
        </section>
        <section className="card">
          <span className="eyebrow">LAST ACTIVITY</span>
          <h3>{when(a.lastActivity)}</h3>
        </section>
      </div>
      {a.undated > 0 && (
        <Notice>
          {a.undated} legacy leads have no recorded creation timestamp. They remain in scope;
          missing aging and response-time values show Not Available.
        </Notice>
      )}
      <section className="card">
        <div className="section-heading">
          <h2>Lead performance</h2>
          <Segmented
            options={["Table", "Chart"]}
            value={view}
            onChange={setView}
            label="Lead performance view"
          />
        </div>
        {view === "Chart" && (
          <div className="analytics-chart">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={a.rates}>
                {paint.definitions}
                <CartesianGrid stroke="var(--border)" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 10 }} />
                <YAxis unit="%" />
                <Tooltip
                  contentStyle={paint.tooltip}
                  formatter={(v: number) => v.toFixed(1) + "%"}
                />
                <Legend />
                <Bar
                  name="Count rate"
                  dataKey="countRate"
                  fill={paint.orange}
                  radius={[4, 4, 2, 2]}
                  activeBar={paint.dark ? <HighlightedBar /> : undefined}
                />
                <Bar
                  name="Revenue rate"
                  dataKey="revenueRate"
                  fill={paint.gray}
                  radius={[4, 4, 2, 2]}
                  activeBar={paint.dark ? <HighlightedBar /> : undefined}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
        <DataTable
          paginate={false}
          headers={[
            "Measure",
            "Lead Count",
            "Total Leads",
            "Count %",
            "TPR",
            "Total TPR",
            "Revenue %",
          ]}
          rows={a.rates.map((r) => [
            r.label,
            r.count,
            a.total,
            r.countRate === null ? "—" : r.countRate.toFixed(1) + "%",
            fmt(r.revenue),
            fmt(a.tpr),
            r.revenueRate === null ? "—" : r.revenueRate.toFixed(1) + "%",
          ])}
        />
        <div className="analytics-win-grid">
          {[
            [
              "Avg Lead Response / Aging",
              a.responseDays === null ? "Not Available" : a.responseDays.toFixed(1) + " days",
            ],
            ["Avg Win Opportunity", money(a.winAverage)],
            ["Min Win Opportunity", money(a.winMin)],
            ["Max Win Opportunity", money(a.winMax)],
          ].map(([label, value]) => (
            <div key={label}>
              <span>{label}</span>
              <strong>{value}</strong>
            </div>
          ))}
        </div>
        <p className="table-caption">
          Conversion = Won / total. Response = recorded correspondence / total. Churn = Lost /
          total. Revenue rates use TPR; win opportunity values use won-lead potential. PKR.
        </p>
      </section>
      <div className="admin-analytics-grid">
        <AnalyticsGroup title="Activities" rows={activities} />
        <AnalyticsGroup title="Pipeline Stages" rows={a.stages} aging />
        <AnalyticsGroup title="Opportunity Type" rows={a.opportunities} />
        <AnalyticsGroup title="Product" rows={a.products} />
      </div>
    </div>
  );
}
