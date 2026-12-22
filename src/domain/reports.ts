import type { Database, Role, Lead, Filters, Person, FormValues } from "./model";
import {
  allowed,
  match,
  TODAY,
  MONTH,
  amount,
  must,
  person,
  team,
  day,
  date,
  canRead,
  management,
  me,
} from "./rules";

export function parseCSV(text: string) {
  const rows: string[][] = [];
  let r: string[] = [],
    s = "",
    q = false;
  for (let i = 0; i < text.length; i++) {
    const a = text[i];
    if (a === '"') {
      if (q && text[i + 1] === '"') {
        s += '"';
        i++;
      } else q = !q;
    } else if (!q && [",", "\n", "\r"].includes(a!)) {
      r.push(s.trim());
      s = "";
      if (a !== ",") {
        if (r.some(Boolean)) rows.push(r);
        r = [];
        if (a === "\r" && text[i + 1] === "\n") i++;
      }
    } else s += a;
  }
  must(!q, "Invalid CSV");
  r.push(s.trim());
  if (r.some(Boolean)) rows.push(r);
  return rows;
}
export const csvText = (rows: unknown[][]) =>
  rows
    .map((a) =>
      a
        .map(
          (v) =>
            '"' +
            String(v ?? "")
              .replace(/^[=+@-]/, "'$&")
              .replaceAll('"', '""') +
            '"',
        )
        .join(","),
    )
    .join("\r\n");
export const revenueHeaders = ["Month", "Account Number", "Product", "Revenue"];
export function parseRevenue(db: Database, text: string) {
  const rows = parseCSV(text),
    headers = (rows.shift() || []).map((h) => h.toUpperCase()),
    idx = revenueHeaders.map((s) => headers.indexOf(s.toUpperCase()));
  must(!idx.includes(-1), "Required columns: Month, Account Number, Product, Revenue");
  const updates: Record<string, number> = {};
  for (const r of rows) {
    const [m = "", rawAccount = "", p = "", v = ""] = idx.map((j) => r[j] || ""),
      a = rawAccount.toUpperCase(),
      prod = db.products.find((s, i) =>
        [s, db.short[i]].some((n) => n?.toLowerCase() === p.toLowerCase()),
      );
    must(
      /^\d{4}-(0[1-9]|1[0-2])$/.test(m) && /^[A-Z]{3}-[A-Z]{3}-[A-Z0-9]+$/.test(a) && prod,
      "Invalid month, account or product",
    );
    must(v && v !== "-", "Numeric value is required");
    const value = Number(v.replaceAll(",", ""));
    must(Number.isFinite(value) && value >= 0, "Expected a non-negative number");
    const k = [m, a, prod].join("|");
    must(!(k in updates), "Duplicate month/account/product in file");
    updates[k] = value;
  }
  return updates;
}
export function acquisitionMonths(m: string) {
  return Array.from({ length: 6 }, (_, i) => {
    const d = date(m + "-01");
    d.setUTCMonth(d.getUTCMonth() + i);
    return d.toISOString().slice(0, 7);
  });
}
export function acquisitionRow(db: Database, l: Lead, month: string, product = "") {
  const months = acquisitionMonths(month),
    base = amount(l.frozen, product);
  const values = months.map((d) => {
    const a = l.accounts
      .flatMap((account) =>
        (product ? [product] : db.products).map((p) => db.actuals[[d, account, p].join("|")]),
      )
      .filter((n): n is number => n !== undefined);
    return a.length ? a.reduce((s, v) => s + v, 0) : null;
  });
  return {
    months,
    base,
    values,
    achievements: values.map((v) =>
      v === null || !base ? "—" : ((100 * v) / base).toFixed(1) + "%",
    ),
    partial: months.map((d, i) => d === MONTH || (!i && !l.won.endsWith("-01"))),
  };
}
export const periods = ["October 2026", "November 2026"];
export function movement(
  db: Database,
  customerId: string,
  current: string,
  baseline: string,
  expected: number,
) {
  const a = db.movementData[customerId]?.[periods.indexOf(current)],
    b = db.movementData[customerId]?.[periods.indexOf(baseline)],
    missing = a == null || b == null,
    delta = missing || current === baseline ? null : a - b;
  return {
    baseline: b,
    current: a,
    delta,
    change: !b || delta === null ? "—" : ((delta * 100) / b).toFixed(1) + "%",
    status: missing
      ? "Data unavailable"
      : current === baseline
        ? "Periods not comparable"
        : b === 0 && a > 0
          ? "Activated / resumed business"
          : Math.abs(delta!) <= db.cfg.tolerance
            ? "No change"
            : delta! > 0
              ? "Growth"
              : "Decline",
    achievement: expected && a != null ? ((100 * a) / expected).toFixed(1) + "%" : "—",
  };
}
export function lastPhysicalVisit(db: Database, role: Role, id: string, f: Filters) {
  return db.visits
    .filter(
      (v) =>
        allowed(db, role, v.owner) &&
        v.customer === id &&
        v.status === "Completed" &&
        v.mode === "Physical" &&
        v.date >= f.from &&
        v.date <= f.to,
    )
    .map((v) => v.date)
    .sort()
    .at(-1);
}
export const scopedCustomers = (db: Database, role: Role, f: Filters) =>
  db.customers.filter((c) => allowed(db, role, c.owner) && match(person(db, c.owner), f));
