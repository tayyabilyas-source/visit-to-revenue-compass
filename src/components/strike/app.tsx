import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import {
  ArrowUpRight,
  ArrowRight,
  CalendarDays,
  ChevronDown,
  CircleHelp,
  LayoutDashboard,
  LogOut,
  Menu,
  Plus,
  ShieldCheck,
  Sparkles,
  UserRound,
  Zap,
  Moon,
  Sun,
  PanelLeftOpen,
  FileText,
} from "lucide-react";
import { Toaster, toast } from "sonner";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "../ui/dropdown-menu";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "../ui/sheet";
import { pages, roles, roleLabel, type Page, type Role } from "../../domain/model";
import { canPage, me, TODAY, NOW, pretty, reps } from "../../domain/rules";
import { weekDateRange } from "../../domain/date-ranges";
import { useStrike, defaultFilters, defaultLeadFilters } from "./context";
import { Avatar, EmptyState, Field, IconButton, PageHeader, Segmented } from "./ui";
import { Dashboard, DailyReport, VisitPlanner } from "./visits";
import { LeadForm, VisitForm } from "./forms";
import { SalesLeads } from "./leads";
import { LeadDetail } from "./leads";
import { Sidebar } from "./sidebar";
import { DigitalCrfLibrary } from "./digital-crf";
import { CustomerDetail } from "./customer-detail";
import { Acquisition, RevenuePage } from "./revenue";
import {
  Account,
  Activities,
  Attendance,
  Customers,
  Guide,
  Imports,
  Settings,
  UserHierarchy,
} from "./setup";
const mainPages: Page[] = ["dashboard", "daily", "planner", "leads"];
const setupPages: Page[] = [
  "attendance",
  "users",
  "customers",
  "strike",
  "sales",
  "imports",
  "settings",
  "guide",
];
const descriptions: Record<Page, string> = {
  dashboard: "",
  daily: "From the company overview to every visit. All in one report.",
  planner: "Plan to move business forward.",
  leads: "Build relationships. Stay on top of every opportunity.",
  crf: "Manage customer registration forms and signatures.",
  "crf-archive": "Archived drafts and completed customer registration forms.",
  acquisition: "Follow every new win from potential to real revenue.",
  revenue: "Understand the business behind your customer relationships.",
  attendance: "Keep your team’s availability and visit targets aligned.",
  users: "Manage your people, reporting lines, and access.",
  customers: "Your customer relationships, connected in one place.",
  strike: "A shared view of customer relationships from STRIKE.",
  sales: "Connect physical visits with changes in customer revenue.",
  imports: "Bring source reports together and resolve import issues.",
  settings: "Set up the rules that keep your team moving together.",
  guide: "A practical guide to your everyday sales workflow.",
  activities: "Review and classify reported STRIKE customer activities.",
};
export function Logo() {
  return (
    <span className="strike-logo">
      <span className="logo-mark">
        <Zap size={25} strokeWidth={2.5} fill="currentColor" />
      </span>
      <span>
        strike<span className="logo-period">.</span>
      </span>
      <span className="brand-divider" />
      <span className="mp-logo">
        <img src="/mnp-logo.png" alt="Muller & Phipps" />
      </span>
    </span>
  );
}
export function SignIn() {
  const { db, role, setRole, setSigned, theme, toggleTheme } = useStrike();
  return (
    <div className="signin-page">
      <header className="signin-brand" aria-label="Sign-in navigation">
        <Logo />
        <button
          className="signin-theme icon-button"
          aria-label={theme === "light" ? "Switch to dark theme" : "Switch to light theme"}
          onClick={toggleTheme}
        >
          {theme === "light" ? <Moon size={18} /> : <Sun size={18} />}
        </button>
      </header>
      <div className="signin-layout">
        <section className="signin-story">
          <span className="eyebrow">EVERY CONNECTION COUNTS.</span>
          <h1>
            Great business
            <br />
            starts with a<br />
            <span>conversation.</span>
          </h1>
          <p>
            A little planning. A meaningful visit. A follow-up that matters. Bring your sales day
            together with Strike.
          </p>
          <div className="signin-illustration">
            <div className="illustration-orbit" />
            <div className="illustration-card visit-note">
              <span>
                <i className="live-dot" />
                YOUR NEXT CONVERSATION
              </span>
              <h3>Make every visit count.</h3>
              <div className="illustration-row">
                <span className="round-glyph">
                  <CalendarDays size={22} />
                </span>
                <div>
                  <strong>Plan. Connect. Grow.</strong>
                  <small>One shared sales workspace.</small>
                </div>
                <ArrowUpRight size={20} />
              </div>
            </div>
            <div className="illustration-card revenue-note">
              <span className="round-glyph">
                <Sparkles size={20} />
              </span>
              <div>
                <strong>From visit to revenue.</strong>
                <small>Keep the whole picture in sight.</small>
              </div>
            </div>
            <div className="decor-pill mint" />
            <div className="decor-pill sky" />
          </div>
          <div className="signin-footnote">
            <span className="avatar-stack">
              {["SA", "SM", "SR"].map((n) => (
                <span className="avatar" key={n}>
                  {n}
                </span>
              ))}
            </span>
            <span>One team. A clearer way forward.</span>
          </div>
        </section>
        <section className="signin-card card">
          <span className="eyebrow">LET’S GET STARTED</span>
          <h2>Welcome to Strike.</h2>
          <p>Sign in to your sales workspace.</p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setSigned(true);
              toast.success("Welcome to your sample workspace");
            }}
          >
            <Field
              name="role"
              label="Choose your role"
              value={role}
              onChange={(v) => setRole(v as Role)}
              options={roles.map((r) => [r, roleLabel(r)] as [string, string])}
            />
            <Field
              name="email"
              label="Company email"
              type="email"
              value={me(db, role).email}
              readOnly
            />
            <Field name="password" label="Password" type="password" value="sample-only" readOnly />
            <button type="submit" className="primary signin-submit">
              Sign in to workspace
              <ArrowRight size={18} />
            </button>
          </form>
          <div className="signin-notice">
            <ShieldCheck size={18} />
            <p>
              {import.meta.env["VITE_SHARED_DEMO"] === "true"
                ? "Shared demo workspace. Role selection is for demonstration; shared data stays saved across devices."
                : "This is a frontend sample. Details are prefilled, and changes reset when you reload."}
            </p>
          </div>
          <div className="signin-clock">
            <i className="live-dot" />
            {pretty(TODAY)} · {NOW} PKT<span>v2.1.2</span>
          </div>
        </section>
      </div>
      <footer className="signin-footer">
        <span>M&P · Corporate Business</span>
        <span>Every visit. Every opportunity. Together.</span>
      </footer>
      <Toaster position="bottom-right" richColors />
    </div>
  );
}
export function StrikeApp({
  page = "dashboard",
  leadId,
  customerId,
}: {
  page?: Page;
  leadId?: string;
  customerId?: string;
}) {
  const { theme, toggleTheme, sidebarCollapsed, setSidebarCollapsed } = useStrike();
  const {
    db,
    role,
    setRole,
    signed,
    setSigned,
    setFilters,
    setPlannerFilters,
    setLeadFilters,
    dashboardView,
    setDashboardView,
    leadPageView,
    setLeadPageView,
  } = useStrike();
  const [drawer, setDrawer] = useState(false),
    [modal, setModal] = useState<ReactNode>(null),
    [scenario, setScenario] = useState("Normal"),
    [plannerView, setPlannerView] = useState("Calendar"),
    desktopNavRef = useRef<HTMLElement>(null),
    navigate = useNavigate(),
    close = () => setModal(null);
  useLayoutEffect(() => {
    const nav = desktopNavRef.current;
    if (!nav) return;
    const updateIndicator = () => {
      const shell = nav.closest<HTMLElement>(".app-shell");
      if (shell) {
        const shellRect = shell.getBoundingClientRect();
        nav.style.left = `${shellRect.left + shellRect.width / 2}px`;
      }
      const active = nav.querySelector<HTMLElement>('[aria-current="page"]');
      if (!active) {
        nav.style.setProperty("--active-pill-width", "0px");
        nav.style.setProperty("--active-pill-x", "0px");
        return;
      }
      const navRect = nav.getBoundingClientRect();
      const activeRect = active.getBoundingClientRect();
      nav.style.setProperty("--active-pill-x", `${activeRect.left - navRect.left}px`);
      nav.style.setProperty("--active-pill-width", `${activeRect.width}px`);
    };
    updateIndicator();
    window.addEventListener("resize", updateIndicator);
    return () => window.removeEventListener("resize", updateIndicator);
  }, [page, role, sidebarCollapsed]);
  useEffect(() => {
    setScenario("Normal");
    setModal(null);
    if (page === "leads") setLeadPageView("List");
    if (!canPage(role, page)) {
      void navigate({ to: "/" });
      return;
    }
    if (page === "planner")
      (role === "National" ? setPlannerFilters : setFilters)({
        ...weekDateRange(TODAY),
        person: reps(db, role).some((p) => p.id === me(db, role).id) ? me(db, role).id : "",
      });
  }, [page, role, signed]);
  const changeRole = (r: Role) => {
    setRole(r);
    if (!canPage(r, page)) void navigate({ to: "/" });
  };
  const signout = () => {
    setSigned(false);
    setFilters(defaultFilters());
    setLeadFilters(defaultLeadFilters());
    setDrawer(false);
    void navigate({ to: "/" });
  };
  if (!signed) return <SignIn />;
  const renderPage = () => {
    if (!canPage(role, page)) return null;
    switch (page) {
      case "dashboard":
        return <Dashboard key={role} />;
      case "daily":
        return <DailyReport key={role} />;
      case "planner":
        return <VisitPlanner key={role} view={plannerView} onViewChange={setPlannerView} />;
      case "crf":
        return <DigitalCrfLibrary key={role} />;
      case "crf-archive":
        return <DigitalCrfLibrary key={role + "-archive"} archived />;
      case "leads":
        return leadId ? (
          <div className="lead-detail-workspace">
            <LeadDetail
              key={leadId}
              leadId={leadId}
              onClose={() => void navigate({ to: "/$page", params: { page: "leads" } })}
            />
            <aside className="lead-browser-panel" aria-label="Browse leads">
              <SalesLeads embedded />
            </aside>
          </div>
        ) : (
          <SalesLeads key={role} />
        );
      case "acquisition":
        return <Acquisition />;
      case "revenue":
        return <RevenuePage />;
      case "sales":
        return <RevenuePage sales />;
      case "attendance":
        return <Attendance />;
      case "users":
        return <UserHierarchy />;
      case "customers":
        return customerId ? (
          <CustomerDetail
            customerId={customerId}
            onClose={() => void navigate({ to: "/$page", params: { page: "customers" } })}
          />
        ) : (
          <Customers />
        );
      case "strike":
        return <Customers strike />;
      case "activities":
        return <Activities />;
      case "imports":
        return <Imports />;
      case "settings":
        return <Settings />;
      case "guide":
        return <Guide />;
    }
  };
  const isSetup = setupPages.includes(page) || page === "activities";
  return (
    <div
      className={"app-canvas external-sidebar " + (sidebarCollapsed ? "sidebar-is-collapsed" : "")}
    >
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>

      <Sidebar
        page={page}
        onAccount={() => setModal(<Account onClose={close} />)}
        onSignout={signout}
      />
      <div className="app-shell">
        <header className="app-topbar">
          <Link to="/" className="brand-link" aria-label="Strike dashboard">
            <Logo />
          </Link>
          <nav ref={desktopNavRef} className="desktop-nav" aria-label="Main navigation">
            {mainPages
              .filter((k) => canPage(role, k))
              .map((k) => (
                <Link
                  key={k}
                  to={k === "dashboard" ? "/" : "/$page"}
                  params={k === "dashboard" ? {} : { page: k }}
                  className={page === k ? "active" : ""}
                  aria-current={page === k ? "page" : undefined}
                >
                  {k === "dashboard" && <LayoutDashboard size={14} />}
                  <span>{pages[k]}</span>
                </Link>
              ))}
          </nav>
          <div className="topbar-tools">
            <Link
              to="/$page"
              params={{ page: "crf" }}
              className="icon-button crf-navbar-link"
              title="Digital CRF"
              aria-label="Digital CRF"
              aria-current={page === "crf" ? "page" : undefined}
            >
              <FileText size={19} />
            </Link>
            <div className="header-context">
              <div>
                <select
                  className="role-select"
                  aria-label="Role"
                  value={role}
                  onChange={(e) => changeRole(e.target.value as Role)}
                >
                  {roles.map((r) => (
                    <option key={r} value={r}>
                      {roleLabel(r)}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <IconButton
              label={theme === "light" ? "Switch to dark theme" : "Switch to light theme"}
              onClick={toggleTheme}
            >
              {theme === "light" ? <Moon size={19} /> : <Sun size={19} />}
            </IconButton>
            <IconButton
              label="Workflow guide"
              onClick={() => void navigate({ to: "/$page", params: { page: "guide" } })}
            >
              <CircleHelp size={19} />
            </IconButton>
            <DropdownMenu>
              <DropdownMenuTrigger className="profile-trigger" aria-label="Account menu">
                <Avatar name={me(db, role).name} />
                <ChevronDown size={12} />
              </DropdownMenuTrigger>
              <DropdownMenuContent className="strike-dropdown" align="end">
                <DropdownMenuLabel>
                  {me(db, role).name}
                  <small>{roleLabel(role)}</small>
                </DropdownMenuLabel>
                <DropdownMenuItem onSelect={() => setModal(<Account onClose={close} />)}>
                  <UserRound size={15} />
                  My account
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={signout}>
                  <LogOut size={15} />
                  Sign out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            <button
              className="icon-button mobile-nav-button"
              aria-label="Open navigation"
              onClick={() => setDrawer(true)}
            >
              <Menu size={20} />
            </button>
          </div>
        </header>
        <main
          id="main-content"
          tabIndex={-1}
          className={
            page === "dashboard"
              ? "dashboard-main"
              : page === "leads"
                ? "leads-main"
                : page === "planner"
                  ? "planner-main"
                  : undefined
          }
        >
          <PageHeader
            title={leadId ? "Lead details" : customerId ? "Customer details" : pages[page]}
            description={descriptions[page]}
            descriptionClassName={page === "leads" ? "leads-mobile-description" : undefined}
            eyebrow={page === "dashboard" ? null : undefined}
            titleAddon={
              page === "dashboard" && ["Admin", "National"].includes(role) ? (
                <div className="dashboard-module-tabs">
                  <Segmented
                    options={["Visits", "Leads"]}
                    value={dashboardView}
                    onChange={(value) => {
                      const next = value as "Visits" | "Leads";
                      setDashboardView(next);
                      if (next === "Leads") setLeadPageView("Dashboard");
                    }}
                    label="Dashboard module"
                  />
                </div>
              ) : page === "leads" ? (
                <div className="dashboard-module-tabs lead-page-tabs">
                  <Segmented
                    options={["Dashboard", "List"]}
                    value={leadPageView}
                    onChange={(value) => {
                      const next = value as "Dashboard" | "List";
                      setLeadPageView(next);
                    }}
                    label="Sales leads view"
                  />
                </div>
              ) : page === "planner" ? (
                <div className="planner-title-view">
                  <Segmented
                    options={["Calendar", "List"]}
                    value={plannerView}
                    onChange={setPlannerView}
                    label="Visit planner view"
                  />
                </div>
              ) : undefined
            }
          >
            {page === "planner" && (
              <div className="planner-preview-state">
                <Field
                  name="preview"
                  label="Preview state"
                  value={scenario}
                  onChange={setScenario}
                  options={["Normal", "Empty", "Error", "Permission denied"]}
                />
              </div>
            )}{" "}
            {page === "planner" && reps(db, role).some((p) => p.id === me(db, role).id) && (
              <button
                className="primary main-action"
                onClick={() => setModal(<VisitForm outcome onClose={close} />)}
              >
                <Plus size={16} />
                Unplanned Visit
              </button>
            )}
            {page === "dashboard" && role === "Salesperson" && (
              <button
                className="primary main-action"
                onClick={() => setModal(<LeadForm onClose={close} />)}
              >
                <Plus size={16} />
                Add Lead
              </button>
            )}
            {page === "leads"
              ? role !== "Coordinator" && (
                  <button
                    className="primary main-action"
                    onClick={() => setModal(<LeadForm onClose={close} />)}
                  >
                    <Plus size={16} />
                    Add Lead
                  </button>
                )
              : !["daily", "acquisition", "crf", "crf-archive"].includes(page) && (
                  <button
                    className="primary main-action add-visit-plan-action"
                    onClick={() =>
                      page === "dashboard"
                        ? void navigate({ to: "/$page", params: { page: "planner" } })
                        : setModal(<VisitForm onClose={close} />)
                    }
                  >
                    <Plus size={16} />
                    Add Visit Plan
                  </button>
                )}
            {page === "dashboard" && ["Admin", "Manager", "National"].includes(role) && (
              <button
                className="primary main-action"
                onClick={() => setModal(<LeadForm onClose={close} />)}
              >
                <Plus size={16} />
                Add Lead
              </button>
            )}
          </PageHeader>
          <div className="page-content">
            {["planner", "leads"].includes(page) && scenario !== "Normal" ? (
              <section className="card">
                <EmptyState
                  title={scenario}
                  description={
                    scenario === "Empty"
                      ? page === "planner"
                        ? "No matching visits"
                        : "No matching leads"
                      : scenario === "Error"
                        ? page === "planner"
                          ? "Plan changed. Refresh first"
                          : "Lead changed. Refresh first"
                        : page === "planner"
                          ? "Plan is outside your reporting team"
                          : "Lead is outside your permitted records"
                  }
                  action={
                    <button className="primary" onClick={() => setScenario("Normal")}>
                      {scenario === "Error" ? "Refresh" : "Return to sample data"}
                    </button>
                  }
                />
              </section>
            ) : (
              renderPage()
            )}
          </div>
        </main>
        <footer className="app-footer">
          <Logo />
          <span>A little more connected. Every day.</span>
          <span>
            <i className="live-dot" />
            All changes stay in this session
          </span>
        </footer>
      </div>
      <Sheet open={drawer} onOpenChange={setDrawer}>
        <SheetContent side="left" className="mobile-drawer">
          <SheetHeader>
            <SheetTitle>
              <Logo />
            </SheetTitle>
          </SheetHeader>
          <nav aria-label="Mobile navigation">
            {[...mainPages, "crf" as Page, ...setupPages]
              .filter((k) => canPage(role, k))
              .map((k) => (
                <Link
                  key={k}
                  to={k === "dashboard" ? "/" : "/$page"}
                  params={k === "dashboard" ? {} : { page: k }}
                  aria-current={page === k ? "page" : undefined}
                  onClick={() => setDrawer(false)}
                >
                  {pages[k]}
                  <ArrowUpRight size={15} />
                </Link>
              ))}
          </nav>
          <button
            onClick={() => {
              setDrawer(false);
              setModal(<Account onClose={close} />);
            }}
          >
            My account
          </button>
          <button onClick={signout}>
            <LogOut size={16} />
            Sign out
          </button>
        </SheetContent>
      </Sheet>
      {modal}
      <Toaster position="bottom-right" richColors closeButton />
    </div>
  );
}
