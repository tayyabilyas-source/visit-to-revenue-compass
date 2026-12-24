import {
  roles,
  type Database,
  type Role,
  type Page,
  type Person,
  type Lead,
  type Visit,
  type Filters,
  type LeadFilters,
  type ProductAmount,
  type FormValues,
} from "./model";

import { pakistanClock } from "./pakistan-clock";
const initialClock = pakistanClock();
export let TODAY = initialClock.today;
export let NOW = initialClock.now;
export let MONTH = TODAY.slice(0, 7);
export function refreshClock() {
  const clock = pakistanClock();
  TODAY = clock.today;
  NOW = clock.now;
  MONTH = TODAY.slice(0, 7);
  return TODAY + "T" + NOW;
}
export const date = (d: string) => new Date(d + "T12:00:00Z");
export const add = (d: string, n: number) =>
  new Date(+date(d) + n * 86400000).toISOString().slice(0, 10);
export const day = (n: number) => add(TODAY, n);
export const pretty = (d?: string) =>
  d
    ? date(d)
        .toLocaleDateString("en-GB", {
          day: "2-digit",
          month: "short",
          year: "2-digit",
          timeZone: "UTC",
        })
        .replaceAll(" ", "-")
    : "—";
export const fmt = (n: number | string) =>
  Number(n).toLocaleString("en-US", { maximumFractionDigits: 2 });
export const uniq = <T>(a: T[]) => [...new Set(a)];
export const sum = <T>(a: T[], fn: (v: T) => number | string | undefined) =>
  a.reduce((s, x) => s + Number(fn(x) || 0), 0);
export function must(test: unknown, message: string): asserts test {
  if (!test) throw Error(message);
}
export const isAdmin = (role: Role) => role === "Admin";
export const management = (role: Role) => ["Admin", "National", "Manager"].includes(role);
export const operations = (role: Role) => role === "Admin" || role === "Coordinator";
export const canPage = (role: Role, page: Page) =>
  !(
    (["users", "settings", "acquisition", "revenue", "strike", "sales", "activities"].includes(
      page,
    ) && !isAdmin(role)) ||
    (page === "attendance" && !management(role)) ||
    (page === "imports" && !operations(role))
  );
export const person = (db: Database, id: string) => db.staff.find((p) => p.id === id);
export const me = (db: Database, role: Role) => db.staff[roles.indexOf(role)]!;
export const who = (db: Database, id: string) => person(db, id)?.name || "Unassigned";
export function team(db: Database, id: string) {
  const ids = [id];
  for (const u of ids)
    for (const p of db.staff) if (p.manager === u && !ids.includes(p.id)) ids.push(p.id);
  return ids;
}
export const allowed = (db: Database, role: Role, id: string) =>
  role === "Manager"
    ? team(db, me(db, role).id).includes(id)
    : role === "Salesperson"
      ? id === me(db, role).id
      : true;
export const people = (db: Database, role: Role) =>
  db.staff.filter((p) => allowed(db, role, p.id) && p.channel !== "Administration");
export const active = (db: Database, role: Role) =>
  people(db, role).filter((p) => p.active === "Yes");
export const reps = (db: Database, role: Role) =>
  active(db, role).filter((p) => p.channel !== "Telesales");
export const canRead = (db: Database, role: Role, l: Lead) =>
  role === "Salesperson"
    ? l.owner === me(db, role).id
    : l.owner
      ? allowed(db, role, l.owner) ||
        (l.archived && person(db, l.owner)?.active === "No" && l.branch === me(db, role).branch)
      : management(role) &&
        (role !== "Manager" || people(db, role).some((p) => p.branch === l.branch));
export const canWrite = (db: Database, role: Role, l: Lead) =>
  canRead(db, role, l) && !l.archived && (management(role) || l.owner === me(db, role).id);
export const canRefer = (db: Database, role: Role, l: Lead) =>
  l.archived &&
  canRead(db, role, l) &&
  (isAdmin(role) ||
    ((!l.owner || l.owner === me(db, role).id || person(db, l.owner)?.active === "No") &&
      (management(role) || l.branch === me(db, role).branch) &&
      role !== "Coordinator"));
export const closed = (l: Lead) => ["Won", "Lost"].includes(l.stage);
export const amount = (rows: ProductAmount[], product = "") =>
  sum(
    rows.filter((r) => r.relevant && (!product || r.product === product)),
    (r) => r.expected,
  );
export const customer = (db: Database, id: string) =>
  db.customers.find((c) => c.id === id) || db.leads.find((l) => l.id === id);
