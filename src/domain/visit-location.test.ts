import { afterEach, describe, expect, it, vi } from "vitest";
import { Repository } from "../data/repository";
import { refreshClock } from "./rules";

const coordinates = {
  latitude: "24.8607",
  longitude: "67.0011",
  locationAccuracy: "12.5",
  locationCapturedAt: "2026-12-22T10:50:00.000Z",
};
function plannedVisit() {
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
  return { repo, visit: repo.snapshot().visits.at(-1)! };
}
afterEach(() => {
  vi.setSystemTime(new Date("2026-12-15T10:30:00Z"));
  refreshClock();
});
describe("Mandatory visit outcome location", () => {
  it("keeps the testing location identified in the saved visit", () => {
    const { repo, visit } = plannedVisit();
    repo.saveVisit(
      "Manager",
      {
        time: "15:50",
        status: "Completed",
        ...coordinates,
        latitude: "24.82970",
        longitude: "67.10121",
        locationAccuracy: "0",
        locationSource: "test",
      },
      visit.id,
      true,
    );
    expect(visit.location).toMatchObject({
      latitude: 24.8297,
      longitude: 67.10121,
      source: "test",
    });
  });
  it.each(["Completed", "Could Not Complete"])(
    "rejects %s without location and retains the plan",
    (status) => {
      const { repo, visit } = plannedVisit();
      expect(() =>
        repo.saveVisit(
          "Manager",
          {
            time: "15:50",
            status,
            reason: "Customer unavailable",
          },
          visit.id,
          true,
        ),
      ).toThrow("Capture your current location");
      expect(visit.status).toBe("Planned");
      expect(visit.location).toBeUndefined();
    },
  );
  it.each([
    { latitude: "" },
    { latitude: "NaN" },
    { latitude: "91" },
    { longitude: "181" },
    { locationAccuracy: "-1" },
    { locationCapturedAt: "bad-date" },
  ])("rejects invalid coordinates %j", (invalid) => {
    const { repo, visit } = plannedVisit();
    expect(() =>
      repo.saveVisit(
        "Manager",
        {
          time: "15:50",
          status: "Completed",
          ...coordinates,
          ...invalid,
        },
        visit.id,
        true,
      ),
    ).toThrow("Capture your current location");
    expect(visit.status).toBe("Planned");
  });
  it.each(["Completed", "Could Not Complete"])("stores coordinates with %s", (status) => {
    const { repo, visit } = plannedVisit();
    repo.saveVisit(
      "Manager",
      {
        time: "15:50",
        status,
        reason: "Customer unavailable",
        ...coordinates,
      },
      visit.id,
      true,
    );
    expect(visit.location).toEqual({
      latitude: 24.8607,
      longitude: 67.0011,
      accuracy: 12.5,
      capturedAt: coordinates.locationCapturedAt,
    });
    expect(visit.status).toBe(status === "Completed" ? "Completed" : "Not Completed");
  });
});