export interface HierarchyRow {
  key: string;
  name: string;
  level: string;
  members: Person[];
  ancestors: string[];
  person?: Person | undefined;
  exported: string[];
  node: { level: string; ownOnly: boolean };
}
export function hierarchy(db: Database, ps: Person[]) {
  const rows: HierarchyRow[] = [];
  function node(
    level: string,
    key: string,
    name: string,
    members: Person[],
    ancestors: string[] = [],
    p?: Person,
  ) {
    const area = members[0]?.area || "",
      branch = members[0]?.branch || "",
      own = level === "person";
    const exported =
      level === "national"
        ? ["National Total", "", "", "", ""]
        : level === "area"
          ? [area + " Subtotal", "", "", "", ""]
          : level === "city"
            ? [area, branch + " Subtotal", "", "", ""]
            : [
                area,
                branch,
                p!.name + " - " + p!.id + " — " + (own ? "Own Visits" : "Subtotal"),
                p!.designation,
                own ? (p!.active === "Yes" ? "Active" : "Inactive - " + p!.end) : "",
              ];
    rows.push({
      level,
      key,
      name,
      members,
      ancestors,
      person: p,
      exported,
      node: { level, ownOnly: own },
    });
    return ancestors.concat(key);
  }
  if (ps.length) {
    const root = node("national", "root", "National Total", ps);
    for (const a of new Set(ps.map((p) => p.area))) {
      const ap = ps.filter((p) => p.area === a),
        ar = node("area", "a" + a, a + " Subtotal", ap, root);
      for (const b of new Set(ap.map((p) => p.branch))) {
        const bp = ap.filter((p) => p.branch === b),
          br = node("city", "b" + a + b, b + " Subtotal", bp, ar);
        function member(p: Person, path: string[]) {
          const sub = bp.filter((q) => q.manager === p.id),
            next = sub.length
              ? node(
                  "manager",
                  "m" + p.id,
                  p.name + " — Subtotal",
                  bp.filter((q) => team(db, p.id).includes(q.id)),
                  path,
                  p,
                )
              : path;
          node("person", p.id, p.name + " · " + p.id + " — Own Visits", [p], next, p);
          sub.forEach((q) => member(q, next));
        }
        bp.filter((p) => !bp.some((q) => q.id === p.manager)).forEach((p) => member(p, br));
      }
    }
  }
  return rows;
}
export function hierarchySearch(r: HierarchyRow, query: string) {
  const q = query.trim().toLowerCase();
  return (
    !q ||
    (r.level === "person" &&
      q
        .split(/\s+/)
        .every((w) =>
          ["active", "inactive"].includes(w)
            ? (r.person!.active === "Yes" ? "active" : "inactive") === w
            : [r.name, r.person!.designation, r.person!.branch, r.person!.area, r.person!.end]
                .join(" ")
                .toLowerCase()
                .includes(w),
        ))
  );
}
export function validateAbsence(db: Database, role: Role, x: FormValues, oldId?: number) {
  const a = db.absences.find((a) => a.id === oldId);
  must(x["owner"], "Choose an active team member");
  must(
    role === "Admin" || (a ? x["from"]! > TODAY : x["from"]! >= TODAY),
    "Today and past absence days are locked. Only administrators can correct them.",
  );
  must(x["from"]! <= x["to"]!, "Through date must be on or after From date");
  must(
    !db.absences.some(
      (r) =>
        r !== a && !r.cancel && r.owner === x["owner"] && r.from <= x["to"]! && r.to >= x["from"]!,
    ),
    "This member already has an absence covering these dates",
  );
}
export function validateUser(db: Database, x: FormValues, old?: Person) {
  must(x["id"]?.trim() && x["name"]?.trim(), "User ID and name are required");
  must(old || !person(db, x["id"]!), "Duplicate User ID: " + x["id"]);
  must(
    !db.staff.some((a) => a !== old && a.email.toLowerCase() === x["email"]?.toLowerCase()),
    "Duplicate email: " + x["email"],
  );
  must(!team(db, x["id"]!).includes(x["manager"]!), "Reporting hierarchy contains a cycle");
  must(
    x["eligible"] !== "Yes" ||
      ["Administration", "Telesales"].includes(x["channel"]!) ||
      x["start"],
    "Select an active date for target-eligible members",
  );
  must(x["active"] === "Yes" || x["end"], "Select an inactive date when marking a user inactive");
}
export function previewImport(db: Database, kind: string, text: string, filename: string) {
  const rows = parseCSV(text),
    heads = rows.shift() || [];
  must(
    db.templates[kind]!.every((v) => heads.includes(v)),
    "Required columns: " + db.templates[kind]!.join(", "),
  );
  const seen = new Set(),
    issues: (string | number)[][] = [];
  let duplicates = 0;
  rows.forEach((r, i) => {
    const key = JSON.stringify(r);
    if (r.length !== heads.length)
      issues.push([filename, i + 2, "CSV width mismatch at row " + (i + 2)]);
    else if (seen.has(key)) duplicates++;
    else seen.add(key);
  });
  return { heads, rows, accepted: seen.size, duplicates, issues };
}
