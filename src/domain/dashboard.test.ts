import { describe, expect, it } from "vitest";
import { freshDatabase } from "../data/repository";
import {
  dashboardBreakdowns,
  dashboardLeads,
  distribution,
  activitySummary,
  visitRevenueSummary,
} from "./dashboard";
import { days, metrics, staffScope } from "./rules";
describe("Filtered dashboard distributions", () => {
  it("visit revenue counts a customer once across dates and activity types", () => {
    const db = freshDatabase(),
      v = { ...db.visits[0]!, customer: "CU1", purpose: "Acquisition", status: "Completed" };
    expect(
      visitRevenueSummary(db, [
        v,
        { ...v, id: v.id + 1, date: "2026-12-15", purpose: "Retention" },
      ]),
    ).toEqual({ potential: 30000, committed: 10000 });
    expect(visitRevenueSummary(db, [])).toEqual({ potential: 0, committed: 0 });
    const lead = db.leads.find((l) => l.id === "SL000001")!;
    expect(visitRevenueSummary(db, [{ ...v, customer: lead.id }])).toEqual({
      potential: 10000,
      committed: 5000,
    });
  });
  it("activity counts retain repeated visits while potential and committed revenue count each customer once", () => {
    const db = freshDatabase(),
      v = { ...db.visits[0]!, customer: "CU1", purpose: "Development", status: "Completed" };
    const result = activitySummary(db, [v, { ...v, id: v.id + 1, date: "2026-12-15" }]);
    expect(result.find((r) => r.label === "Development")).toMatchObject({
      count: 2,
      potential: 30000,
      committed: 10000,
    });
    expect(result.find((r) => r.label === "Retention")).toMatchObject({
      count: 0,
      potential: 0,
      committed: 0,
    });
  });
  it("shows all stages, counts and percentages even when a stage has no leads", () => {
    const db = freshDatabase(),
      f = { from: "2026-12-09", to: "2026-12-15" },
      m = metrics(db, staffScope(db, "Salesperson", f), days(f.from, f.to)),
      r = dashboardBreakdowns(db, "Salesperson", f, m.done);
    expect(r.leads.map((r) => r.label)).toEqual(db.stages);
    expect(r.leads.find((r) => r.label === "Negotiation")).toEqual({
      label: "Negotiation",
      count: 1,
      percentage: 50,
    });
    expect(r.leads.find((r) => r.label === "Qualified")).toEqual({
      label: "Qualified",
      count: 1,
      percentage: 50,
    });
    expect(r.leads.find((r) => r.label === "Lost")).toEqual({
      label: "Lost",
      count: 0,
      percentage: 0,
    });
    expect(r.customers.reduce((s, r) => s + r.count, 0)).toBe(m.done.length);
    expect(r.visits.reduce((s, r) => s + r.count, 0)).toBe(m.done.length);
  });
  it("enforces owner, dates, and organization filters on the activity browser and lead chart", () => {
    const db = freshDatabase(),
      f = { from: "2026-12-16", to: "2026-12-16" };
    expect(dashboardLeads(db, "Salesperson", f).map((l) => l.id)).toEqual(["SL000003"]);
    expect(dashboardLeads(db, "Salesperson", { ...f, branch: "Sample East" })).toEqual([]);
    expect(dashboardLeads(db, "Salesperson", { ...f, person: "S02" })).toEqual([]);
  });
  it("empty and zero-count groups show 0% without invalid percentages", () => {
    expect(distribution(["New", "Won"], [])).toEqual([
      { label: "New", count: 0, percentage: 0 },
      { label: "Won", count: 0, percentage: 0 },
    ]);
  });
});
