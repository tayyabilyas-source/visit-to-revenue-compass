import { describe, it, expect } from "vitest";
import { Repository, freshDatabase } from "../data/repository";
import { leadAnalytics, analyticsVisits } from "./lead-analytics";
import { days, metrics, staffScope, leadScope } from "./rules";
describe("Expanded lead reporting", () => {
  it("computes totals and rates from scoped records without inventing timestamps", () => {
    const db = freshDatabase(),
      leads = leadScope(db, "Admin", {}).filter((l) => !l.archived),
      r = leadAnalytics(db, leads);
    expect(r.total).toBe(11);
    expect(r.tpr).toBe(390000);
    expect(r.tcr).toBe(195000);
    expect(r.newest).toBeNull();
    expect(r.lastActivity).toBeNull();
    expect(r.responseDays).toBeNull();
    expect(r.stages.reduce((n, r) => n + r.count, 0)).toBe(11);
    expect(r.rates[0]!.count).toBe(2);
    expect(r.rates[2]!.count).toBe(1);
    expect(r.opportunities.find((r) => r.label === "Not recorded")!.count).toBe(11);
  });
  it("planned and unplanned report filters use the same target and partition completed visits", () => {
    const db = freshDatabase(),
      f = { from: "2026-12-09", to: "2026-12-15" },
      ps = staffScope(db, "Admin", f),
      ds = days(f.from, f.to),
      all = metrics(db, ps, ds),
      planned = metrics(db, ps, ds, "Planned"),
      unplanned = metrics(db, ps, ds, "Unplanned");
    expect(planned.target).toBe(all.target);
    expect(unplanned.target).toBe(all.target);
    expect(planned.done.length + unplanned.done.length).toBe(all.done.length);
    expect(planned.done.every((v) => !v.unplanned)).toBe(true);
    expect(unplanned.done.every((v) => v.unplanned)).toBe(true);
    expect(unplanned.plans).toHaveLength(0);
  });
  it("stores reference-profile fields, account attribution, extra contacts and audit dates", () => {
    const repo = new Repository();
    const id = repo.saveLead(
      "Admin",
      {
        name: "Distinct Test Logistics",
        contact: "Primary",
        phone: "03000000000",
        email: "",
        owner: "S01",
        branch: "Sample Central",
        stage: "New",
        close: "",
        follow: "",
        action: "",
        reason: "",
        duplicate: "",
        numbers: "",
        leadType: "Existing",
        region: "Test Region",
        zone: "Central",
        area: "Test Area",
        contactRole: "Buyer",
        referredBy: "Referral",
        parentCode: "P1",
        accountNo: "AAA-BBB-999",
        opportunityType: "Current",
        opportunityTimeline: "December",
        competitor: "Test Competitor",
        crossSelling: "Yes",
        contactsIncluded: "yes",
        extraName0: "Secondary",
        extraRole0: "Approver",
        extraEmail0: "secondary@example.invalid",
      },
      [{ product: "Domestic", total: 2000, expected: 1000, relevant: true }],
    );
    const lead = repo.snapshot().leads.find((l) => l.id === id)!;
    expect(lead).toMatchObject({
      region: "Test Region",
      area: "Test Area",
      contactRole: "Buyer",
      crossSelling: "Yes",
      opportunityType: "Current",
      accountNo: "AAA-BBB-999",
    });
    expect(lead.accounts).toContain("AAA-BBB-999");
    expect(lead.additionalContacts?.[0]?.name).toBe("Secondary");
    expect(lead.createdAt).toBe("2026-12-15T15:30+05:00");
    expect(leadAnalytics(repo.snapshot(), [lead]).newest).toBe(lead.createdAt);
  });
  it("manager hierarchy and monthly activity filters do not include another team", () => {
    const db = freshDatabase(),
      records = analyticsVisits(db, { month: "2026-12", salesManager: "M01" });
    expect(records.every((v) => v.owner !== "S03")).toBe(true);
    expect(leadScope(db, "Admin", { salesManager: "M01" }).every((l) => l.owner !== "S03")).toBe(
      true,
    );
  });
});