export const expected = (db: Database, id: string) => {
  const c = customer(db, id);
  return c && "amounts" in c ? amount(c.amounts) : Number(c?.expected || 0);
};
export const match = (p: Person | undefined, f: Partial<Filters>) =>
  !!p &&
  (!f.person || p.id === f.person) &&
  (!f.area || p.area === f.area) &&
  (!f.branch || p.branch === f.branch) &&
  (!f.designation || p.designation === f.designation);
export const work = (db: Database, d: string) =>
  db.cfg.workdays.split(",").includes(String(date(d).getUTCDay())) &&
  !db.cfg.holidays
    .split(",")
    .map((x) => x.trim())
    .includes(d);
export function targetStart(db: Database, p: Person) {
  if (!p.start) return "";
  let count = 0,
    d = p.start;
  for (let i = 0; i < 110; i++, d = add(d, 1)) if (work(db, d) && ++count === 8) return d;
  return "";
}
export const on = (db: Database, p: Person, d: string) =>
  d >= targetStart(db, p) && (p.active === "Yes" || d < p.end);
export const absent = (db: Database, id: string, d: string) =>
  db.absences.find((a) => !a.cancel && a.owner === id && a.from <= d && a.to >= d);
export function days(from: string, to: string) {
  const result: string[] = [];
  for (let d = from; d <= to; d = add(d, 1)) result.push(d);
  return result;
}
export const staffScope = (db: Database, role: Role, f: Filters) =>
  people(db, role).filter(
    (p) =>
      match(p, f) &&
      p.channel !== "Telesales" &&
      targetStart(db, p) &&
      targetStart(db, p) <= f.to &&
      (p.active === "Yes" || p.end > f.from),
  );
export function metrics(db: Database, ps: Person[], ds: string[], visitKind = "All") {
  const ids = new Set(ps.map((p) => p.id)),
    dates = new Set(ds);
  const records = db.visits
    .filter(
      (v) => visitKind === "All" || (visitKind === "Unplanned" ? !!v.unplanned : !v.unplanned),
    )
    .filter(
      (v) =>
        ids.has(v.owner) &&
        dates.has(v.date) &&
        v.mode === "Physical" &&
        v.status !== "Cancelled" &&
        on(db, person(db, v.owner)!, v.date),
    )
    .sort((a, b) => Number(b.status === "Completed") - Number(a.status === "Completed"));
  const dedup = (a: Visit[]) => [
    ...new Map(
      a
        .slice()
        .reverse()
        .map((v) => [v.date + v.customer, v]),
    ).values(),
  ];
  const plans = dedup(records.filter((v) => !v.unplanned)),
    done = dedup(records.filter((v) => v.status === "Completed"));
  const target = sum(
    ds.filter((d) => work(db, d)),
    (d) =>
      sum(ps, (p) => (on(db, p, d) && p.eligible === "Yes" && !absent(db, p.id, d) ? p.target : 0)),
  );
  return {
    target,
    plans,
    done,
    planned: done.filter((v) => !v.unplanned),
    unplanned: done.filter((v) => v.unplanned),
    missed: plans.filter((v) => v.date < TODAY && v.status !== "Completed"),
    revenue: sum(uniq(done.map((v) => v.customer)), (id) => expected(db, id)),
  };
}
export const achievement = (a: number, b: number) =>
  b ? { value: Math.round((a * 100) / b), up: a >= b } : null;
export const windowOpen = (db: Database, d: string, now = pakistanClock().now) => {
  const today = pakistanClock().today;
  return d > today && (d > add(today, 1) || now <= db.cfg.cutoff);
};
export const canCancel = (db: Database, role: Role, v: Visit) =>
  v.date >= pakistanClock().today &&
  v.status !== "Completed" &&
  v.status !== "Cancelled" &&
  (isAdmin(role) || (windowOpen(db, v.date) && (v.owner === me(db, role).id || management(role))));
export const canReport = (db: Database, role: Role, v: Visit) => {
  const today = pakistanClock().today;
  return (
    v.status !== "Cancelled" &&
    (isAdmin(role) ? v.date <= today : v.date === today && v.owner === me(db, role).id)
  );
};
export const canEditVisit = (db: Database, role: Role, v: Visit) =>
  !v.unplanned && (windowOpen(db, v.date) || canCancel(db, role, v));
