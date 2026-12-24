import {
  createContext,
  useContext,
  useEffect,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { toast } from "sonner";
import { Repository } from "../../data/repository";
import type { Filters, Role, Database, LeadFilters } from "../../domain/model";
import { day, MONTH, TODAY, NOW, refreshClock } from "../../domain/rules";
import { weekDateRange } from "../../domain/date-ranges";
import { useSharedDemo, SharedDemoGate } from "./shared-demo";
export const defaultFilters = (): Filters => {
  refreshClock();
  return { from: day(-6), to: TODAY };
};
export const defaultLeadFilters = (): LeadFilters => {
  refreshClock();
  return { tab: "Active", view: "All Leads", layout: "Table", due: "All Due", month: MONTH };
};
interface AppContext {
  theme: "light" | "dark";
  toggleTheme: () => void;
  sidebarCollapsed: boolean;
  setSidebarCollapsed: (v: boolean) => void;
  db: Database;
  repo: Repository;
  role: Role;
  setRole: (r: Role) => void;
  signed: boolean;
  setSigned: (v: boolean) => void;
  filters: Filters;
  setFilters: (f: Filters) => void;
  plannerFilters: Filters;
  setPlannerFilters: (f: Filters) => void;
  leadFilters: LeadFilters;
  setLeadFilters: (f: LeadFilters) => void;
  dashboardView: "Visits" | "Leads";
  setDashboardView: (v: "Visits" | "Leads") => void;
  leadPageView: "Dashboard" | "List";
  setLeadPageView: (v: "Dashboard" | "List") => void;
  run: (fn: () => string | void) => boolean;
}
const Context = createContext<AppContext | null>(null);
export function StrikeProvider({ children }: { children: ReactNode }) {
  const [, setClockMinute] = useState(TODAY + "T" + NOW);
  useEffect(() => {
    const tick = () => setClockMinute(refreshClock());
    tick();
    const timer = window.setInterval(tick, 15_000);
    return () => window.clearInterval(timer);
  }, []);
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  useEffect(() => {
    const stored = localStorage.getItem("strike-theme");
    if (stored === "dark") setTheme("dark");
  }, []);
  useEffect(() => {
    document.documentElement.dataset["theme"] = theme;
    document.documentElement.classList.toggle("dark", theme === "dark");
  }, [theme]);
  const toggleTheme = () =>
    setTheme((t) => {
      const next = t === "light" ? "dark" : "light";
      localStorage.setItem("strike-theme", next);
      return next;
    });
  const [repo] = useState(() => new Repository());
  // React Fast Refresh preserves this instance when repository methods change.
  // Refresh its prototype while retaining records, listeners and the shared session.
  if (import.meta.hot && Object.getPrototypeOf(repo) !== Repository.prototype)
    Object.setPrototypeOf(repo, Repository.prototype);
  const db = useSyncExternalStore(repo.subscribe, repo.snapshot, repo.snapshot);
  const shared = useSharedDemo(repo);
  const [role, updateRole] = useState<Role>("Admin"),
    [signed, setSigned] = useState(false),
    [filters, setFilters] = useState(defaultFilters),
    [plannerFilters, setPlannerFilters] = useState<Filters>(() => weekDateRange(TODAY)),
    [leadFilters, setLeadFilters] = useState(defaultLeadFilters),
    [dashboardView, setDashboardView] = useState<"Visits" | "Leads">("Visits"),
    [leadPageView, setLeadPageView] = useState<"Dashboard" | "List">("List");
  const setRole = (r: Role) => {
    updateRole(r);
    setFilters(defaultFilters());
    setPlannerFilters(weekDateRange(TODAY));
    setLeadFilters(defaultLeadFilters());
    setDashboardView("Visits");
    setLeadPageView("List");
  };
  const run = (fn: () => string | void) => {
    try {
      const message = fn();
      if (message) toast.success(message);
      return true;
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Unable to save");
      return false;
    }
  };
  return (
    <Context.Provider
      value={{
        theme,
        toggleTheme,
        sidebarCollapsed,
        setSidebarCollapsed,
        db,
        repo,
        role,
        setRole,
        signed,
        setSigned,
        filters,
        setFilters,
        plannerFilters,
        setPlannerFilters,
        leadFilters,
        setLeadFilters,
        dashboardView,
        setDashboardView,
        leadPageView,
        setLeadPageView,
        run,
      }}
    >
      <SharedDemoGate {...shared}>{children}</SharedDemoGate>
    </Context.Provider>
  );
}
export function useStrike() {
  const c = useContext(Context);
  if (!c) throw Error("StrikeProvider is required");
  return c;
}
