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
import { day, MONTH, TODAY } from "../../domain/rules";
export const defaultFilters = (): Filters => ({ from: day(-6), to: TODAY });
export const defaultLeadFilters = (): LeadFilters => ({
  tab: "Active",
  view: "All Leads",
  layout: "Table",
  due: "All Due",
  month: MONTH,
});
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
  leadFilters: LeadFilters;
  setLeadFilters: (f: LeadFilters) => void;
  run: (fn: () => string | void) => boolean;
}
const Context = createContext<AppContext | null>(null);
export function StrikeProvider({ children }: { children: ReactNode }) {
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
  const [repo] = useState(() => new Repository()),
    db = useSyncExternalStore(repo.subscribe, repo.snapshot, repo.snapshot);
  const [role, updateRole] = useState<Role>("Admin"),
    [signed, setSigned] = useState(false),
    [filters, setFilters] = useState(defaultFilters),
    [leadFilters, setLeadFilters] = useState(defaultLeadFilters);
  const setRole = (r: Role) => {
    updateRole(r);
    setFilters(defaultFilters());
    setLeadFilters(defaultLeadFilters());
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
        leadFilters,
        setLeadFilters,
        run,
      }}
    >
      {children}
    </Context.Provider>
  );
}
export function useStrike() {
  const c = useContext(Context);
  if (!c) throw Error("StrikeProvider is required");
  return c;
}
