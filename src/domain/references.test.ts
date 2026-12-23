import { describe, expect, it } from "vitest";
import { freshDatabase } from "../data/repository";
import { linkedLeads, referenceTarget } from "./references";
import { analyticsVisits } from "./lead-analytics";

describe("Scoped record navigation", () => {
  it("resolves direct leads, customers and customer-account relationships", () => {
    const db = freshDatabase();
    expect(referenceTarget(db, "Admin", "SL000007")).toMatchObject({
      kind: "lead",
      id: "SL000007",
    });
    expect(referenceTarget(db, "Admin", "CU1")).toMatchObject({ kind: "customer", id: "CU1" });
    expect(linkedLeads(db, "Admin", "CU1").map((l) => l.id)).toContain("SL000007");
    const l = db.leads.find((l) => l.id === "SL000007")!;
    l.customer = "";
    l.accounts = [db.customers.find((c) => c.id === "CU1")!.account];
    expect(linkedLeads(db, "Admin", "CU1").map((l) => l.id)).toContain(l.id);
    expect(linkedLeads(db, "Admin", "missing")).toEqual([]);
  });
  it("does not link records outside sales-agent ownership", () => {
    const db = freshDatabase(),
      other = db.leads.find((l) => l.owner === "S03")!,
      customer = db.customers.find((c) => c.owner === "S03")!;
    expect(referenceTarget(db, "Salesperson", other.id)).toBeNull();
    expect(referenceTarget(db, "Salesperson", customer.id)).toBeNull();
    expect(linkedLeads(db, "Salesperson", customer.id)).toEqual([]);
    expect(linkedLeads(db, "Salesperson", "CU1").every((l) => l.owner === "S01")).toBe(true);
  });
  it("keeps expanded analytics within the selected role even with a foreign-person filter", () => {
    const db = freshDatabase();
    const own = analyticsVisits(db, { month: "2026-12" }, "Salesperson");
    expect(own.length).toBeGreaterThan(0);
    expect(own.every((v) => v.owner === "S01")).toBe(true);
    expect(analyticsVisits(db, { month: "2026-12", person: "S03" }, "Salesperson")).toEqual([]);
    expect(
      analyticsVisits(db, { month: "2026-12" }, "Manager").every((v) => v.owner !== "S03"),
    ).toBe(true);
    expect(analyticsVisits(db, { month: "2026-12" }, "National")).toEqual(
      analyticsVisits(db, { month: "2026-12" }, "Admin"),
    );
  });
});
