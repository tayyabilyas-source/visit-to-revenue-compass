import type { Database, Filters, Role, Visit } from "./model";
import { leadMatch, person, uniq, customer, expected } from "./rules";
export function visitRevenueSummary(db: Database, visits: Visit[]) {
  const ids = uniq(visits.map((v) => v.customer));
  return {
    potential: ids.reduce((sum, id) => {
      const c = customer(db, id);
      return (
        sum +
        (c && "amounts" in c
          ? c.amounts.reduce((s, a) => s + Number(a.total || 0), 0)
          : Number(c?.total || 0))
      );
    }, 0),
    committed: ids.reduce((sum, id) => sum + expected(db, id), 0),
  };
}
export function activitySummary(db: Database, completed: Visit[]) {
  return uniq(["Acquisition", "Development", "Retention", ...completed.map((v) => v.purpose)]).map(
    (label) => {
      const visits = completed.filter((v) => v.purpose === label);
      return {
        label,
        count: visits.length,
        visits,
        ...visitRevenueSummary(db, visits),
      };
    },
  );
}
export function dashboardLeads(db: Database, role: Role, filters: Filters) {
  return db.leads.filter((l) => {
    const activityDate = l.follow || l.won || l.close;
    return (
      leadMatch(db, role, l, filters) &&
      (!filters.designation || person(db, l.owner)?.designation === filters.designation) &&
      !!activityDate &&
      activityDate >= filters.from &&
      activityDate <= filters.to
    );
  });
}
export function distribution(labels: string[], values: string[]) {
  return uniq([...labels, ...values]).map((label) => {
    const count = values.filter((v) => v === label).length;
    return { label, count, percentage: values.length ? (count * 100) / values.length : 0 };
  });
}
export function dashboardBreakdowns(
  db: Database,
  role: Role,
  filters: Filters,
  completed: Visit[],
) {
  const leads = dashboardLeads(db, role, filters).filter((l) => !l.archived);
  return {
    customers: distribution(
      Object.keys(db.types),
      completed.map((v) => v.type),
    ),
    visits: distribution(
      uniq(Object.values(db.types).flat()),
      completed.map((v) => v.purpose),
    ),
    leads: distribution(
      db.stages,
      leads.map((l) => l.stage),
    ),
  };
}
