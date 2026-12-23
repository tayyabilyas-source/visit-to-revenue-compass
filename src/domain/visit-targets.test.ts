import { describe, expect, it } from "vitest";
import { Repository } from "../data/repository";
import { metrics, staffScope } from "./rules";

describe("Admin visit targets", () => {
  it("applies a daily target to active eligible users and updates report calculations", () => {
    const repo = new Repository();
    repo.saveVisitTargets("Admin", { owner: "all", target: "3" });
    const db = repo.snapshot(),
      f = { from: "2026-12-15", to: "2026-12-15" };
    expect(db.cfg.target).toBe(3);
    expect(db.staff.find((p) => p.id === "N01")!.target).toBe(0);
    expect(metrics(db, staffScope(db, "Admin", f), [f.from]).target).toBe(12);
    expect(metrics(db, staffScope(db, "Salesperson", f), [f.from]).target).toBe(3);
    const absent = { from: "2026-12-14", to: "2026-12-14", person: "S02" };
    expect(metrics(db, staffScope(db, "Admin", absent), [absent.from]).target).toBe(0);
    expect(metrics(db, staffScope(db, "Admin", f), ["2026-12-13"]).target).toBe(0);
    db.cfg.holidays = f.from;
    expect(metrics(db, staffScope(db, "Admin", f), [f.from]).target).toBe(0);
  });
  it("updates a single user's target without changing other users or the default", () => {
    const repo = new Repository(),
      before = repo.snapshot().staff.find((p) => p.id === "S02")!.target;
    repo.saveVisitTargets("Admin", { owner: "S01", target: "4" });
    expect(repo.snapshot().staff.find((p) => p.id === "S01")!.target).toBe(4);
    expect(repo.snapshot().staff.find((p) => p.id === "S02")!.target).toBe(before);
    expect(repo.snapshot().cfg.target).toBe(5);
  });
  it("rejects unauthorized changes, invalid counts and ineligible people before mutation", () => {
    const repo = new Repository(),
      before = repo.snapshot().staff.map((p) => p.target);
    expect(() => repo.saveVisitTargets("Manager", { owner: "all", target: "3" })).toThrow(
      "You do not have permission",
    );
    for (const target of ["", "-1", "2.5", "101", "invalid"])
      expect(() => repo.saveVisitTargets("Admin", { owner: "all", target })).toThrow(
        "whole number",
      );
    expect(() => repo.saveVisitTargets("Admin", { owner: "N01", target: "3" })).toThrow(
      "Choose an active target-eligible user",
    );
    expect(repo.snapshot().staff.map((p) => p.target)).toEqual(before);
  });
});