export function visitCustomers(db: Database, role: Role, owner: string, type: string) {
  const ids = team(db, owner);
  return type === "New"
    ? db.leads.filter(
        (l) =>
          canRead(db, role, l) &&
          !l.archived &&
          !l.customer &&
          ids.includes(l.owner) &&
          person(db, l.owner)?.active === "Yes",
      )
    : db.customers.filter(
        (c) =>
          c.master &&
          ids.includes(c.owner) &&
          (role !== "Salesperson" || c.owner === me(db, role).id),
      );
}
export function validateRange(from: string, to: string) {
  must(
    from && to && to >= from && +date(to) - +date(from) <= 366 * 86400000,
    "Choose a range of at most one year",
  );
}
export const pending = (l: Lead) => !!l.follow && !l.done;
export const overdue = (l: Lead) => pending(l) && l.follow < TODAY;
export const priority = (l: Lead) =>
  l.done
    ? "Completed"
    : overdue(l)
      ? "Overdue"
      : l.follow === TODAY
        ? "Due Today"
        : l.follow === day(1)
          ? "Due Tomorrow"
          : pretty(l.follow);
export const leadMatch = (db: Database, role: Role, l: Lead, f: Partial<LeadFilters>) =>
  canRead(db, role, l) &&
  (!f.region || l.region === f.region) &&
  (!f.year || !l.createdAt || l.createdAt.startsWith(f.year)) &&
  [f.regionalManager, f.salesManager, f.branchManager].every(
    (id) => !id || team(db, id).includes(l.owner),
  ) &&
  (!f.person || l.owner === f.person) &&
  (!f.branch || l.branch === f.branch) &&
  (!f.area || (person(db, l.owner)?.area || "Central") === f.area);
