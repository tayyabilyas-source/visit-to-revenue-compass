import { describe, expect, it } from "vitest";
import { freshDatabase, Repository } from "../data/repository";
import { quickDateRanges } from "./date-ranges";
import { coverageTree, sortCoverage, type CoverageNode } from "./team-coverage";
import { days, staffScope, metrics } from "./rules";

describe("HOD date ranges and regional performance", () => {
  it("Last Month covers the full calendar month, including year and leap-year boundaries", () => {
    expect(quickDateRanges("2026-12-22").at(-1)).toEqual({
      label: "Last Month",
      from: "2026-11-01",
      to: "2026-11-30",
    });
    expect(quickDateRanges("2027-01-02").at(-1)).toEqual({
      label: "Last Month",
      from: "2026-12-01",
      to: "2026-12-31",
    });
    expect(quickDateRanges("2024-03-01").at(-1)?.to).toBe("2024-02-29");
  });
  it("groups region to zones to individual users and respects staff/date filters", () => {
    const db = freshDatabase(),
      dates = days("2026-12-09", "2026-12-15"),
      ps = staffScope(db, "National", { from: dates[0]!, to: dates.at(-1)! });
    ps.forEach((p) => (p.region = p.area === "Central" ? "North" : "East"));
    const nodes = coverageTree(db, ps, dates);
    const flatten = (rows: CoverageNode[]): CoverageNode[] =>
      rows.flatMap((n) => [n, ...flatten(n.children)]);
    const all = flatten(nodes);
    const north = nodes.find((n) => n.label === "North")!;
    expect(north).toMatchObject({ target: 25, completed: 14, percentage: 56 });
    expect(all.find((n) => n.kind === "Person" && n.label === "Sample Rep A")).toMatchObject({
      target: 10,
      completed: 6,
      percentage: 60,
    });
    expect(all.some((n) => n.kind === "Zone")).toBe(true);
    expect(nodes.every((n) => n.children.every((z) => z.kind === "Zone"))).toBe(true);
    expect(
      nodes.every((n) =>
        n.children.every((z) =>
          z.children.every((p) => p.kind === "Person" && p.children.length === 0),
        ),
      ),
    ).toBe(true);
    expect(all.filter((n) => n.kind === "Person")).toHaveLength(ps.length);
    expect(all.find((n) => n.kind === "Person" && n.label.includes("HOD"))?.percentage).toBeNull();
    const filtered = coverageTree(
      db,
      ps.filter((p) => p.id === "S03"),
      dates,
    );
    const m = metrics(
      db,
      ps.filter((p) => p.id === "S03"),
      dates,
    );
    expect(filtered).toHaveLength(1);
    expect(filtered[0]).toMatchObject({ target: m.target, completed: m.done.length });
    expect(flatten(filtered).some((n) => n.label === "Sample Rep A")).toBe(false);
    expect(sortCoverage(nodes)[0]?.label).toBe("East");
    expect(sortCoverage(nodes, true)[0]?.label).toBe("North");
  });
  it("deduplicates completed customer/date at parent levels and labels area fallbacks", () => {
    const db = freshDatabase(),
      date = "2026-12-15",
      ps = db.staff.filter((p) => ["S01", "S02"].includes(p.id));
    db.visits = ps.map((p, i) => ({
      ...db.visits[0]!,
      id: i,
      owner: p.id,
      customer: "CU1",
      date,
      status: "Completed",
      mode: "Physical",
    }));
    expect(coverageTree(db, ps, [date])[0]).toMatchObject({
      label: "Central · Area",
      completed: 1,
    });
  });
  it("HOD plans belong to HOD and can be reported immediately without restricting company scope", () => {
    const repo = new Repository(),
      x = {
        owner: "N01",
        customer: "SL000001",
        date: "2026-12-15",
        time: "15:30",
        type: "New",
        purpose: "Acquisition",
        mode: "Physical",
      };
    expect(repo.snapshot().staff.find((p) => p.id === "N01")).toMatchObject({
      name: "Sample HOD",
      designation: "HOD",
    });
    expect(() => repo.saveVisit("National", { ...x, owner: "S01" })).toThrow(
      "HOD can manage only their own visit plans",
    );
    repo.saveVisit("National", x);
    const v = repo.snapshot().visits.at(-1)!;
    repo.saveVisit(
      "National",
      {
        time: "15:30",
        status: "Completed",
        latitude: "24.86",
        longitude: "67.01",
        locationAccuracy: "10",
        locationCapturedAt: "2026-12-15T10:30:00Z",
      },
      v.id,
      true,
    );
    expect(v).toMatchObject({ owner: "N01", status: "Completed" });
    expect(
      staffScope(repo.snapshot(), "National", { from: x.date, to: x.date }).map((p) => p.id),
    ).toContain("S03");
  });
});
