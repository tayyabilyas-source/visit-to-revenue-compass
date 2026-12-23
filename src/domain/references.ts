import type { Database, Role } from "./model";
import { allowed, canRead } from "./rules";
export function linkedLeads(db: Database, role: Role, id: string) {
  const c = db.customers.find((c) => c.id === id);
  return db.leads
    .filter(
      (l) =>
        canRead(db, role, l) &&
        (l.id === id || l.customer === id || (!!c?.account && l.accounts.includes(c.account))),
    )
    .sort((a, b) => Number(a.archived) - Number(b.archived));
}
export function referenceTarget(db: Database, role: Role, id: string) {
  const lead = db.leads.find((l) => l.id === id);
  if (lead)
    return canRead(db, role, lead) ? { kind: "lead" as const, id: lead.id, name: lead.name } : null;
  const customer = db.customers.find((c) => c.id === id);
  return customer && allowed(db, role, customer.owner)
    ? { kind: "customer" as const, id: customer.id, name: customer.name }
    : null;
}