export const dueOptions = ["All Due", "Overdue", "Today", "Tomorrow", "This Week", "Missing"];
export function isDue(l: Lead, due: string) {
  return (
    [
      true,
      overdue(l),
      pending(l) && l.follow === TODAY,
      pending(l) && l.follow === day(1),
      pending(l) && l.follow >= day(-1) && l.follow <= day(5),
      !pending(l),
    ][dueOptions.indexOf(due)] ?? true
  );
}
export function leadScope(db: Database, role: Role, f: Partial<LeadFilters>) {
  return db.leads.filter(
    (l) =>
      leadMatch(db, role, l, f) &&
      (!f.stage || l.stage === f.stage) &&
      (!f.product || l.amounts.some((a) => a.product === f.product && a.relevant)),
  );
}
export function leadStats(db: Database, role: Role, f: Partial<LeadFilters> = {}) {
  const inRange = (l: Lead) =>
    (!f.from && !f.to) ||
    (!!l.follow && (!f.from || l.follow >= f.from) && (!f.to || l.follow <= f.to));
  const all = leadScope(db, role, f).filter((l) => !l.archived && inRange(l)),
    open = all.filter((l) => !closed(l));
  return [
    all,
    open.filter((l) =>
      f.from || f.to
        ? !!l.close && (!f.from || l.close >= f.from) && (!f.to || l.close <= f.to)
        : l.close?.startsWith(f.month || MONTH),
    ),
    ...dueOptions.slice(1, 5).map((d) => open.filter((l) => isDue(l, d))),
  ];
}
export function filterLeads(db: Database, role: Role, f: LeadFilters) {
  return leadScope(db, role, f)
    .filter(
      (l) =>
        (f.tab === "Archived" ? l.archived : !l.archived && (f.tab !== "Unassigned" || !l.owner)) &&
        (f.view === "All Leads" ||
          (!closed(l) &&
            (f.view === "Follow-Up Agenda"
              ? pending(l) || f.due === "Missing"
              : l.close?.startsWith(f.month || MONTH)))) &&
        isDue(l, f.due) &&
        (!f.from || l.follow >= f.from) &&
        (!f.to || (l.follow && l.follow <= f.to)) &&
        [l.name, l.id, l.contact, l.phone, l.email, l.branch, l.action, l.stage, who(db, l.owner)]
          .join(" ")
          .toLowerCase()
          .includes((f.query || "").toLowerCase()),
    )
    .sort((a, b) => (a.follow || "9999").localeCompare(b.follow || "9999"));
}
export function similar(a: string, b: string) {
  const clean = (s: string) =>
      s
        .toUpperCase()
        .replace(/\b(PRIVATE|LIMITED|PVT|LTD|COMPANY|CO)\b/g, "")
        .replace(/[^A-Z0-9 ]/g, " ")
        .replace(/\s+/g, " ")
        .trim(),
    x = clean(a),
    y = clean(b);
  return (
    x.replaceAll(" ", "") === y.replaceAll(" ", "") ||
    uniq(x.split(" ")).filter((v) => y.split(" ").includes(v)).length /
      uniq((x + " " + y).split(" ")).length >=
      0.6
  );
}
export function accountsFor(db: Database, l: Lead | undefined, s: string) {
  const a = s
    .toUpperCase()
    .split(/[,\n]+/)
    .map((x) => x.trim())
    .filter(Boolean);
  must(
    a.every((n) => /^[A-Z]{3}-[A-Z]{3}-[A-Z0-9]+$/.test(n)),
    "Use the full customer account number",
  );
  must(a.length === uniq(a).length, "Duplicate account");
  must(
    !db.leads.some((x) => x !== l && x.accounts.some((n) => a.includes(n))),
    "Account is already attributed to another lead",
  );
  return uniq([...(l?.accounts || []), ...a]);
}
export function validateLead(
  db: Database,
  role: Role,
  x: FormValues,
  amounts: ProductAmount[],
  old?: Lead,
  prior?: Lead,
) {
  const s = x["stage"]!,
    r = (x["reason"] || "").trim(),
    o = x["owner"] ?? old?.owner ?? "";
  must(
    x["name"]?.trim() && x["contact"]?.trim() && (x["phone"]?.trim() || x["email"]?.trim()),
    "Company, contact and phone or email are required",
  );
  must(!x["email"] || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x["email"]), "Invalid contact email");
  must(
    !o || person(db, o)?.active === "Yes",
    "Choose an active owner within your reporting hierarchy",
  );
  const assessed = amounts.some((a) => a.relevant && a.expected !== "");
  must(
    amounts.every((a) => a.expected === "" || (a.total !== "" && +a.expected <= +a.total)),
    "Expected potential cannot exceed total potential",
  );
  must(
    !x["follow"] || x["follow"] === old?.follow || x["follow"] >= TODAY,
    "New follow-up dates must be today or future",
  );
  if (db.stages.slice(2, 5).includes(s)) {
    must(x["close"], "Target closing date is required from Qualified onwards");
    must(assessed, "Assess relevant product potential before qualification");
  }
  if (old && s !== old.stage) {
    must(!closed(old) || management(role), "A manager must reopen a closed lead");
    must(r, "A reason is required for a stage change");
  }
  must(s !== "Lost" || r, "Lost reason is required");
  must(s !== "On Hold" || (r && x["follow"]), "On Hold requires a reason and review date");
  must(!old || old.close === x["close"] || r, "Explain the target closing date change");
  must(
    !old || !pending(old) || old.follow === x["follow"] || r,
    "Explain the follow-up date change",
  );
  must(
    old ||
      !db.leads.some((l) => l !== prior && canRead(db, role, l) && similar(l.name, x["name"]!)) ||
      x["duplicate"]?.trim(),
    "A similar lead exists. Review matches and explain why this is a separate lead",
  );
  const branch = old?.branch || person(db, o)?.branch || x["branch"]!;
  must(
    !prior || isAdmin(role) || branch === prior.branch,
    "Archived references are restricted to the same branch",
  );
  const accounts = accountsFor(db, old, s === "Won" ? x["numbers"] || "" : "");
  let won = old?.won || "",
    frozen = old?.frozen || [];
  if (s === "Won") {
    must(accounts.length, "Link at least one account before marking Won");
    if (!won) {
      won = x["won"] || TODAY;
      must(won <= TODAY, "Won date cannot be in the future");
      must(isAdmin(role) || won === TODAY, "Only Admin can backdate the won date");
      must(assessed, "Assess expected potential before winning");
      frozen = amounts.map((a) => ({ ...a }));
    }
  }
  return { owner: o, branch, accounts, won, frozen };
}
export function validateFollowup(x: FormValues) {
  must(!x["date"] || x["date"] >= TODAY, "Next follow-up must be today or future");
  must(
    x["outcome"] !== "Reschedule" || (x["date"] && x["reason"]?.trim()),
    "Rescheduling requires a reason and a date",
  );
  must(!x["date"] || x["action"]?.trim(), "Next action is required");
}
export function validateEvidence(file: File, title: string, type: string) {
  must(file.size && file.size <= 2097152, "Each file must be at most 2 MB");
  must(
    /\.(pdf|docx?|xlsx?|pptx?|png|jpe?g|txt|eml|msg)$/i.test(file.name) && title.trim() && type,
    "Choose a supported document and title",
  );
}
export function validateCorrespondence(l: Lead, x: FormValues) {
  must(x["date"]! + "T" + x["time"]! <= TODAY + "T" + NOW, "Correspondence cannot be future dated");
  must(
    x["remarks"]?.trim() && x["subject"]?.trim(),
    "Subject and correspondence remarks are required",
  );
  const next = x["follow"] || l.follow;
  must(!next || next === l.follow || next >= TODAY, "Next follow-up must be today or future");
  must(
    next === l.follow || !pending(l) || x["complete"] || x["reason"]?.trim(),
    "Record the follow-up outcome or give a rescheduling reason",
  );
  return next;
}
