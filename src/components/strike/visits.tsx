import { ReferenceLink, RelatedLeadLinks } from "./references";
import { ActivitySummary } from "./activity-summary";
import { BreakdownChart } from "./breakdown-chart";
import { dashboardBreakdowns, dashboardLeads, visitRevenueSummary } from "../../domain/dashboard";
import { SalesLeads } from "./leads";
import { TeamCoverage } from "./team-coverage";
import { VisitCharts } from "./visit-charts";
import { weekDateRange } from "../../domain/date-ranges";
import { useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { toast } from "sonner";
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
  Wallet,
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
  NOW,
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
export function CommonFilters({
  children,
  personal = false,
  rangeUnderButton = false,
}: {
  children?: ReactNode;
  personal?: boolean;
  rangeUnderButton?: boolean;
}) {
  const context = useStrike();
  const { run, db, role } = context;
  const filters = personal ? context.plannerFilters : context.filters;
  const update = personal ? context.setPlannerFilters : context.setFilters;
  const setFilters = (value: typeof filters) =>
    update(personal ? { from: value.from, to: value.to, person: me(db, role).id } : value);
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
        rangeUnderButton={rangeUnderButton}
      >
        <Field name="from" label="From" value={filters.from} type="date" required />
        <Field name="to" label="Through" value={filters.to} type="date" required />
        {!personal && <OrgFields values={filters} designation />}
        {children}
      </FilterBar>
      {!rangeUnderButton && (
        <div className="applied-range">
          <span className="range-caption">
            <CalendarDays size={13} />
            {pretty(filters.from)} — {pretty(filters.to)}
          </span>
        </div>
      )}
    </div>
  );
}
export function Dashboard() {
  const { role, dashboardView } = useStrike();
  const executive = role === "Admin" || role === "National";
  return (
    <>{executive && dashboardView === "Leads" ? <SalesLeads dashboard /> : <VisitDashboard />}</>
  );
}
function VisitDashboard() {
  const { db, role, filters, setLeadFilters, leadFilters } = useStrike(),
    ps = staffScope(db, role, filters),
    ds = days(filters.from, filters.to),
    m = metrics(db, ps, ds),
    daily = ds.map((d) => ({ date: d, ...metrics(db, ps, [d]) }));
  const [modal, setModal] = useState<ReactNode>(null),
    close = () => setModal(null);
  const leadRows = dashboardLeads(db, role, filters);
  const breakdown = dashboardBreakdowns(db, role, filters, m.done);
  const executive = role === "Admin" || role === "National";
  const revenue = visitRevenueSummary(db, m.done);
  const drilldown = (title: string, list: Visit[]) =>
    setModal(
      <Modal title={title} onClose={close} large>
        <div className="wide">
          <DataTable
            headers={["Date", "Person", "Customer", "Purpose", "Status"]}
            rows={list.map((v) => [
              pretty(v.date),
              who(db, v.owner),
              <ReferenceLink id={v.customer} onNavigate={close} />,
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
    money?: boolean;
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
  if (executive)
    tileData.splice(
      2,
      0,
      {
        label: "TPR",
        value: revenue.potential,
        base: 0,
        money: true,
        sub: "Total Potential Revenue · Unique completed customers",
        color: "sky",
        icon: <TrendingUp size={16} />,
        spark: daily.map((d) => visitRevenueSummary(db, d.done).potential),
      },
      {
        label: "TCR",
        value: revenue.committed,
        base: 0,
        money: true,
        sub: "Expected / Committed Revenue · Unique completed customers",
        color: "mint",
        icon: <Wallet size={16} />,
        spark: daily.map((d) => d.revenue),
      },
    );
  const visibleTiles =
    role === "National"
      ? tileData.filter((t) => ["Target", "Completed", "TPR", "TCR"].includes(t.label))
      : tileData;
  const stats = leadStats(db, role),
    overdueCount = stats[2]!.length,
    todayCount = stats[3]!.length;
  return (
    <>
      <CommonFilters rangeUnderButton />
      <div className="section-heading">
        <h2>
          Sales visit performance{" "}
          <span className="section-kicker">Every visit moves business forward.</span>
        </h2>
        <span className="muted">Physical visits</span>
      </div>
      <div
        className={"stats-grid" + (executive ? " executive-visit-stats" : "")}
        role="region"
        aria-label="Visit performance summary"
      >
        {visibleTiles.map((t) => (
          <StatCard
            key={t.label}
            label={t.label}
            value={t.money ? "PKR " + fmt(t.value) : t.value}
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
        <VisitCharts daily={daily} target={m.target} completed={m.done.length} />
        {role === "Salesperson" ? (
          <ActivitySummary visits={m.done} />
        ) : (
          <TeamCoverage people={ps} dates={ds} />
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
      <section className="card daily-report-card">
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
        <p className="table-caption daily-caption">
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
                ].map((d, i) => (
                  <th key={d} className={`daily-group-header group-${i % 2}`} colSpan={4}>
                    {d}
                  </th>
                ))}
              </tr>
              <tr>
                {[null, ...dates].flatMap((_, i) =>
                  ["Target", "Completed", "Achievement %", "Expected Revenue"].map((h, j) => (
                    <th
                      key={i + h}
                      className={j === 0 ? `daily-subgroup-start group-${i % 2}` : undefined}
                    >
                      {h}
                    </th>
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
                    <td
                      key={i}
                      className={`${i % 4 === 0 ? "daily-subgroup-start " : ""}group-${Math.floor(i / 4) % 2}`}
                    >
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
        <p className="table-caption daily-caption">
          ↑ At least 100% · ↓ Below target · — Zero target. Scroll across for working days.
        </p>
      </section>
    </>
  );
}
export function VisitPlanner({
  view,
  onViewChange,
}: {
  view: string;
  onViewChange: (view: string) => void;
}) {
  const context = useStrike();
  const { db, role, repo, run } = context;
  const personal = role === "National";
  const filters = personal ? context.plannerFilters : context.filters;
  const setFilters = personal ? context.setPlannerFilters : context.setFilters;
  const personalMetrics = metrics(
    db,
    staffScope(db, role, { from: filters.from, to: filters.to, person: me(db, role).id }),
    days(filters.from, filters.to),
  );
  const [query, setQuery] = useState(""),
    [selected, setSelected] = useState<Visit | null>(null),
    [modal, setModal] = useState<ReactNode>(null),
    close = () => setModal(null);
  const [calendarMonth, setCalendarMonth] = useState(MONTH);
  const [showSunday, setShowSunday] = useState(false);
  const selectedWeek = weekDateRange(filters.from);
  const afterMonth = date(filters.from.slice(0, 7) + "-01");
  afterMonth.setUTCMonth(afterMonth.getUTCMonth() + 1);
  const period =
    filters.from === filters.to
      ? "Day"
      : filters.from === selectedWeek.from && filters.to === selectedWeek.to
        ? "Week"
        : filters.from.endsWith("-01") &&
            filters.to === add(afterMonth.toISOString().slice(0, 10), -1)
          ? "Month"
          : "Custom";
  const anchor = filters.from <= TODAY && filters.to >= TODAY ? TODAY : filters.from;
  const list = db.visits
    .filter(
      (v) =>
        allowed(db, role, v.owner) &&
        (!personal || v.owner === me(db, role).id) &&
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
      (personal ||
        ((!filters.person || p.id === filters.person) &&
          (!filters.area || p.area === filters.area) &&
          (!filters.branch || p.branch === filters.branch) &&
          (!filters.designation || p.designation === filters.designation)))
    );
  }
  function calendarRange(d: string, p = period) {
    if (p === "Day") setFilters({ ...filters, from: d, to: d });
    else if (p === "Week") {
      setFilters({ ...filters, ...weekDateRange(d) });
    } else {
      const start = d.slice(0, 7) + "-01",
        next = date(start);
      next.setUTCMonth(next.getUTCMonth() + 1);
      setFilters({ ...filters, from: start, to: add(next.toISOString().slice(0, 10), -1) });
    }
  }
  const calendarDays = days(filters.from, filters.to),
    scheduleDays =
      period === "Week" && !showSunday
        ? calendarDays.filter((d) => date(d).getUTCDay() !== 0)
        : calendarDays,
    scheduleVisits = list.filter((v) => scheduleDays.includes(v.date)),
    scheduleColumns = period === "Day" ? 1 : period === "Week" ? (showSunday ? 4 : 3) : 7,
    monthStart = calendarMonth + "-01",
    monthFirst = (date(monthStart).getUTCDay() + 6) % 7,
    monthEnd = date(monthStart);
  monthEnd.setUTCMonth(monthEnd.getUTCMonth() + 1);
  const monthLength =
    +monthEnd > 0 ? date(add(monthEnd.toISOString().slice(0, 10), -1)).getUTCDate() : 31;
  const plan = (d?: string) =>
    setModal(<VisitForm prefillDate={d && d >= TODAY ? d : undefined} onClose={close} />);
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
      <CommonFilters personal={personal} rangeUnderButton />
      {personal && (
        <section className="personal-plan-summary" aria-label="Your visit plan summary">
          <div className="section-heading">
            <h2>Your visit plans</h2>
            <span className="muted">Your physical visits · Applied date range</span>
          </div>
          <div className="stats-grid personal-plan-stats">
            {[
              ["Planned completed", personalMetrics.planned.length, "sky"],
              ["Unplanned completed", personalMetrics.unplanned.length, "lavender"],
              ["Missed planned", personalMetrics.missed.length, "amber"],
              ["Total planned", personalMetrics.plans.length, "mint"],
            ].map(([label, value, color]) => (
              <StatCard
                key={label}
                label={String(label)}
                value={Number(value)}
                color={String(color)}
                subtitle="Your visits only"
              />
            ))}
          </div>
        </section>
      )}
      <div className="planner-top">
        <Segmented options={["Calendar", "List"]} value={view} onChange={onViewChange} />
        <div className="actions">
          <SearchField value={query} onChange={setQuery} placeholder="Search visits…" />
          {view === "Calendar" && (
            <Segmented
              options={["Day", "Week", "Month"]}
              value={period}
              onChange={(v) => {
                calendarRange(anchor, v);
              }}
            />
          )}
        </div>
      </div>
      {view === "List" ? (
        <section className="card">
          <div className="section-heading planner-list-heading">
            <h2>
              Visit plans <span className="count-badge">{list.length}</span>
            </h2>
            {reps(db, role).some((p) => p.id === me(db, role).id) && (
              <button
                className="planner-record-unplanned"
                onClick={() => setModal(<VisitForm outcome onClose={close} />)}
              >
                Record Unplanned Visit
              </button>
            )}
          </div>
          <div className="visit-mobile-cards">
            {list.map((v) => (
              <article className="visit-mobile-card" key={v.id}>
                <div className="visit-mobile-card-heading">
                  <div className="visit-mobile-customer">
                    <strong>
                      <ReferenceLink id={v.customer} />
                    </strong>
                    <small>
                      {"account" in (customer(db, v.customer) || {})
                        ? (customer(db, v.customer) as { account: string }).account
                        : "No Account Yet"}
                    </small>
                  </div>
                  <StatusTag status={v.status} />
                </div>
                <div className="visit-mobile-meta">
                  <div>
                    <span>Visit</span>
                    <strong>{pretty(v.date)}</strong>
                    <small>
                      {v.time} · {v.mode}
                    </small>
                  </div>
                  <div>
                    <span>Person</span>
                    <strong>{who(db, v.owner)}</strong>
                  </div>
                  <div>
                    <span>Type</span>
                    <strong>{v.type}</strong>
                    <small>{v.purpose}</small>
                  </div>
                </div>
                <div className="visit-mobile-actions">
                  <button onClick={() => act(v, "view")}>
                    <Eye size={13} /> View
                  </button>
                  <button disabled={!canEditVisit(db, role, v)} onClick={() => act(v, "edit")}>
                    <Pencil size={13} /> Edit
                  </button>
                  <button disabled={!canReport(db, role, v)} onClick={() => act(v, "outcome")}>
                    <Check size={13} /> Done
                  </button>
                </div>
              </article>
            ))}
          </div>
          <div className="visit-list-table">
            <DataTable
            headers={[
              "Visit",
              "Person",
              "Customer",
              "Type & Purpose",
              "Status",
              "Remarks",
              "Actions",
            ]}
            rows={list.map((v) => {
              const cells = [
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
                <strong>
                  <ReferenceLink id={v.customer} />
                </strong>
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
              ];
              return [...cells.slice(1), cells[0]];
            })}
            />
          </div>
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
                className={
                  "calendar-grid " +
                  (period === "Day" ? "day-view" : "") +
                  (period === "Week" ? " week-view" : "")
                }
                style={{
                  gridTemplateColumns: `repeat(${scheduleColumns}, minmax(110px,1fr))`,
                }}
              >
                {scheduleDays.map((d) => (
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
              <span>{scheduleVisits.length} visits in this view</span>
              {period === "Week" && (
                <label className="show-sunday-toggle">
                  <input
                    type="checkbox"
                    checked={showSunday}
                    onChange={(event) => setShowSunday(event.target.checked)}
                  />
                  Show Sunday
                </label>
              )}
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
            <ReferenceLink id={selected.customer} onNavigate={() => setSelected(null)} />
            <RelatedLeadLinks id={selected.customer} onNavigate={() => setSelected(null)} />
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
              {selected.status !== "Cancelled" &&
                (role === "Admin" || selected.owner === me(db, role).id) && (
                  <button
                    className="primary"
                    disabled={!canReport(db, role, selected)}
                    title={
                      canReport(db, role, selected)
                        ? "Update visit outcome"
                        : "Available on the visit date (PKT); Admin can correct past dates"
                    }
                    onClick={() => act(selected, "outcome")}
                  >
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
