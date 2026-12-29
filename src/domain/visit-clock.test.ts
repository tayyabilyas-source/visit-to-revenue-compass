import { afterEach, describe, expect, it, vi } from "vitest";
import { Repository, freshDatabase } from "../data/repository";
import { pakistanClock } from "./pakistan-clock";
import { canReport, refreshClock, TODAY, NOW, MONTH, windowOpen } from "./rules";

afterEach(() => {
  vi.setSystemTime(new Date("2026-12-15T10:30:00Z"));
  refreshClock();
});

describe("Live PKT visit reporting", () => {
  it("uses the Pakistan date across UTC midnight boundaries", () => {
    expect(pakistanClock(new Date("2026-12-21T20:05:00Z"))).toEqual({
      today: "2026-12-22",
      now: "01:05",
    });
    vi.setSystemTime(new Date("2026-12-31T20:01:00Z"));
    refreshClock();
    expect([TODAY, NOW, MONTH]).toEqual(["2027-01-01", "01:01", "2027-01"]);
  });
  it.each(["Completed", "Could Not Complete"])(
    "saves an on-the-spot manager plan and immediately records %s",
    (status) => {
      vi.setSystemTime(new Date("2026-12-22T10:50:00Z"));
      const repo = new Repository();
      repo.saveVisit("Manager", {
        owner: "M01",
        customer: "SL000002",
        date: "2026-12-22",
        time: "15:50",
        type: "New",
        purpose: "Acquisition",
        mode: "Physical",
      });
      const v = repo.snapshot().visits.at(-1)!;
      expect(canReport(repo.snapshot(), "Manager", v)).toBe(true);
      expect(canReport(repo.snapshot(), "Salesperson", v)).toBe(false);
      expect(() =>
        repo.saveVisit(
          "Manager",
          { time: "15:51", status, reason: "Customer unavailable" },
          v.id,
          true,
        ),
      ).toThrow("Actual visit time cannot be in the future");
      repo.saveVisit(
        "Manager",
        {
          time: "15:50",
          status,
          reason: "Customer unavailable",
          remarks: "On site",
          latitude: "24.86",
          longitude: "67.01",
          locationAccuracy: "10",
          locationCapturedAt: "2026-12-22T10:50:00Z",
        },
        v.id,
        true,
      );
      expect(repo.snapshot().visits.find((r) => r.id === v.id)).toMatchObject({
        status: status === "Completed" ? "Completed" : "Not Completed",
        actual: "15:50",
      });
    },
  );
  it("keeps future, cancelled and other-owner outcomes restricted", () => {
    vi.setSystemTime(new Date("2026-12-22T10:50:00Z"));
    const db = freshDatabase(),
      v = { ...db.visits[0]!, owner: "M01", date: "2026-12-22", status: "Planned" };
    expect(canReport(db, "Manager", { ...v, date: "2026-12-23" })).toBe(false);
    expect(canReport(db, "Manager", { ...v, date: "2026-12-21" })).toBe(false);
    expect(canReport(db, "Manager", { ...v, owner: "S01" })).toBe(false);
    expect(canReport(db, "Manager", { ...v, status: "Cancelled" })).toBe(false);
    expect(canReport(db, "Admin", { ...v, date: "2026-12-21" })).toBe(true);
    expect(windowOpen(db, "2026-12-23", "22:01")).toBe(false);
    expect(windowOpen(db, "2026-12-24", "22:01")).toBe(true);
  });
  it("rejects past plans and future unplanned outcomes", () => {
    vi.setSystemTime(new Date("2026-12-22T10:50:00Z"));
    const repo = new Repository(),
      x = {
        owner: "M01",
        customer: "SL000002",
        date: "2026-12-21",
        time: "12:00",
        type: "New",
        purpose: "Acquisition",
        mode: "Physical",
      };
    expect(() => repo.saveVisit("Manager", x)).toThrow("past-date plans are not allowed");
    expect(() => repo.saveVisit("Manager", { ...x, date: "2026-12-23" }, undefined, true)).toThrow(
      "Visit outcomes must be recorded on the visit date",
    );
  });
});
