import { Link } from "@tanstack/react-router";
import {
  LayoutDashboard,
  CalendarDays,
  ClipboardList,
  Users,
  TrendingUp,
  Wallet,
  Settings2,
  Building2,
  FileUp,
  BookOpen,
  Activity,
  GitBranch,
  PanelLeftClose,
  PanelLeftOpen,
  LogOut,
  UserRound,
  FileText,
} from "lucide-react";
import { pages, roleLabel, type Page } from "../../domain/model";
import { canPage, me } from "../../domain/rules";
import { useStrike } from "./context";
import { Avatar } from "./ui";
const icons = {
  dashboard: LayoutDashboard,
  daily: ClipboardList,
  planner: CalendarDays,
  leads: Users,
  crf: FileText,
  "crf-archive": FileText,
  acquisition: TrendingUp,
  revenue: Wallet,
  attendance: CalendarDays,
  users: GitBranch,
  customers: Building2,
  strike: Users,
  sales: TrendingUp,
  imports: FileUp,
  settings: Settings2,
  guide: BookOpen,
  activities: Activity,
};
const primarySidebarOrder: Page[] = ["dashboard", "leads", "planner", "daily"];
export function Sidebar({
  page,
  onAccount,
  onSignout,
}: {
  page: Page;
  onAccount: () => void;
  onSignout: () => void;
}) {
  const { db, role, sidebarCollapsed: collapsed, setSidebarCollapsed } = useStrike();
  return (
    <aside
      className={"workspace-sidebar " + (collapsed ? "collapsed" : "")}
      aria-label="Workspace sidebar"
    >
      <div className="sidebar-heading">
        <span className="sidebar-caption">WORKSPACE</span>
        <button
          className="icon-button"
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          aria-expanded={!collapsed}
          onClick={() => setSidebarCollapsed(!collapsed)}
        >
          {collapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
        </button>
      </div>
      <nav aria-label="Sidebar navigation">
        {(Object.keys(pages) as Page[])
          .filter(
            (p) =>
              p !== "crf-archive" &&
              p !== "acquisition" &&
              p !== "revenue" &&
              canPage(role, p),
          )
          .sort((a, b) => {
            const aIndex = primarySidebarOrder.indexOf(a);
            const bIndex = primarySidebarOrder.indexOf(b);
            if (aIndex >= 0 || bIndex >= 0)
              return (aIndex < 0 ? Infinity : aIndex) - (bIndex < 0 ? Infinity : bIndex);
            return 0;
          })
          .map((p, i) => {
            const Icon = icons[p];
            return (
              <div key={p}>
                {p === "attendance" && <div className="sidebar-caption sidebar-section">SETUP</div>}
                <Link
                  to={p === "dashboard" ? "/" : "/$page"}
                  params={p === "dashboard" ? {} : { page: p }}
                  title={pages[p]}
                  aria-label={pages[p]}
                  aria-current={p === page ? "page" : undefined}
                >
                  <Icon size={18} />
                  <span>{pages[p]}</span>
                </Link>
              </div>
            );
          })}
      </nav>
      <div className="sidebar-bottom">
        <button onClick={onAccount} title="My account" aria-label="My account">
          <Avatar name={me(db, role).name} />
          <span>
            {me(db, role).name}
            <small>{roleLabel(role)}</small>
          </span>
        </button>
        <button onClick={onSignout} title="Sign out" aria-label="Sign out">
          <LogOut size={17} />
          <span>Sign out</span>
        </button>
      </div>
    </aside>
  );
}
