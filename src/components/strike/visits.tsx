import { ActivitySummary } from "./activity-summary";
import { BreakdownChart } from "./breakdown-chart";
import { dashboardBreakdowns, dashboardLeads } from "../../domain/dashboard";
import { useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { toast } from "sonner";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
} from "recharts";
import {
  ArrowUpRight,
  Check,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  CircleCheck,
  Clock3,
  Download,
  Eye,
  List,
  CalendarDays,
  Pencil,
  Plus,
  Target,
  TrendingUp,
  X,
} from "lucide-react";
import { useStrike, defaultFilters } from "./context";
import {
  Achievement,
  Avatar,
  DataTable,
  EmptyState,
  Field,
  FilterBar,
  IconButton,
  Modal,
  Notice,
  SearchField,
  Segmented,
  StatCard,
  StatusTag,
  TickBar,
} from "./ui";
import { VisitForm, VisitDetails, ActionForm, choices } from "./forms";
import {
  allowed,
  people,
  me,
  reps,
  match,
  customer,
  who,
  pretty,
  fmt,
  TODAY,
  MONTH,
  day,
  date,
  add,
  days,
  uniq,
  work,
  staffScope,
  metrics,
  leadStats,
  overdue,
  canEditVisit,
  canReport,
  canCancel,
  windowOpen,
  validateRange,
  absent,
} from "../../domain/rules";
import { hierarchy, hierarchySearch } from "../../domain/reports";
import { dvrStyledWorkbook, dvrSaveExcel } from "../../domain/workbook";
import type { Filters, Visit } from "../../domain/model";

