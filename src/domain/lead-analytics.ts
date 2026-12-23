import type { Database, Lead, LeadFilters, Role } from "./model";
import { amount, uniq, TODAY, NOW, days, add, date, staffScope, metrics, team } from "./rules";
export function analyticsVisits(db: Database, f: Partial<LeadFilters>, role: Role = "Admin") {
  const month = f.month || TODAY.slice(0, 7),
    end = date(month + "-01");
  end.setUTCMonth(end.getUTCMonth() + 1);
  const filters = {
    from: f.from || month + "-01",
    to: f.to || add(end.toISOString().slice(0, 10), -1),
    area: f.area,
    branch: f.branch,
    person: f.person,
  };
  const ps = staffScope(db, role, filters).filter(
    (p) =>
      [f.regionalManager, f.salesManager, f.branchManager].every(
        (id) => !id || team(db, id).includes(p.id),
      ) &&
      (!f.region || db.leads.some((l) => l.owner === p.id && l.region === f.region)),
  );
  return metrics(db, ps, days(filters.from, filters.to)).done;
}
export const leadPotential = (l: Lead) => l.amounts.reduce((s, a) => s + Number(a.total || 0), 0);
const mean = (a: number[]) => (a.length ? a.reduce((s, n) => s + n, 0) / a.length : null);
const elapsed = (from: string | undefined, to: string | undefined) =>
  from && to && Number.isFinite(Date.parse(from)) && Number.isFinite(Date.parse(to))
    ? Math.max(0, (Date.parse(to) - Date.parse(from)) / 86400000)
    : null;
export function leadAnalytics(db: Database, leads: Lead[]) {
  const total = leads.length,
    tpr = leads.reduce((s, l) => s + leadPotential(l), 0),
    tcr = leads.reduce((s, l) => s + amount(l.amounts), 0),
    won = leads.filter((l) => l.stage === "Won"),
    lost = leads.filter((l) => l.stage === "Lost"),
    responded = leads.filter((l) => !!l.firstResponseAt),
    sum = (a: Lead[]) => a.reduce((s, l) => s + leadPotential(l), 0),
    rate = (a: number, b: number) => (b ? (a * 100) / b : null);
  const latest = (a: (string | undefined)[]) =>
    a
      .filter((v): v is string => !!v)
      .sort()
      .at(-1) || null;
  const now = TODAY + "T" + NOW + "+05:00",
    group = (labels: string[], key: (l: Lead) => string) =>
      uniq([...labels, ...leads.map(key)]).map((label) => {
        const rows = leads.filter((l) => key(l) === label);
        return {
          label,
          count: rows.length,
          tpr: sum(rows),
          tcr: rows.reduce((s, l) => s + amount(l.amounts), 0),
          aging: mean(
            rows.map((l) => elapsed(l.createdAt, now)).filter((v): v is number => v !== null),
          ),
        };
      });
  const products = db.products.map((label) => {
    const rows = leads.filter((l) => l.amounts.some((a) => a.product === label && a.relevant));
    return {
      label,
      count: rows.length,
      tpr: rows.reduce(
        (s, l) =>
          s +
          l.amounts
            .filter((a) => a.product === label && a.relevant)
            .reduce((s, a) => s + Number(a.total || 0), 0),
        0,
      ),
      tcr: rows.reduce((s, l) => s + amount(l.amounts, label), 0),
    };
  });
  return {
    total,
    tpr,
    tcr,
    newest: latest(leads.map((l) => l.createdAt)),
    lastActivity: latest(leads.map((l) => l.lastActivityAt)),
    undated: leads.filter((l) => !l.createdAt).length,
    rates: [
      {
        label: "Lead Conversion Rate",
        count: won.length,
        revenue: sum(won),
        countRate: rate(won.length, total),
        revenueRate: rate(sum(won), tpr),
      },
      {
        label: "Lead Response Rate",
        count: responded.length,
        revenue: sum(responded),
        countRate: rate(responded.length, total),
        revenueRate: rate(sum(responded), tpr),
      },
      {
        label: "Opportunity Churn Rate",
        count: lost.length,
        revenue: sum(lost),
        countRate: rate(lost.length, total),
        revenueRate: rate(sum(lost), tpr),
      },
    ],
    responseDays: mean(
      responded
        .map((l) => elapsed(l.createdAt, l.firstResponseAt))
        .filter((v): v is number => v !== null),
    ),
    winAverage: mean(won.map(leadPotential)),
    winMin: won.length ? Math.min(...won.map(leadPotential)) : null,
    winMax: won.length ? Math.max(...won.map(leadPotential)) : null,
    stages: group(db.stages, (l) => l.stage),
    opportunities: group(
      ["Current", "Future", "Not recorded"],
      (l) => l.opportunityType || "Not recorded",
    ),
    products,
  };
}
