import { cleanup, fireEvent, render, screen, within, act } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { StrikeProvider } from "../components/strike/context";
import { StrikeApp } from "../components/strike/app";
import { roles, pages, type Page, type Role } from "../domain/model";
import { canPage, refreshClock } from "../domain/rules";
import { VisitDetails } from "../components/strike/forms";
import { freshDatabase } from "../data/repository";
import { AchievementRing } from "../components/strike/achievement-ring";

// Full-screen DOM interactions need extra time on slower Windows test workers.
vi.setConfig({ testTimeout: 15_000 });

const navigate = vi.hoisted(() => vi.fn());
vi.mock("@tanstack/react-router", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@tanstack/react-router")>();
  return {
    ...actual,
    useNavigate: () => navigate,
    Link: ({
      children,
      to,
      params,
      onClick,
      className,
      ...rest
    }: {
      children: React.ReactNode;
      to: string;
      params?: { page?: string; leadId?: string; customerId?: string };
      onClick?: () => void;
      className?: string;
    }) => (
      <a
        href={to
          .replace("$page", params?.page || "")
          .replace("$leadId", params?.leadId || "")
          .replace("$customerId", params?.customerId || "")}
        onClick={(e) => {
          e.preventDefault();
          onClick?.();
        }}
        className={className}
        {...rest}
      >
        {children}
      </a>
    ),
  };
});
vi.mock("recharts", async (importOriginal) => {
  const actual = await importOriginal<typeof import("recharts")>();
  return {
    ...actual,
    ResponsiveContainer: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  };
});
beforeAll(() => {
  window.matchMedia = vi.fn().mockImplementation((query) => ({
    matches: false,
    media: query,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  }));
});
afterEach(() => {
  cleanup();
  navigate.mockReset();
  vi.setSystemTime(new Date("2026-12-15T10:30:00Z"));
  refreshClock();
});
function app(role: Role, page: Page = "dashboard") {
  const view = render(
    <StrikeProvider>
      <StrikeApp page={page} />
    </StrikeProvider>,
  );
  fireEvent.change(screen.getByRole("combobox", { name: "Choose your role" }), {
    target: { value: role },
  });
  fireEvent.click(screen.getByRole("button", { name: /Sign in to workspace/ }));
  return view;
}
describe("All-role frontend coverage", () => {
  it("Admin can set a visit target in Operating rules and see it applied on the dashboard", async () => {
    const view = app("Admin", "settings");
    fireEvent.click(screen.getByRole("button", { name: "Set visit targets" }));
    const dialog = screen.getByRole("dialog");
    fireEvent.change(within(dialog).getByLabelText("Apply to"), { target: { value: "S01" } });
    expect(within(dialog).getByLabelText("Daily visit target")).toHaveValue(2);
    fireEvent.change(within(dialog).getByLabelText("Daily visit target"), {
      target: { value: "4" },
    });
    await act(async () =>
      fireEvent.click(within(dialog).getByRole("button", { name: "Apply visit target" })),
    );
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    view.rerender(
      <StrikeProvider>
        <StrikeApp page="dashboard" />
      </StrikeProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Filter your view" }));
    fireEvent.change(screen.getByLabelText("Person"), { target: { value: "S01" } });
    fireEvent.click(screen.getByRole("button", { name: "Apply filters" }));
    const summary = screen.getByRole("region", { name: "Visit performance summary" });
    expect(
      within(summary)
        .getByText("Target", { selector: ".stat-label" })
        .closest(".stat-card")!
        .querySelector(".stat-value"),
    ).toHaveTextContent("20");
  });
  it.each([
    [null, "neutral", "100"],
    [0, "low", "100"],
    [25, "low", "75"],
    [50, "progress", "50"],
    [80, "strong", "20"],
    [100, "complete", "0"],
    [140, "complete", "0"],
  ] as const)(
    "completion ring represents %s percent with a proportional fill and suitable color",
    (percentage, tone, offset) => {
      render(<AchievementRing percentage={percentage} />);
      const ring = screen.getByRole("img");
      expect(ring).toHaveClass(tone);
      expect(ring.style.getPropertyValue("--achievement-fill")).toBe(offset);
      expect(ring).toHaveAttribute(
        "aria-label",
        percentage === null
          ? "No visit target assigned"
          : `${percentage}% of visit target completed`,
      );
    },
  );
  it("HOD dashboard shows company KPIs, expands regional performance, and applies Last Month", () => {
    app("National");
    expect(screen.getByRole("combobox", { name: "Role" })).toHaveDisplayValue("HOD");
    const cards = screen.getByRole("region", { name: "Visit performance summary" });
    expect(Array.from(cards.querySelectorAll(".stat-label")).map((e) => e.textContent)).toEqual([
      "Target",
      "Completed",
      "TPR",
      "TCR",
    ]);
    const value = (label: string) =>
      within(cards)
        .getByText(label, { selector: ".stat-label" })
        .closest(".stat-card")!
        .querySelector(".stat-value")!.textContent;
    expect([value("Target"), value("Completed"), value("TCR")]).toEqual([
      "30",
      "16",
      "PKR 155,000",
    ]);
    expect(screen.queryByText("Expected visit revenue")).not.toBeInTheDocument();
    expect(
      screen.getByRole("img", { name: /Daily target versus completed visits bar chart/ }),
    ).toBeInTheDocument();
    const chartStyles = screen.getByRole("group", { name: "Visit chart style" });
    fireEvent.click(within(chartStyles).getByRole("button", { name: "Line" }));
    expect(
      screen.getByRole("img", { name: "Daily target versus completed visits line chart" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("img", { name: "Daily target versus completed visits bar chart" }),
    ).not.toBeInTheDocument();
    expect(within(chartStyles).getByRole("button", { name: "Line" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    fireEvent.click(within(chartStyles).getByRole("button", { name: "Bar" }));
    expect(
      screen.getByRole("img", { name: "Daily target versus completed visits bar chart" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Daily visit progress" })).not.toBeInTheDocument();
    expect(
      within(screen.getByRole("region", { name: "Visit overview" })).queryByRole("button", {
        name: "Planned",
      }),
    ).not.toBeInTheDocument();
    const coverage = screen.getByRole("region", { name: "Team coverage" });
    fireEvent.click(within(coverage).getByRole("button", { name: "Expand all" }));
    expect(within(coverage).getByText("Sample Rep A")).toBeInTheDocument();
    expect(within(coverage).getByText("60%")).toBeInTheDocument();
    fireEvent.click(within(coverage).getByRole("button", { name: "Collapse all" }));
    expect(within(coverage).queryByText("Sample Rep A")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Last Month" }));
    expect(screen.getByLabelText("From")).toHaveValue("2026-11-01");
    expect(screen.getByLabelText("Through")).toHaveValue("2026-11-30");
    expect([value("Completed"), value("TPR"), value("TCR")]).toEqual(["0", "PKR 0", "PKR 0"]);
    expect(screen.getByRole("button", { name: "Last Month" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });
  it("HOD planner contains own summary and plans without filtering the company dashboard", async () => {
    const view = app("National", "planner");
    const summary = screen.getByRole("region", { name: "Your visit plan summary" });
    expect(Array.from(summary.querySelectorAll(".stat-label")).map((e) => e.textContent)).toEqual([
      "Planned completed",
      "Unplanned completed",
      "Missed planned",
      "Total planned",
    ]);
    expect(screen.queryByLabelText("Person")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Add Visit Plan" }));
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByLabelText("Select Person")).toHaveValue("N01");
    expect(within(dialog).getByLabelText("Select Person")).toBeDisabled();
    fireEvent.change(within(dialog).getByLabelText("Customer Type"), { target: { value: "New" } });
    fireEvent.change(within(dialog).getByLabelText("Customer"), { target: { value: "SL000001" } });
    await act(async () =>
      fireEvent.click(within(dialog).getByRole("button", { name: "Submit Visit Plan" })),
    );
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "List" }));
    const table = screen.getByRole("region", { name: "Records table" });
    expect(within(table).getByText("Sample HOD")).toBeInTheDocument();
    expect(within(table).queryByText("Sample Rep A")).not.toBeInTheDocument();
    view.rerender(
      <StrikeProvider>
        <StrikeApp page="dashboard" />
      </StrikeProvider>,
    );
    expect(screen.getByLabelText("Person")).toHaveValue("");
    expect(screen.getByLabelText("From")).toHaveValue("2026-12-09");
  });
  it.each(["Admin", "National"] as Role[])(
    "%s dashboard switches Visits/Leads and filters all four visit KPIs",
    (role) => {
      app(role);
      const tabs = screen.getByRole("group", { name: "Dashboard module" });
      expect(tabs.closest(".overview-heading")).toHaveTextContent("Your team, at a glance");
      expect(within(tabs).getByRole("button", { name: "Visits" })).toHaveAttribute(
        "aria-pressed",
        "true",
      );
      const cards = screen.getByRole("region", { name: "Visit performance summary" });
      expect(
        Array.from(cards.querySelectorAll(".stat-label"))
          .slice(0, 4)
          .map((e) => e.textContent),
      ).toEqual(["Target", "Completed", "TPR", "TCR"]);
      fireEvent.click(screen.getByRole("button", { name: /Filter your view/ }));
      fireEvent.change(screen.getByLabelText("Person"), { target: { value: "S01" } });
      fireEvent.click(screen.getByRole("button", { name: "Apply filters" }));
      const value = (label: string) =>
        within(cards)
          .getByText(label, { selector: ".stat-label" })
          .closest(".stat-card")!
          .querySelector(".stat-value")!.textContent;
      expect([value("Target"), value("Completed"), value("TPR"), value("TCR")]).toEqual([
        "10",
        "6",
        "PKR 70,000",
        "PKR 25,000",
      ]);
      fireEvent.click(within(tabs).getByRole("button", { name: "Leads" }));
      expect(screen.getByRole("heading", { name: "Lead performance" })).toBeInTheDocument();
      expect(screen.getByText("Total TPR", { selector: ".stat-label" })).toBeInTheDocument();
      expect(screen.queryByRole("group", { name: "Pipeline module" })).not.toBeInTheDocument();
      fireEvent.click(within(tabs).getByRole("button", { name: "Visits" }));
      expect(screen.getByRole("region", { name: "Visit performance summary" })).toBeInTheDocument();
      expect(screen.getByLabelText("Person")).toHaveValue("S01");
      expect(screen.getByRole("button", { name: "Add Lead" })).toBeInTheDocument();
    },
  );
  it("sales-agent dashboard keeps its own view without HOD module pills", () => {
    app("Salesperson");
    expect(screen.queryByRole("group", { name: "Dashboard module" })).not.toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Your activities" })).toBeInTheDocument();
  });
  it("a manager can add today's plan and update status from its calendar popup immediately", async () => {
    vi.setSystemTime(new Date("2026-12-22T10:50:00Z"));
    refreshClock();
    app("Manager", "planner");
    fireEvent.click(screen.getByRole("button", { name: "Add Visit Plan" }));
    let dialog = screen.getByRole("dialog");
    expect(within(dialog).getByLabelText("Visit Date")).toHaveValue("2026-12-22");
    fireEvent.change(within(dialog).getByLabelText("Customer Type"), { target: { value: "New" } });
    fireEvent.change(within(dialog).getByLabelText("Customer"), { target: { value: "SL000002" } });
    await act(async () =>
      fireEvent.click(within(dialog).getByRole("button", { name: "Submit Visit Plan" })),
    );
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Sample Prospect B/ }));
    dialog = screen.getByRole("dialog");
    expect(within(dialog).getByRole("button", { name: "Update Status" })).toBeEnabled();
    fireEvent.click(within(dialog).getByRole("button", { name: "Update Status" }));
    dialog = screen.getByRole("dialog");
    expect(within(dialog).getByLabelText("Actual Time")).toHaveValue("15:50");
    await act(async () =>
      fireEvent.click(within(dialog).getByRole("button", { name: "Save Visit Outcome" })),
    );
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Sample Prospect B/ }));
    expect(within(screen.getByRole("dialog")).getByText("Completed")).toBeInTheDocument();
  });
  it.each(["National", "Manager", "Salesperson"] as Role[])(
    "%s has the expanded lead reports and full-screen creation form",
    (role) => {
      app(role, "leads");
      expect(screen.getByText("Total TPR", { selector: ".stat-label" })).toBeInTheDocument();
      const won = screen.getByText("Total Won", { selector: ".stat-label" }).closest(".stat-card")!;
      expect(won.querySelector(".stat-value")).toHaveTextContent(
        role === "Salesperson" ? "1" : "2",
      );
      expect(won).toHaveTextContent("Won leads · Current scope");
      expect(screen.getByRole("heading", { name: "Lead performance" })).toBeInTheDocument();
      fireEvent.click(screen.getByRole("button", { name: "Add Lead" }));
      expect(screen.getByRole("dialog")).toHaveClass("full-screen-modal", "close-only-modal");
    },
  );
  it("National pipeline switches between lead reporting and visits", () => {
    app("National", "leads");
    const pills = screen.getByRole("group", { name: "Pipeline module" });
    fireEvent.click(within(pills).getByRole("button", { name: "Visits" }));
    expect(screen.getByRole("button", { name: "Calendar" })).toBeInTheDocument();
    fireEvent.click(
      within(screen.getByRole("group", { name: "Pipeline module" })).getByRole("button", {
        name: "Leads",
      }),
    );
    expect(screen.getByRole("heading", { name: "Lead performance" })).toBeInTheDocument();
  });
  it("visit details link to the customer and its related lead", () => {
    const visit = freshDatabase().visits.find((v) => v.customer === "CU1")!,
      close = vi.fn();
    render(
      <StrikeProvider>
        <VisitDetails visit={visit} onClose={close} />
      </StrikeProvider>,
    );
    expect(screen.getByRole("link", { name: /^View Lead/ })).toHaveAttribute(
      "href",
      "/lead/SL000007",
    );
    const customer = screen.getByRole("link", { name: "Sample Customer A" });
    expect(customer).toHaveAttribute("href", "/customer/CU1");
    fireEvent.click(customer);
    expect(close).toHaveBeenCalledOnce();
  });
  it("standalone customer details deny records outside sales-agent ownership", () => {
    const v = app("Salesperson");
    const customer = freshDatabase().customers.find((c) => c.owner === "S03")!;
    v.rerender(
      <StrikeProvider>
        <StrikeApp page="customers" customerId={customer.id} />
      </StrikeProvider>,
    );
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Customer is outside your permitted records",
    );
    expect(screen.queryByRole("link", { name: /^View Lead/ })).not.toBeInTheDocument();
  });
  it.each(roles)(
    "%s can use every permitted page",
    (role) => {
      const view = app(role);
      for (const page of Object.keys(pages) as Page[]) {
        view.rerender(
          <StrikeProvider>
            <StrikeApp page={page} />
          </StrikeProvider>,
        );
        if (canPage(role, page))
          expect(screen.getByRole("heading", { name: pages[page], level: 1 })).toBeInTheDocument();
        else expect(navigate).toHaveBeenCalledWith({ to: "/" });
      }
    },
    15000,
  );
  it("sign-in role picker prefills that user’s account", () => {
    render(
      <StrikeProvider>
        <StrikeApp />
      </StrikeProvider>,
    );
    fireEvent.change(screen.getByRole("combobox", { name: "Choose your role" }), {
      target: { value: "Salesperson" },
    });
    expect(screen.getByLabelText("Company email")).toHaveValue("s01@example.invalid");
    expect(screen.getByLabelText("Password")).toHaveValue("sample-only");
  });
  it("role changes redirect from restricted pages and reset shared filters", () => {
    app("Admin", "settings");
    fireEvent.change(screen.getByRole("combobox", { name: "Role" }), {
      target: { value: "Salesperson" },
    });
    expect(navigate).toHaveBeenCalledWith({ to: "/" });
  });
  it("Coordinator cannot add a sales lead", () => {
    app("Coordinator", "leads");
    expect(screen.queryByRole("button", { name: "Add Lead" })).not.toBeInTheDocument();
  });
  it("Acquisition and Daily Visit Report have no Add Visit Plan shortcut", () => {
    const v = app("Admin", "acquisition");
    expect(screen.queryByRole("button", { name: "Add Visit Plan" })).not.toBeInTheDocument();
    v.rerender(
      <StrikeProvider>
        <StrikeApp page="daily" />
      </StrikeProvider>,
    );
    expect(screen.queryByRole("button", { name: "Add Visit Plan" })).not.toBeInTheDocument();
  });
  it("visit planner demo states recover to working sample data", () => {
    app("Admin", "planner");
    const select = screen.getByRole("combobox", { name: "Preview state" });
    fireEvent.change(select, { target: { value: "Error" } });
    expect(screen.getByText("Plan changed. Refresh first")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Refresh" }));
    expect(screen.getByRole("button", { name: "Calendar" })).toBeInTheDocument();
  });
  it("creating a lead updates cards and opens in the repository-backed list", async () => {
    app("Admin", "leads");
    fireEvent.click(screen.getByRole("button", { name: "Add Lead" }));
    const dialog = screen.getByRole("dialog");
    fireEvent.change(within(dialog).getByLabelText("Company Name"), {
      target: { value: "Unrelated Business Example" },
    });
    fireEvent.change(within(dialog).getByLabelText("Contact Person"), {
      target: { value: "Test Person" },
    });
    fireEvent.change(within(dialog).getByLabelText("Email"), {
      target: { value: "person@example.invalid" },
    });
    fireEvent.change(within(dialog).getByLabelText("Assigned To"), { target: { value: "S01" } });
    await act(async () =>
      fireEvent.click(within(dialog).getByRole("button", { name: "Save Lead" })),
    );
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getAllByText("12", { selector: ".stat-value" }).length).toBeGreaterThan(0);
    fireEvent.change(
      within(document.querySelector(".lead-list") as HTMLElement).getByRole("combobox", {
        name: "Rows per page",
      }),
      {
        target: { value: "25" },
      },
    );
    expect(screen.getByText("Unrelated Business Example")).toBeInTheDocument();
  });
  it("lead stage errors remain in an accessible dialog with the prototype message", async () => {
    app("Admin", "leads");
    fireEvent.click(screen.getByRole("button", { name: "Update stage Sample Prospect A" }));
    const dialog = screen.getByRole("dialog");
    fireEvent.change(within(dialog).getByLabelText("Stage"), { target: { value: "New" } });
    await act(async () =>
      fireEvent.click(within(dialog).getByRole("button", { name: "Save Lead" })),
    );
    expect(within(dialog).getByRole("alert")).toHaveTextContent(
      "A reason is required for a stage change",
    );
  });
  it("Add Lead fills the screen and dismisses only with its explicit cross", async () => {
    app("Admin", "leads");
    const add = screen.getByRole("button", { name: "Add Lead" });
    add.focus();
    fireEvent.click(add);
    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveClass("full-screen-modal", "close-only-modal");
    expect(dialog).toHaveClass("inset-0");
    expect(dialog.className).not.toMatch(/translate-[xy]-|left-\[50%\]|top-\[50%\]|animate-in/);
    expect(within(dialog).queryByRole("button", { name: "Cancel" })).not.toBeInTheDocument();
    await act(async () => fireEvent.keyDown(dialog, { key: "Escape" }));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    await act(async () => fireEvent.pointerDown(document.body));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole("button", { name: "Close dialog" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
  it.each(["Admin", "National", "Salesperson"] as Role[])(
    "%s planner opens in Week and calendar controls track the applied range",
    (role) => {
      app(role, "planner");
      expect(screen.getByRole("button", { name: "Week" })).toHaveAttribute("aria-pressed", "true");
      expect(screen.getByLabelText("From")).toHaveValue("2026-12-14");
      expect(screen.getByLabelText("Through")).toHaveValue("2026-12-20");
      fireEvent.click(screen.getByRole("button", { name: "Day" }));
      expect(screen.getByLabelText("From")).toHaveValue("2026-12-15");
      expect(screen.getByRole("button", { name: "Day" })).toHaveAttribute("aria-pressed", "true");
      fireEvent.click(screen.getByRole("button", { name: "Week" }));
      expect(screen.getByLabelText("Through")).toHaveValue("2026-12-20");
    },
  );
  it("all record tables have keyboard-focusable scrolling regions", () => {
    app("Admin", "customers");
    expect(screen.getByRole("region", { name: "Records table" })).toHaveAttribute("tabindex", "0");
  });
  it("lead View opens its own URL while Edit and Update stay available", () => {
    app("Admin", "leads");
    fireEvent.click(screen.getByRole("button", { name: "View Sample Prospect A" }));
    expect(navigate).toHaveBeenCalledWith({ to: "/lead/$leadId", params: { leadId: "SL000001" } });
    expect(screen.getByRole("button", { name: "Edit Sample Prospect A" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Update stage Sample Prospect A" })).toBeEnabled();
  });
  it("sidebar collapses and expands across pages", () => {
    const v = app("Admin");
    fireEvent.click(screen.getAllByRole("button", { name: "Collapse sidebar" })[0]!);
    expect(screen.getByLabelText("Workspace sidebar")).toHaveClass("collapsed");
    v.rerender(
      <StrikeProvider>
        <StrikeApp page="customers" />
      </StrikeProvider>,
    );
    expect(screen.getByLabelText("Workspace sidebar")).toHaveClass("collapsed");
    fireEvent.click(screen.getAllByRole("button", { name: "Expand sidebar" })[0]!);
    expect(screen.getByLabelText("Workspace sidebar")).not.toHaveClass("collapsed");
  });
  it("light and dark themes can be switched", () => {
    app("Admin");
    fireEvent.click(screen.getByRole("button", { name: "Switch to dark theme" }));
    expect(document.documentElement).toHaveAttribute("data-theme", "dark");
    fireEvent.click(screen.getByRole("button", { name: "Switch to light theme" }));
    expect(document.documentElement).toHaveAttribute("data-theme", "light");
  });
  it("standalone detail denies another salesperson record", () => {
    const v = app("Salesperson");
    v.rerender(
      <StrikeProvider>
        <StrikeApp page="leads" leadId="SL000004" />
      </StrikeProvider>,
    );
    expect(screen.getByRole("alert")).toHaveTextContent("Lead is outside your permitted records");
  });
  it("schedule retains its original calendar grid and visit creation actions", () => {
    app("Salesperson", "planner");
    expect(document.querySelector(".calendar-grid")).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Hourly visit schedule" })).not.toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Unplanned Visit" })[0]).toBeInTheDocument();
  });
  it("sales agent dashboard has lead activities and Add Lead before Add Visit Plan", () => {
    app("Salesperson");
    expect(screen.queryByText("TEAM COVERAGE")).not.toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Your activities" })).toBeInTheDocument();
    const actions = screen.getByRole("button", { name: "Add Lead" }).parentElement!;
    expect(
      within(actions)
        .getAllByRole("button")
        .map((b) => b.textContent),
    ).toEqual(["Add Lead", "Add Visit Plan"]);
    expect(screen.getByRole("heading", { name: "Lead status" })).toBeInTheDocument();
  });
  it("detail page keeps the full lead browser on its right", () => {
    const v = app("Admin");
    v.rerender(
      <StrikeProvider>
        <StrikeApp page="leads" leadId="SL000001" />
      </StrikeProvider>,
    );
    const panel = screen.getByLabelText("Browse leads");
    const buttons = Array.from(panel.querySelectorAll("button")).map(
      (button) => button.textContent,
    );
    for (const name of ["Active", "Unassigned", "Archived", "Table", "Board"])
      expect(buttons).toContain(name);
    expect(within(panel).getByPlaceholderText("Search lead, ID, or contact…")).toBeInTheDocument();
  });
  it("sidebar sits outside the main box and centered top navigation remains inside", () => {
    app("Admin");
    const sidebar = screen.getByLabelText("Workspace sidebar");
    const navigation = screen.getByRole("navigation", { name: "Main navigation" });
    expect(sidebar.closest(".app-shell")).toBeNull();
    expect(navigation.closest(".app-shell")).not.toBeNull();
    expect(sidebar.parentElement).toHaveClass("external-sidebar");
  });
  it("manager dashboard puts Add Lead after Add Visit Plan in the heading actions", () => {
    app("Manager");
    const actions = screen.getByRole("button", { name: "Add Lead" }).parentElement!;
    expect(
      within(actions)
        .getAllByRole("button")
        .map((b) => b.textContent),
    ).toEqual(["Add Visit Plan", "Add Lead"]);
    expect(actions.closest(".page-header")).not.toBeNull();
  });
  it("lead form includes the requested profile, opportunity and multi-contact fields", () => {
    app("Manager", "leads");
    fireEvent.click(screen.getByRole("button", { name: "Add Lead" }));
    const dialog = screen.getByRole("dialog");
    for (const label of [
      "Lead Type",
      "Role",
      "Designation",
      "Phone Number",
      "Address Line 1",
      "Area",
      "Region",
      "Zone",
      "Branch",
      "Referred By",
      "Parent Code",
      "Account No",
      "Total Potential Revenue / month (PKR)",
      "Total Committed Revenue (PKR)",
      "Product",
      "Opportunity Type",
      "Sales Lead Source",
      "Opportunity Timeline",
      "Main Competitor",
      "Cross Selling",
    ])
      expect(within(dialog).getByLabelText(label)).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole("button", { name: "Add contact person" }));
    expect(within(dialog).getByLabelText("Contact Person 2")).toBeInTheDocument();
  });
  it("daily visit report exposes Planned and Unplanned filtering", () => {
    app("Admin", "daily");
    fireEvent.click(screen.getByRole("button", { name: "Filter your view" }));
    const select = screen.getByRole("combobox", { name: "Visit plan type" });
    fireEvent.change(select, { target: { value: "Unplanned" } });
    expect(select).toHaveValue("Unplanned");
    expect(screen.getByRole("region", { name: "Daily visit totals" })).toBeInTheDocument();
  });
  it("admin lead page exposes reference analytics and chart controls", () => {
    app("Admin", "leads");
    expect(screen.getByText("Total TPR", { selector: ".stat-label" })).toBeInTheDocument();
    expect(screen.getByText("Total TCR", { selector: ".stat-label" })).toBeInTheDocument();
    for (const title of [
      "Lead performance",
      "Activities",
      "Pipeline Stages",
      "Opportunity Type",
      "Product",
    ])
      expect(screen.getByRole("heading", { name: title })).toBeInTheDocument();
  });
  it("date filters start closed, quick ranges work, and applying closes the panel", () => {
    app("Admin");
    const toggle = screen.getByRole("button", { name: /Filter your view/ });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(screen.getByLabelText("From")).not.toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "This Week" }));
    expect(screen.getByLabelText("From")).toHaveValue("2026-12-14");
    expect(screen.getByLabelText("Through")).toHaveValue("2026-12-20");
    fireEvent.click(toggle);
    expect(screen.getByLabelText("From")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Apply filters" }));
    expect(toggle).toHaveAttribute("aria-expanded", "false");
  });
  it("top right contains role with no extra sidebar toggle or workspace pill", () => {
    app("Admin");
    const header = document.querySelector(".app-topbar")!;
    expect(header.querySelector(".role-select")).not.toBeNull();
    expect(
      within(header as HTMLElement).queryByRole("button", { name: "Collapse sidebar" }),
    ).not.toBeInTheDocument();
    expect(screen.queryByText("Sample workspace")).not.toBeInTheDocument();
  });
  it("activity summary has table/chart controls, correct revenue labels and count drilldowns", () => {
    app("Salesperson");
    const panel = screen.getByRole("region", { name: "Your activities" });
    expect(within(panel).getByText("TPR")).toHaveAttribute("title", "Total Potential Revenue");
    expect(within(panel).getByText("TCR")).toHaveAttribute("title", "Expected/Committed Revenue");
    fireEvent.click(within(panel).getByRole("button", { name: "Chart" }));
    expect(within(panel).getByRole("button", { name: "Chart" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    fireEvent.click(within(panel).getAllByRole("button", { name: /: \d+ activities/ })[0]!);
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });
  it("dashboard omits the subtitle and Setup top-nav link", () => {
    app("Admin");
    expect(
      screen.queryByText("A clear view of your visits, team, and the business ahead."),
    ).not.toBeInTheDocument();
    expect(
      within(screen.getByRole("navigation", { name: "Main navigation" })).queryByRole("button", {
        name: "Setup",
      }),
    ).not.toBeInTheDocument();
  });
  it("quick range pressed state follows the applied dates", () => {
    app("Admin");
    const today = screen.getByRole("button", { name: "Today" }),
      yesterday = screen.getByRole("button", { name: "Yesterday" });
    fireEvent.click(today);
    expect(today).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(yesterday);
    expect(yesterday).toHaveAttribute("aria-pressed", "true");
    expect(today).toHaveAttribute("aria-pressed", "false");
  });
  it("lead toolbar has close first and icon-only edit, attachment and archive actions", () => {
    const v = app("Admin");
    v.rerender(
      <StrikeProvider>
        <StrikeApp page="leads" leadId="SL000001" />
      </StrikeProvider>,
    );
    const toolbar = document.querySelector(".detail-toolbar")!;
    expect(toolbar.querySelector("button")).toHaveAttribute("aria-label", "Close detail");
    for (const label of ["Edit Lead", "Attach Evidence", "Archive"]) {
      const button = within(toolbar as HTMLElement).getByRole("button", { name: label });
      expect(button.textContent).toBe("");
      expect(button.querySelector("svg")).not.toBeNull();
    }
    expect(toolbar.nextElementSibling).toHaveClass("lead-detail-heading");
  });
});
