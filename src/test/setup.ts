import "@testing-library/jest-dom/vitest";
import { vi } from "vitest";

// Keep sample-data expectations deterministic while production uses the live PKT clock.
vi.setSystemTime(new Date("2026-12-15T10:30:00Z"));

Object.defineProperty(window, "scrollTo", {
  writable: true,
  value: () => {},
});

Object.defineProperty(window, "matchMedia", {
  writable: true,
  value: (query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => {},
  }),
});