export function OrgFields({
  values,
  designation = false,
  areaLabel = "Area",
  personLabel = "Person",
}: {
  values: Pick<Partial<Filters>, "area" | "branch" | "person" | "designation">;
  designation?: boolean;
  areaLabel?: string;
  personLabel?: string;
}) {
  const { db, role } = useStrike(),
    ps = people(db, role);
  return (
    <>
      <Field
        name="area"
        label={areaLabel}
        value={values.area}
        options={[["", "All areas"], ...uniq(ps.map((p) => p.area))]}
      />
      <Field
        name="branch"
        label="Branch"
        value={values.branch}
        options={[["", "All branches"], ...uniq(ps.map((p) => p.branch))]}
      />
      {designation && (
        <Field
          name="designation"
          label="Designation"
          value={values.designation}
          options={[["", "All designations"], ...uniq(ps.map((p) => p.designation))]}
        />
      )}
      <Field
        name="person"
        label={personLabel}
        value={values.person}
        options={[["", "All permitted"], ...choices(ps)]}
      />
    </>
  );
}
export function CommonFilters({ children }: { children?: ReactNode }) {
  const { filters, setFilters, run } = useStrike();
  return (
    <div className="common-filters">
      <FilterBar
        range={filters}
        onQuickRange={(from, to) => setFilters({ ...filters, from, to })}
        onApply={(x) => {
          run(() => {
            validateRange(x["from"]!, x["to"]!);
            setFilters(x as unknown as Filters);
          });
        }}
        onReset={() => setFilters(defaultFilters())}
      >
        <Field name="from" label="From" value={filters.from} type="date" required />
        <Field name="to" label="Through" value={filters.to} type="date" required />
        <OrgFields values={filters} designation />
        {children}
      </FilterBar>
      <div className="applied-range">
        <span className="range-caption">
          <CalendarDays size={13} />
          {pretty(filters.from)} — {pretty(filters.to)}
        </span>
      </div>
    </div>
  );
}
export function Dashboard() {
  const { db, role, filters, setLeadFilters, leadFilters } = useStrike(),
    ps = staffScope(db, role, filters),
    ds = days(filters.from, filters.to),
    m = metrics(db, ps, ds),
    daily = ds.map((d) => ({ date: d, ...metrics(db, ps, [d]) }));
  const [comparison, setComparison] = useState("Completed"),
    [modal, setModal] = useState<ReactNode>(null),
    close = () => setModal(null);
  const leadRows = dashboardLeads(db, role, filters);
  const breakdown = dashboardBreakdowns(db, role, filters, m.done);
  const drilldown = (title: string, list: Visit[]) =>
    setModal(
      <Modal title={title} onClose={close} large>
        <div className="wide">
          <DataTable
            headers={["Date", "Person", "Customer", "Purpose", "Status"]}
            rows={list.map((v) => [
              pretty(v.date),
              who(db, v.owner),
              customer(db, v.customer)?.name,
              v.purpose,
              <StatusTag status={v.status} />,
            ])}
          />
        </div>
      </Modal>,
    );
  const tileData: {
    label: string;
    value: number;
    base: number;
    sub: string;
    list?: Visit[];
    color: string;
    icon: ReactNode;
    spark: number[];
  }[] = [
    {
      label: "Target",
      value: m.target,
      base: 0,
      sub: ds.filter((d) => work(db, d)).length + " working days",
      color: "lavender",
      icon: <Target size={16} />,
      spark: daily.map((d) => d.target),
    },
    {
      label: "Completed",
      value: m.done.length,
      base: m.target,
      sub: "of target",
      list: m.done,
      color: "mint",
      icon: <CircleCheck size={16} />,
      spark: daily.map((d) => d.done.length),
    },
    {
      label: "Planned completed",
      value: m.planned.length,
      base: m.done.length,
      sub: "of completed",
      list: m.planned,
      color: "sky",
      icon: <CalendarDays size={16} />,
      spark: daily.map((d) => d.planned.length),
    },
    {
      label: "Unplanned completed",
      value: m.unplanned.length,
      base: m.done.length,
      sub: "of completed",
      list: m.unplanned,
      color: "lavender",
      icon: <TrendingUp size={16} />,
      spark: daily.map((d) => d.unplanned.length),
    },
    {
      label: "Missed planned",
      value: m.missed.length,
      base: m.plans.length,
      sub: "of planned",
      list: m.missed,
      color: "amber",
      icon: <Clock3 size={16} />,
      spark: daily.map((d) => d.missed.length),
    },
    {
      label: "Total planned",
      value: m.plans.length,
      base: m.target,
      sub: "of target",
      list: m.plans,
      color: "sky",
      icon: <CheckCheck size={16} />,
      spark: daily.map((d) => d.plans.length),
    },
  ];
  const stats = leadStats(db, role),
    overdueCount = stats[2]!.length,
    todayCount = stats[3]!.length;
  const chartData = daily
    .filter((d) => work(db, d.date))
    .map((d) => ({
      date: pretty(d.date).slice(0, 6),
      Target: d.target,
      [comparison]: comparison === "Completed" ? d.done.length : d.plans.length,
    }));
  return (
    <>
      <div className="overview-greeting">
        <div>
          <span className="live-dot" /> Your team, at a glance
        </div>
        <span>
          <time dateTime="2026-12-15T15:30:00+05:00">15 Dec 2026 · 15:30 PKT</time>
        </span>
      </div>
      <CommonFilters />
      <div className="section-heading">
        <h2>
          Sales visit performance{" "}
          <span className="section-kicker">Every visit moves business forward.</span>
        </h2>
        <span className="muted">Physical visits · PKR</span>
      </div>
      <div className="stats-grid">
        {tileData.map((t) => (
          <StatCard
            key={t.label}
            label={t.label}
            value={t.value}
            subtitle={
              <>
                {t.base > 0 && <Achievement actual={t.value} base={t.base} />} {t.sub}
              </>
            }
            color={t.color}
            icon={t.icon}
            onClick={t.list ? () => drilldown(t.label, t.list!) : undefined}
            spark={t.spark}
          />
        ))}
      </div>
      <div className="dashboard-grid">
        <section className="card performance-chart">
          <div className="section-heading">
            <div>
              <span className="eyebrow">VISIT OVERVIEW</span>
              <h2>A little progress, every day.</h2>
            </div>
            <Segmented
              options={["Completed", "Planned"]}
              value={comparison}
              onChange={setComparison}
            />
          </div>
          <div className="chart-legend">
            <span>
              <i className="legend-dot lavender" />
              Target
            </span>
            <span>
              <i className="legend-dot blue" />
              {comparison}
            </span>
            <span className="chart-legend-end">
              <Achievement actual={m.done.length} base={m.target} /> of target
            </span>
          </div>
          <div className="chart-container">
            {chartData.length ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData} margin={{ top: 20, right: 20, left: -25, bottom: 0 }}>
                  <defs>
                    <linearGradient id="visit-fill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#93C5F8" stopOpacity={0.8} />
                      <stop offset="100%" stopColor="#93C5F8" stopOpacity={0.02} />
                    </linearGradient>
                    <pattern id="target-hatch" patternUnits="userSpaceOnUse" width="7" height="7">
                      <path
                        d="M-1,1 l2,-2 M0,7 l7,-7 M6,8 l2,-2"
                        stroke="#d8d3eb"
                        strokeWidth="1"
                      />
                    </pattern>
                  </defs>
                  <CartesianGrid vertical={false} stroke="#eeeef1" />
                  <XAxis
                    dataKey="date"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: "#6B7280", fontSize: 12 }}
                    dy={10}
                  />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    allowDecimals={false}
                    tick={{ fill: "#6B7280", fontSize: 12 }}
                  />
                  <Tooltip
                    contentStyle={{
                      borderRadius: 16,
                      border: 0,
                      boxShadow: "0 5px 30px #11121415",
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="Target"
                    stroke="#9d90da"
                    fill="url(#target-hatch)"
                    strokeWidth={2}
                    strokeDasharray="4 5"
                  />
                  <Area
                    type="monotone"
                    dataKey={comparison}
                    stroke="#3B82F6"
                    fill="url(#visit-fill)"
                    strokeWidth={3}
                    activeDot={{ r: 6, stroke: "#fff", strokeWidth: 3 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <EmptyState title="No working days in this range." />
            )}
          </div>
          <div className="chart-bottom">
            <span>Completed visits count once per customer and date.</span>
            <Link to="/$page" params={{ page: "daily" }}>
              View full report <ArrowUpRight size={15} />
            </Link>
          </div>
        </section>
        {role === "Salesperson" ? (
          <ActivitySummary visits={m.done} />
        ) : (
          <section className="card area-performance">
            <div className="section-heading">
              <div>
                <span className="eyebrow">TEAM COVERAGE</span>
                <h2>Performance by area</h2>
              </div>
              <span className="round-glyph">
                <ArrowUpRight size={18} />
              </span>
            </div>
            <p className="muted">Completed visits against the team's target.</p>
            {uniq(ps.map((p) => p.area)).map((a, i) => {
              const r = metrics(
                db,
                ps.filter((p) => p.area === a),
                ds,
              );
              return (
                <div className="area-row" key={a}>
                  <div>
                    <span className={"area-icon " + (i ? "sky" : "lavender")}>{a[0]}</span>
                    <div>
                      <strong>{a}</strong>
                      <small>
                        {r.done.length} of {r.target} visits
                      </small>
                    </div>
                    <Achievement actual={r.done.length} base={r.target} />
                  </div>
                  <TickBar value={r.done.length} max={r.target} color={i ? "sky" : "lavender"} />
                </div>
              );
            })}
            <div className="visit-revenue">
              <span>Expected visit revenue</span>
              <strong>
                <small>PKR</small> {fmt(m.revenue)}
              </strong>
              <p>From unique completed customers</p>
            </div>
          </section>
        )}
      </div>
      <div className="breakdown-grid">
        <BreakdownChart
          title="Customer type"
          rows={breakdown.customers}
          caption="Completed physical visits in the selected range"
          onSelect={(label) =>
            drilldown(
              label,
              m.done.filter((v) => v.type === label),
            )
          }
        />
        <BreakdownChart
          title="Visit type"
          rows={breakdown.visits}
          caption="Completed physical visits in the selected range"
          onSelect={(label) =>
            drilldown(
              label,
              m.done.filter((v) => v.purpose === label),
            )
          }
        />
        <BreakdownChart
          title="Lead status"
          rows={breakdown.leads}
          caption="Active leads · Follow-up / won date in the selected range"
          onSelect={(label) =>
            setModal(
              <Modal title={label + " leads"} onClose={close} large>
                <div className="wide">
                  <DataTable
                    headers={["Lead", "Stage", "Assigned to", "Next follow-up"]}
                    rows={leadRows
                      .filter((l) => !l.archived && l.stage === label)
                      .map((l) => [
                        <Link to="/lead/$leadId" params={{ leadId: l.id }}>
                          {l.name}
                        </Link>,
                        <StatusTag status={l.stage} />,
                        who(db, l.owner),
                        pretty(l.follow),
                      ])}
                  />
                </div>
              </Modal>,
            )
          }
        />
      </div>
      <section className="attention-card">
        <span className="attention-icon">
          <Clock3 size={20} />
        </span>
        <div>
          <h3>A few things need your attention</h3>
          <p>
            <button onClick={() => drilldown("Missed planned", m.missed)}>
              {m.missed.length} missed visits
            </button>
            <span>·</span>
            <Link
              to="/$page"
              params={{ page: "leads" }}
              onClick={() =>
                setLeadFilters({ ...leadFilters, view: "Follow-Up Agenda", due: "Overdue" })
              }
            >
              {overdueCount} overdue follow-ups
            </Link>
            <span>·</span>
            <Link
              to="/$page"
              params={{ page: "leads" }}
              onClick={() =>
                setLeadFilters({ ...leadFilters, view: "Follow-Up Agenda", due: "Today" })
              }
            >
              {todayCount} due today
            </Link>
          </p>
        </div>
        <ArrowUpRight size={20} />
      </section>
      {modal}
    </>
  );
}
export function DailyReport() {
  const { db, role, filters } = useStrike(),
    [query, setQuery] = useState(""),
    [visitKind, setVisitKind] = useState("All"),
    [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const ps = staffScope(db, role, filters),
    ds = days(filters.from, filters.to),
    dates = ds.filter((d) => work(db, d)).reverse(),
    rows = hierarchy(db, ps),
    visible = rows.filter((r) =>
      query.trim() ? hierarchySearch(r, query) : !r.ancestors.some((a) => collapsed.has(a)),
    );
  const record = (r: (typeof rows)[number]) =>
    [null, ...dates].flatMap((d) => {
      const m = metrics(db, r.members, d ? [d] : ds, visitKind);
      return [
        (d && r.person && absent(db, r.person.id, d)?.reason) || m.target,
        m.done.length,
        m.target ? m.done.length / m.target : "—",
        m.revenue,
      ];
    });
  const download = () => {
    const headers = [
      "Area",
      "Branch",
      "Name - ID",
      "Designation",
      "Status - Inactive Date",
      ...["Total", ...dates.map(pretty)].flatMap((k) =>
        ["Target / Absence", "Completed", "Achievement %", "Expected Revenue PKR"].map(
          (h) => k + " " + h,
        ),
      ),
    ];
    dvrSaveExcel(
      dvrStyledWorkbook([headers, ...visible.map((r) => [...r.exported, ...record(r)])], visible),
      "MP_Daily_Visits_" + filters.from + "_" + filters.to + ".xlsx",
    );
  };
  return (
    <>
      <CommonFilters>
        <Field
          name="visitKind"
          label="Visit plan type"
          value={visitKind}
          onChange={setVisitKind}
          options={[["All", "All visits"], "Planned", "Unplanned"]}
        />
      </CommonFilters>
      <section className="card">
        <div className="section-heading">
          <div>
            <span className="eyebrow">TEAM ACTIVITY</span>
            <h2>Daily Visit Report</h2>
          </div>
          <div className="actions">
            <button onClick={() => setCollapsed(new Set())}>Expand All</button>
            <button
              onClick={() =>
                setCollapsed(new Set(rows.filter((r) => r.level !== "person").map((r) => r.key)))
              }
            >
              Collapse All
            </button>
            <button className="primary" onClick={download}>
              <Download size={15} />
              Export Excel
            </button>
          </div>
        </div>
        <SearchField
          value={query}
          onChange={setQuery}
          label="Search hierarchy"
          placeholder="Search member, branch, designation or active / inactive…"
        />
        <p className="table-caption">
          {visible.length} visible rows · {visitKind === "All" ? "All" : visitKind} physical visits
          · Expected Revenue PKR
        </p>
        <div
          className="table-scroll daily-scroll"
          role="region"
          aria-label="Daily visit totals"
          tabIndex={0}
        >
          <table className="daily-table">
            <thead>
              <tr>
                <th rowSpan={2}>Hierarchy</th>
                {[
                  "Total",
                  ...dates.map(
                    (d) =>
                      pretty(d) +
                      " · " +
                      date(d).toLocaleDateString("en-GB", { weekday: "short", timeZone: "UTC" }),
                  ),
                ].map((d) => (
                  <th key={d} colSpan={4}>
                    {d}
                  </th>
                ))}
              </tr>
              <tr>
                {[null, ...dates].flatMap((_, i) =>
                  ["Target", "Completed", "Achievement %", "Expected Revenue"].map((h) => (
                    <th key={i + h}>{h}</th>
                  )),
                )}
              </tr>
            </thead>
            <tbody>
              {visible.map((r) => (
                <tr key={r.key} className={r.level}>
                  <td style={{ paddingLeft: 16 + (query ? 0 : r.ancestors.length * 16) }}>
                    {r.level !== "person" && (
                      <button
                        className="tree-toggle"
                        aria-label={"Expand or collapse " + r.name}
                        aria-expanded={!collapsed.has(r.key)}
                        onClick={() =>
                          setCollapsed((c) => {
                            const n = new Set(c);
                            if (n.has(r.key)) n.delete(r.key);
                            else n.add(r.key);
                            return n;
                          })
                        }
                      >
                        {collapsed.has(r.key) ? "+" : "−"}
                      </button>
                    )}
                    {r.name}
                    {r.person && (
                      <small>
                        {r.person.designation} ·{" "}
                        {r.person.active === "Yes" ? "Active" : "Inactive " + pretty(r.person.end)}
                      </small>
                    )}
                  </td>
                  {record(r).map((v, i) => (
                    <td key={i}>
                      {i % 4 === 2 && typeof v === "number" ? (
                        <Achievement actual={v} base={1} />
                      ) : typeof v === "number" ? (
                        fmt(v)
                      ) : (
                        v
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!visible.length && <EmptyState title="No matching members" />}
        <p className="table-caption">
          ↑ At least 100% · ↓ Below target · — Zero target. Scroll across for working days.
        </p>
      </section>
    </>
  );
}
export function VisitPlanner({ onAdd }: { onAdd?: () => void }) {
  const { db, role, repo, filters, setFilters, run } = useStrike(),
    [view, setView] = useState("Calendar"),
    [period, setPeriod] = useState("Day"),
    [query, setQuery] = useState(""),
    [selected, setSelected] = useState<Visit | null>(null),
    [modal, setModal] = useState<ReactNode>(null),
    close = () => setModal(null);
  const [calendarMonth, setCalendarMonth] = useState(MONTH),
    [anchor, setAnchor] = useState(TODAY);
  const list = db.visits
    .filter(
      (v) =>
        allowed(db, role, v.owner) &&
        match(personFor(v.owner)) &&
        v.date >= filters.from &&
        v.date <= filters.to &&
        [
          v.date,
          who(db, v.owner),
          customer(db, v.customer)?.name,
          v.status,
          v.purpose,
          v.mode,
          v.type,
          v.remarks,
        ]
          .join(" ")
          .toLowerCase()
          .includes(query.toLowerCase()),
    )
    .sort(
      (a, b) =>
        Number(a.status === "Completed") - Number(b.status === "Completed") ||
        (a.date + a.time).localeCompare(b.date + b.time),
    );
  function personFor(id: string) {
    return db.staff.find((p) => p.id === id);
  }
  function match(p: ReturnType<typeof personFor>) {
    return (
      !!p &&
      (!filters.person || p.id === filters.person) &&
      (!filters.area || p.area === filters.area) &&
      (!filters.branch || p.branch === filters.branch) &&
      (!filters.designation || p.designation === filters.designation)
    );
  }
  function calendarRange(d: string, p = period) {
    setAnchor(d);
    if (p === "Day") setFilters({ ...filters, from: d, to: d });
    else if (p === "Week") {
      const start = add(d, -((date(d).getUTCDay() + 6) % 7));
      setFilters({ ...filters, from: start, to: add(start, 6) });
    } else {
      const start = d.slice(0, 7) + "-01",
        next = date(start);
      next.setUTCMonth(next.getUTCMonth() + 1);
      setFilters({ ...filters, from: start, to: add(next.toISOString().slice(0, 10), -1) });
    }
  }
  const calendarDays = days(filters.from, filters.to),
    monthStart = calendarMonth + "-01",
    monthFirst = (date(monthStart).getUTCDay() + 6) % 7,
    monthEnd = date(monthStart);
  monthEnd.setUTCMonth(monthEnd.getUTCMonth() + 1);
  const monthLength =
    +monthEnd > 0 ? date(add(monthEnd.toISOString().slice(0, 10), -1)).getUTCDate() : 31;
  const plan = (d?: string) =>
    setModal(<VisitForm prefillDate={d && d > TODAY ? d : undefined} onClose={close} />);
  const act = (v: Visit, kind: string) => {
    if (kind === "view") setModal(<VisitDetails visit={v} onClose={close} />);
    if (kind === "edit") setModal(<VisitForm visitId={v.id} onClose={close} />);
    if (kind === "outcome") setModal(<VisitForm visitId={v.id} outcome onClose={close} />);
    if (kind === "cancel")
      setModal(
        <ActionForm
          title="Confirm Visit Cancellation"
          label="Cancellation Reason"
          submit="Confirm Cancellation"
          onClose={close}
          onSubmit={(x) => repo.cancelVisit(role, v.id, x["reason"]!)}
        />,
      );
    setSelected(null);
  };
  const completed = list.filter((v) => v.status === "Completed").length;
  return (
    <>
      <CommonFilters />
      <div className="planner-top">
        <Segmented options={["Calendar", "List"]} value={view} onChange={setView} />
        <div className="actions">
          <SearchField value={query} onChange={setQuery} placeholder="Search visits…" />
          {view === "Calendar" && (
            <Segmented
              options={["Day", "Week", "Month"]}
              value={period}
              onChange={(v) => {
                setPeriod(v);
                calendarRange(anchor, v);
              }}
            />
          )}
        </div>
      </div>
      {view === "List" ? (
        <section className="card">
          <div className="section-heading">
            <h2>
              Visit plans <span className="count-badge">{list.length}</span>
            </h2>
            {reps(db, role).some((p) => p.id === me(db, role).id) && (
              <button onClick={() => setModal(<VisitForm outcome onClose={close} />)}>
                Record Unplanned Visit
              </button>
            )}
          </div>
          <DataTable
            headers={[
              "Actions",
              "Visit",
              "Person",
              "Customer",
              "Type & Purpose",
              "Status",
              "Remarks",
            ]}
            rows={list.map((v) => [
              <div className="actions">
                <IconButton label="View Details" onClick={() => act(v, "view")}>
                  <Eye size={15} />
                </IconButton>
                <IconButton
                  label="Edit Plan"
                  disabled={!canEditVisit(db, role, v)}
                  onClick={() => act(v, "edit")}
                >
                  <Pencil size={15} />
                </IconButton>
                <IconButton
                  label="Update Status"
                  disabled={!canReport(db, role, v)}
                  onClick={() => act(v, "outcome")}
                >
                  <Check size={15} />
                </IconButton>
                {canCancel(db, role, v) && (
                  <IconButton label="Cancel Visit Plan" onClick={() => act(v, "cancel")}>
                    <X size={15} />
                  </IconButton>
                )}
              </div>,
              <>
                <strong>{pretty(v.date)}</strong>
                <small>
                  {v.time} · {v.mode}
                  {v.unplanned ? " · Unplanned" : ""}
                </small>
              </>,
              who(db, v.owner),
              <>
                <strong>{customer(db, v.customer)?.name}</strong>
                <small>
                  {"account" in (customer(db, v.customer) || {})
                    ? (customer(db, v.customer) as { account: string }).account
                    : "No Account Yet"}
                </small>
              </>,
              <>
                {v.type}
                <small>{v.purpose}</small>
              </>,
              <>
                <StatusTag status={v.status} />
                <small>{v.cancel || v.reason}</small>
              </>,
              v.outRemarks || v.remarks || "—",
            ])}
          />
        </section>
      ) : (
        <div className="planner-layout">
          <aside className="planner-rail">
            <section className="card mini-calendar">
              <div className="section-heading">
                <h3>
                  {date(monthStart).toLocaleDateString("en-GB", {
                    month: "long",
                    year: "numeric",
                    timeZone: "UTC",
                  })}
                </h3>
                <div className="actions">
                  <IconButton
                    label="Previous month"
                    onClick={() => {
                      const d = date(monthStart);
                      d.setUTCMonth(d.getUTCMonth() - 1);
                      setCalendarMonth(d.toISOString().slice(0, 7));
                    }}
                  >
                    <ChevronLeft size={15} />
                  </IconButton>
                  <IconButton
                    label="Next month"
                    onClick={() => {
                      const d = date(monthStart);
                      d.setUTCMonth(d.getUTCMonth() + 1);
                      setCalendarMonth(d.toISOString().slice(0, 7));
                    }}
                  >
                    <ChevronRight size={15} />
                  </IconButton>
                </div>
              </div>
              <div className="mini-days">
                {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => (
                  <span className="week-label" key={"h" + i}>
                    {d}
                  </span>
                ))}
                {Array.from({ length: monthFirst }, (_, i) => (
                  <span key={"b" + i} />
                ))}
                {Array.from({ length: monthLength }, (_, i) => {
                  const d = calendarMonth + "-" + String(i + 1).padStart(2, "0");
                  return (
                    <button
                      key={d}
                      aria-label={pretty(d)}
                      aria-pressed={d >= filters.from && d <= filters.to}
                      className={
                        (d >= filters.from && d <= filters.to ? "in-week " : "") +
                        (d === TODAY ? "today" : "")
                      }
                      onClick={() => calendarRange(d)}
                    >
                      {i + 1}
                    </button>
                  );
                })}
              </div>
            </section>
            <section className="card create-card">
              <span className="eyebrow">MAKE IT HAPPEN</span>
              <h2>Create</h2>
              <button onClick={() => plan()}>
                <Plus size={16} />
                Visit Plan
                <ArrowUpRight size={15} />
              </button>
              {reps(db, role).some((p) => p.id === me(db, role).id) && (
                <button onClick={() => setModal(<VisitForm outcome onClose={close} />)}>
                  <Check size={16} />
                  Unplanned Visit
                  <ArrowUpRight size={15} />
                </button>
              )}
            </section>
            <section className="card week-overview">
              <span className="round-glyph">
                <CircleCheck size={20} />
              </span>
              <h3>Your week, in motion.</h3>
              <div className="week-stat">
                {completed}
                <span>/ {list.length}</span>
              </div>
              <p>completed vs planned</p>
              <TickBar value={completed} max={list.length} color="mint" />
              <small>One conversation at a time.</small>
            </section>
          </aside>
          <section className="card calendar-card">
            <div className="section-heading">
              <div>
                <span className="eyebrow">YOUR SCHEDULE</span>
                <h2>
                  {date(anchor).toLocaleDateString("en-GB", {
                    month: "long",
                    year: "numeric",
                    timeZone: "UTC",
                  })}
                </h2>
              </div>
              <div className="actions">
                <button onClick={() => calendarRange(TODAY)}>Today</button>
                <IconButton
                  label="Previous period"
                  onClick={() =>
                    calendarRange(add(anchor, period === "Day" ? -1 : period === "Week" ? -7 : -30))
                  }
                >
                  <ChevronLeft size={17} />
                </IconButton>
                <IconButton
                  label="Next period"
                  onClick={() =>
                    calendarRange(add(anchor, period === "Day" ? 1 : period === "Week" ? 7 : 30))
                  }
                >
                  <ChevronRight size={17} />
                </IconButton>
              </div>
            </div>
            <div className="calendar-legend">
              {[
                ["Planned", "lavender"],
                ["Completed", "mint"],
                ["Not Completed", "amber"],
                ["Cancelled", "hatch"],
              ].map(([s, c]) => (
                <span key={s}>
                  <i className={"legend-dot " + c} />
                  {s}
                </span>
              ))}
            </div>
            <div className="calendar-scroll">
              <div
                className={"calendar-grid " + (period === "Day" ? "day-view" : "")}
                style={{
                  gridTemplateColumns: `repeat(${period === "Day" ? 1 : 7}, minmax(110px,1fr))`,
                }}
              >
                {calendarDays.map((d) => (
                  <div className={"calendar-day " + (d === TODAY ? "is-today" : "")} key={d}>
                    <button
                      className="calendar-date"
                      onClick={() => plan(d)}
                      aria-label={"Add visit on " + pretty(d)}
                    >
                      <span>
                        {date(d).toLocaleDateString("en-GB", {
                          weekday: "short",
                          timeZone: "UTC",
                        })}
                      </span>
                      <strong>{date(d).getUTCDate()}</strong>
                      {d === TODAY && <small>Today</small>}
                    </button>
                    <div className="calendar-events">
                      {list
                        .filter((v) => v.date === d)
                        .sort((a, b) => a.time.localeCompare(b.time))
                        .map((v) => (
                          <button
                            className={
                              "event-card " +
                              (v.status === "Completed"
                                ? "mint"
                                : v.status === "Cancelled"
                                  ? "hatch"
                                  : ["Missed", "Not Completed"].includes(v.status)
                                    ? "amber"
                                    : "lavender")
                            }
                            key={v.id}
                            onClick={() => setSelected(v)}
                          >
                            <span className="event-mode">
                              <i />
                              {v.mode}
                            </span>
                            <strong>{customer(db, v.customer)?.name}</strong>
                            <span>
                              {v.time} · {v.purpose}
                            </span>
                            <div>
                              <Avatar name={who(db, v.owner)} size="tiny" />
                              <span>{who(db, v.owner).replace("Sample ", "")}</span>
                            </div>
                          </button>
                        ))}
                      {!list.some((v) => v.date === d) && (
                        <button
                          className="free-slot"
                          onClick={() => plan(d)}
                          aria-label={"Plan visit " + pretty(d)}
                        >
                          <Plus size={16} />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
            {!calendarDays.length && <EmptyState />}
            <div className="chart-bottom">
              <span>All times Pakistan Standard Time</span>
              <span>{list.length} visits in this view</span>
            </div>
          </section>
        </div>
      )}
      {selected && (
        <Modal
          title={customer(db, selected.customer)?.name || "Visit Plan"}
          onClose={() => setSelected(null)}
        >
          <div className="wide event-popover">
            <StatusTag status={selected.status} />
            <h2>{selected.purpose}</h2>
            <p>
              <CalendarDays size={16} />
              {pretty(selected.date)} · {selected.time} PKT
            </p>
            <p>
              <Avatar name={who(db, selected.owner)} size="tiny" />
              {who(db, selected.owner)}
            </p>
            <p>{selected.outRemarks || selected.remarks}</p>
            <div className="actions">
              <button onClick={() => act(selected, "view")}>View Details</button>
              {canEditVisit(db, role, selected) && windowOpen(db, selected.date) && (
                <button onClick={() => act(selected, "edit")}>Edit Plan</button>
              )}
              {canReport(db, role, selected) && (
                <button className="primary" onClick={() => act(selected, "outcome")}>
                  Update Status
                </button>
              )}
              {canCancel(db, role, selected) && (
                <button className="danger-button" onClick={() => act(selected, "cancel")}>
                  Cancel Visit Plan
                </button>
              )}
            </div>
          </div>
        </Modal>
      )}
      {modal}
    </>
  );
}
