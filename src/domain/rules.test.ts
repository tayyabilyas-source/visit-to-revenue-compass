import { describe, it, expect, beforeEach } from "vitest";
import { freshDatabase, Repository } from "../data/repository";
import { roles, pages, type Database, type Role, type FormValues, type Lead } from "./model";
import {
  metrics,
  staffScope,
  days,
  leadStats,
  amount,
  canPage,
  team,
  allowed,
  me,
  canRead,
  canWrite,
  canRefer,
  windowOpen,
  canCancel,
  canReport,
  targetStart,
  similar,
  validateRange,
  validateLead,
  accountsFor,
  validateFollowup,
  validateEvidence,
  validateCorrespondence,
  achievement,
  visitCustomers,
  day,
  TODAY,
} from "./rules";
import {
  acquisitionRow,
  movement,
  parseRevenue,
  parseCSV,
  csvText,
  previewImport,
  validateUser,
  validateAbsence,
  hierarchy,
  lastPhysicalVisit,
} from "./reports";
let db: Database;
beforeEach(() => {
  db = freshDatabase();
});
describe("Fresh prototype parity · 09-Dec-26 through 15-Dec-26", () => {
  const expectations: [Role, number, number, number, number, number][] = [
    ["Admin", 30, 16, 25, 5, 155000],
    ["National", 30, 16, 25, 5, 155000],
    ["Manager", 25, 14, 21, 4, 115000],
    ["Salesperson", 10, 6, 10, 3, 25000],
    ["Coordinator", 30, 16, 25, 5, 155000],
  ];
  it.each(expectations)("%s visit totals", (role, target, completed, planned, missed, revenue) => {
    const f = { from: "2026-12-09", to: "2026-12-15" },
      m = metrics(db, staffScope(db, role, f), days(f.from, f.to));
    expect({
      target: m.target,
      completed: m.done.length,
      planned: m.plans.length,
      missed: m.missed.length,
      revenue: m.revenue,
    }).toEqual({ target, completed, planned, missed, revenue });
  });
  const leads: [Role, number, number, number, number, number, number, number, number][] = [
    ["Admin", 11, 195000, 3, 25000, 1, 1, 1, 6],
    ["National", 11, 195000, 3, 25000, 1, 1, 1, 6],
    ["Manager", 10, 180000, 3, 25000, 1, 1, 1, 5],
    ["Salesperson", 4, 42500, 2, 12500, 1, 1, 1, 3],
    ["Coordinator", 10, 170000, 3, 25000, 1, 1, 1, 6],
  ];
  it.each(leads)(
    "%s lead totals",
    (role, count, revenue, closing, closingRevenue, overdue, today, tomorrow, week) => {
      const stats = leadStats(db, role);
      expect(stats.map((a) => a.length)).toEqual([count, closing, overdue, today, tomorrow, week]);
      expect(stats.slice(0, 2).map((a) => a.reduce((s, l) => s + amount(l.amounts), 0))).toEqual([
        revenue,
        closingRevenue,
      ]);
    },
  );
});
describe("Scope and permissions", () => {
  it("recurses through reporting hierarchy", () => {
    expect(team(db, "M01")).toEqual(["M01", "S01", "S02", "S04"]);
    expect(allowed(db, "Manager", "S03")).toBe(false);
    expect(allowed(db, "Salesperson", "S01")).toBe(true);
  });
  it.each(roles)("%s access matrix is exact", (role) => {
    for (const p of Object.keys(pages) as (keyof typeof pages)[]) {
      const expected = ["users", "settings", "acquisition", "revenue", "strike", "sales", "activities"].includes(p)
        ? role === "Admin"
        : p === "attendance"
          ? ["Admin", "National", "Manager"].includes(role)
          : p === "imports"
            ? ["Admin", "Coordinator"].includes(role)
            : true;
      expect(canPage(role, p)).toBe(expected);
    }
  });
  it("coordinator reads owned but not unassigned leads and cannot write", () => {
    expect(canRead(db, "Coordinator", db.leads[0]!)).toBe(true);
    expect(canRead(db, "Coordinator", db.leads[8]!)).toBe(false);
    expect(canWrite(db, "Coordinator", db.leads[0]!)).toBe(false);
  });
  it("salespeople cannot read or reference another owner's archived leads", () => {
    const l = db.leads[12]!;
    expect(canRead(db, "Salesperson", l)).toBe(false);
    expect(canRefer(db, "Salesperson", l)).toBe(false);
    expect(canWrite(db, "Admin", l)).toBe(false);
  });
});
describe("Visits and targets", () => {
  it("cutoff is inclusive at 22:00 and applies to tomorrow only", () => {
    expect(windowOpen(db, day(1), "22:00")).toBe(true);
    expect(windowOpen(db, day(1), "22:01")).toBe(false);
    expect(windowOpen(db, day(2), "23:59")).toBe(true);
    expect(windowOpen(db, TODAY)).toBe(false);
  });
  it("targets start on the eighth working day inclusive, excluding holidays", () => {
    const p = { ...db.staff[3]!, start: "2026-12-01" };
    expect(targetStart(db, p)).toBe("2026-12-10");
    db.cfg.holidays = "2026-12-04";
    expect(targetStart(db, p)).toBe("2026-12-11");
  });
  it("deduplicates customer-date across people, completed wins, revenue once per customer", () => {
    db.visits = [
      {
        ...db.visits[0]!,
        id: 1,
        date: TODAY,
        owner: "S01",
        customer: "CU1",
        status: "Missed",
        unplanned: false,
      },
      {
        ...db.visits[0]!,
        id: 2,
        date: TODAY,
        owner: "S02",
        customer: "CU1",
        status: "Completed",
        unplanned: false,
      },
      {
        ...db.visits[0]!,
        id: 3,
        date: day(-1),
        owner: "S01",
        customer: "CU1",
        status: "Completed",
        unplanned: false,
      },
    ];
    const m = metrics(
      db,
      db.staff.filter((p) => ["S01", "S02"].includes(p.id)),
      [day(-1), TODAY],
    );
    expect(m.plans).toHaveLength(2);
    expect(m.done).toHaveLength(2);
    expect(m.revenue).toBe(10000);
  });
  it("does not give targets on inactive date, absence, or to Telesales", () => {
    const f = { from: "2026-12-09", to: TODAY },
      ps = staffScope(db, "Admin", f);
    const former = db.staff.find((p) => p.id === "S04")!;
    expect(metrics(db, [former], ["2026-12-11"]).target).toBe(0);
    expect(metrics(db, [db.staff.find((p) => p.id === "S02")!], ["2026-12-14"]).target).toBe(0);
    db.staff[3]!.channel = "Telesales";
    expect(staffScope(db, "Admin", f).map((p) => p.id)).not.toContain("S01");
  });
  it("cancel and outcome permissions match the prototype", () => {
    const v = db.visits.find(
      (v) => v.owner === "S01" && v.date === TODAY && v.status === "Planned",
    )!;
    expect(canCancel(db, "Admin", v)).toBe(true);
    expect(canCancel(db, "Salesperson", v)).toBe(false);
    expect(canReport(db, "Salesperson", v)).toBe(true);
    expect(canReport(db, "Manager", v)).toBe(false);
    expect(canReport(db, "Admin", { ...v, status: "Cancelled" })).toBe(false);
  });
  it("new visit customers come from the pipeline, not master customers", () => {
    const records = visitCustomers(db, "Salesperson", "S01", "New");
    expect(records.every((c) => "stage" in c && !c.archived && !c.customer)).toBe(true);
  });
  it("rejects reversed and over-year ranges", () => {
    expect(() => validateRange(TODAY, day(-1))).toThrow("Choose a range of at most one year");
    expect(() => validateRange("2025-01-01", TODAY)).toThrow();
  });
  it("achievement uses rounded percent and correct direction", () => {
    expect(achievement(2, 3)).toEqual({ value: 67, up: false });
    expect(achievement(3, 3)).toEqual({ value: 100, up: true });
    expect(achievement(1, 0)).toBeNull();
  });
});
function values(l?: Lead): FormValues {
  return {
    name: l?.name || "Unique Test Enterprise",
    contact: "Test Contact",
    phone: "03000000000",
    email: "",
    owner: l?.owner || "S01",
    branch: "Sample Central",
    stage: l?.stage || "New",
    close: l?.close || "",
    follow: l?.follow || "",
    action: l?.action || "",
    reason: "",
    duplicate: "",
    numbers: "",
    won: TODAY,
  };
}
describe("Lead rules", () => {
  it("normalizes company suffixes and uses Jaccard threshold 0.6", () => {
    expect(similar("Acme Private Limited", "ACME LTD")).toBe(true);
    expect(similar("A B C", "A B C D E")).toBe(true);
    expect(similar("A B", "A C D")).toBe(false);
  });
  it("requires company, contact, and a valid contact method", () => {
    expect(() => validateLead(db, "Admin", { ...values(), phone: "" }, [])).toThrow(
      "Company, contact and phone or email are required",
    );
    expect(() => validateLead(db, "Admin", { ...values(), email: "bad" }, [])).toThrow(
      "Invalid contact email",
    );
  });
  it("requires active owner and expected <= total", () => {
    expect(() => validateLead(db, "Admin", { ...values(), owner: "S04" }, [])).toThrow(
      "Choose an active owner within your reporting hierarchy",
    );
    expect(() =>
      validateLead(db, "Admin", values(), [
        { product: "Domestic", relevant: true, total: 1, expected: 2 },
      ]),
    ).toThrow("Expected potential cannot exceed total potential");
  });
  it.each(["Qualified", "Proposal Submitted", "Negotiation"])(
    "%s needs close date and assessed product",
    (stage) => {
      expect(() => validateLead(db, "Admin", { ...values(), stage }, [])).toThrow(
        "Target closing date is required from Qualified onwards",
      );
      expect(() => validateLead(db, "Admin", { ...values(), stage, close: TODAY }, [])).toThrow(
        "Assess relevant product potential before qualification",
      );
    },
  );
  it("stage, closing date and pending follow-up changes need reasons", () => {
    const l = db.leads[2]!;
    expect(() => validateLead(db, "Admin", { ...values(l), stage: "New" }, l.amounts, l)).toThrow(
      "A reason is required for a stage change",
    );
    expect(() => validateLead(db, "Admin", { ...values(l), close: TODAY }, l.amounts, l)).toThrow(
      "Explain the target closing date change",
    );
    expect(() => validateLead(db, "Admin", { ...values(l), follow: day(3) }, l.amounts, l)).toThrow(
      "Explain the follow-up date change",
    );
  });
  it("Lost and On Hold require their reasons and review dates", () => {
    expect(() => validateLead(db, "Admin", { ...values(), stage: "Lost" }, [])).toThrow(
      "Lost reason is required",
    );
    expect(() =>
      validateLead(db, "Admin", { ...values(), stage: "On Hold", reason: "Wait" }, []),
    ).toThrow("On Hold requires a reason and review date");
  });
  it("only management reopens a closed lead", () => {
    const l = db.leads[6]!;
    expect(() =>
      validateLead(
        db,
        "Salesperson",
        { ...values(l), stage: "New", reason: "Reopen" },
        l.amounts,
        l,
      ),
    ).toThrow("A manager must reopen a closed lead");
  });
  it("similar separate leads require a reason", () => {
    expect(() => validateLead(db, "Admin", { ...values(), name: db.leads[0]!.name }, [])).toThrow(
      "A similar lead exists. Review matches and explain why this is a separate lead",
    );
  });
  it("accounts have full format, no duplicates, no cross-attribution", () => {
    expect(() => accountsFor(db, undefined, "123")).toThrow("Use the full customer account number");
    expect(() => accountsFor(db, undefined, "AAA-BBB-101,AAA-BBB-101")).toThrow(
      "Duplicate account",
    );
    expect(() => accountsFor(db, undefined, "AAA-BBB-01")).toThrow(
      "Account is already attributed to another lead",
    );
    expect(accountsFor(db, undefined, "AAA-BBB-A1")).toEqual(["AAA-BBB-A1"]);
  });
  it("Won needs accounts, assessed potential; only Admin backdates", () => {
    expect(() => validateLead(db, "Admin", { ...values(), stage: "Won" }, [])).toThrow(
      "Link at least one account before marking Won",
    );
    expect(() =>
      validateLead(
        db,
        "Salesperson",
        { ...values(), stage: "Won", numbers: "AAA-BBB-101", won: day(-1) },
        [],
      ),
    ).toThrow("Only Admin can backdate the won date");
    expect(() =>
      validateLead(db, "Admin", { ...values(), stage: "Won", numbers: "AAA-BBB-101" }, []),
    ).toThrow("Assess expected potential before winning");
  });
  it("follow-up rescheduling requires date, reason, and action", () => {
    expect(() => validateFollowup({ outcome: "Reschedule", date: day(1), reason: "" })).toThrow(
      "Rescheduling requires a reason and a date",
    );
    expect(() =>
      validateFollowup({ outcome: "Reschedule", date: day(1), reason: "Delay", action: "" }),
    ).toThrow("Next action is required");
    expect(() => validateFollowup({ date: day(-1) })).toThrow(
      "Next follow-up must be today or future",
    );
  });
  it("correspondence is never future dated and needs subject / remarks", () => {
    const l = db.leads[0]!;
    expect(() => validateCorrespondence(l, { date: day(1), time: "10:00" })).toThrow(
      "Correspondence cannot be future dated",
    );
    expect(() => validateCorrespondence(l, { date: TODAY, time: "10:00" })).toThrow(
      "Subject and correspondence remarks are required",
    );
  });
  it("evidence is limited to supported nonempty files <= 2 MB and needs title / type", () => {
    expect(() => validateEvidence(new File(["a"], "x.exe"), "File", "Other")).toThrow(
      "Choose a supported document and title",
    );
    expect(() => validateEvidence(new File([], "x.pdf"), "File", "Proposal")).toThrow(
      "Each file must be at most 2 MB",
    );
    expect(() =>
      validateEvidence(new File(["x".repeat(2097153)], "x.pdf"), "File", "Proposal"),
    ).toThrow("Each file must be at most 2 MB");
    expect(() => validateEvidence(new File(["a"], "x.pdf"), "", "Proposal")).toThrow();
  });
});
describe("Revenue, imports, and setup", () => {
  it("six-month acquisition uses frozen baseline, missing is not zero", () => {
    const l = db.leads[11]!,
      r = acquisitionRow(db, l, "2026-07");
    expect(r.base).toBe(32500);
    expect(r.values).toEqual([8000, 11000, 0, 19500, 23000, 27000]);
    expect(r.achievements[2]).toBe("0.0%");
    expect(r.partial[0]).toBe(true);
    expect(acquisitionRow(db, l, "2027-01").values).toEqual([null, null, null, null, null, null]);
  });
  it("movement precedence and formula use baseline and customer expected values", () => {
    expect(movement(db, "CU3", "November 2026", "November 2026", 20000).status).toBe(
      "Data unavailable",
    );
    expect(movement(db, "CU1", "November 2026", "November 2026", 10000).status).toBe(
      "Periods not comparable",
    );
    expect(movement(db, "CU2", "November 2026", "October 2026", 15000).status).toBe(
      "Activated / resumed business",
    );
    expect(movement(db, "CU1", "November 2026", "October 2026", 10000).achievement).toBe("51.0%");
  });
  it("revenue import normalizes aliases, replaces matches and rejects duplicate keys", () => {
    expect(
      parseRevenue(db, "Month,Account Number,Product,Revenue\n2026-12,aaa-bbb-01,Dom,22000"),
    ).toEqual({ "2026-12|AAA-BBB-01|Domestic": 22000 });
    expect(() =>
      parseRevenue(db, "Month,Account Number,Product,Revenue\n2026-12,AAA-BBB-01,Dom,-1"),
    ).toThrow("Expected a non-negative number");
    expect(() =>
      parseRevenue(
        db,
        "Month,Account Number,Product,Revenue\n2026-12,AAA-BBB-01,Dom,1\n2026-12,AAA-BBB-01,Domestic,2",
      ),
    ).toThrow("Duplicate month/account/product in file");
  });
  it("CSV handles quoted newlines, commas, escapes, and formula injection guard", () => {
    expect(parseCSV('A,B\r\n"a,b","a""b"\r\n"line\nb",2')).toEqual([
      ["A", "B"],
      ["a,b", 'a"b'],
      ["line\nb", "2"],
    ]);
    expect(() => parseCSV('"unterminated')).toThrow("Invalid CSV");
    expect(csvText([["=SUM(A1)", "+x", "@x", "-x"]])).toBe('"\'=SUM(A1)","\'+x","\'@x","\'-x"');
  });
  it("source import previews only exact-width unique rows", () => {
    const p = previewImport(
      db,
      "existing",
      "Account Number,Customer Name,Branch,Employee ID\nA,B,C,D\nA,B,C,D\nX,Y",
      "x.csv",
    );
    expect([p.accepted, p.duplicates, p.issues.length]).toEqual([1, 1, 1]);
  });
  it("user validation enforces duplicate IDs/emails, reporting cycles, and dates", () => {
    const x = { ...db.staff[3], target: String(db.staff[3]!.target) } as unknown as FormValues;
    expect(() => validateUser(db, x)).toThrow("Duplicate User ID: S01");
    expect(() => validateUser(db, { ...x, id: "NEW" })).toThrow(
      "Duplicate email: s01@example.invalid",
    );
    expect(() =>
      validateUser(
        db,
        { ...x, id: "M01", email: "m01@example.invalid", manager: "S01" },
        db.staff[2],
      ),
    ).toThrow("Reporting hierarchy contains a cycle");
    expect(() => validateUser(db, { ...x, active: "No", end: "" }, db.staff[3])).toThrow(
      "Select an inactive date when marking a user inactive",
    );
  });
  it("attendance preserves prototype same-day create exception and prevents overlaps", () => {
    expect(() =>
      validateAbsence(db, "Manager", { owner: "S01", from: TODAY, to: TODAY }),
    ).not.toThrow();
    expect(() =>
      validateAbsence(db, "Manager", { owner: "S02", from: day(-1), to: day(-1) }),
    ).toThrow("Today and past absence days are locked. Only administrators can correct them.");
    expect(() => validateAbsence(db, "Admin", { owner: "S02", from: day(-1), to: TODAY })).toThrow(
      "This member already has an absence covering these dates",
    );
  });
  it("hierarchy contains subtotals and every scoped person", () => {
    const ps = staffScope(db, "Admin", { from: day(-6), to: TODAY }),
      rows = hierarchy(db, ps);
    expect(
      rows
        .filter((r) => r.level === "person")
        .map((r) => r.person!.id)
        .sort(),
    ).toEqual(ps.map((p) => p.id).sort());
    expect(rows[0]!.members).toEqual(ps);
  });
});
describe("Repository mutation enforcement", () => {
  let repo: Repository;
  beforeEach(() => {
    repo = new Repository();
  });
  it("records history on changes and freezes potential at first win", () => {
    const x = { ...values(), stage: "Won", numbers: "AAA-BBB-101" },
      id = repo.saveLead("Admin", x, [
        { product: "Domestic", total: 20000, expected: 10000, relevant: true },
      ]),
      l = repo.snapshot().leads.find((l) => l.id === id)!;
    repo.saveLead(
      "Admin",
      { ...values(l), reason: "Reassessed" },
      [{ product: "Domestic", total: 40000, expected: 20000, relevant: true }],
      id,
    );
    expect(l.frozen[0]!.expected).toBe(10000);
    expect(l.history).toHaveLength(2);
  });
  it("reassignment requires reason, inactive current owner for non-admin, and scoped active owner", () => {
    expect(() => repo.assignLead("Manager", "SL000001", "S02", "Transfer")).toThrow();
    expect(() => repo.assignLead("Admin", "SL000001", "S02", "")).toThrow(
      "Reassignment reason is required",
    );
    repo.assignLead("Manager", "SL000010", "S02", "Owner left");
    expect(repo.snapshot().leads[9]!.owner).toBe("S02");
  });
  it("cannot unlink a won lead’s only account or edit archived leads", () => {
    expect(() => repo.unlinkAccount("Admin", "SL000007", "AAA-BBB-01", "Correction")).toThrow(
      "A won lead must retain at least one account",
    );
    expect(() => repo.archiveLead("Coordinator", "SL000001", "Archive")).toThrow(
      "You cannot update this lead",
    );
    expect(() => repo.followup("Admin", "SL000011", { outcome: "Complete Follow-Up" })).toThrow(
      "You cannot update this lead",
    );
  });
  it("correspondence changes neither lead stage nor visit status", () => {
    const before = repo.snapshot().visits.map((v) => v.status);
    repo.correspond(
      "Admin",
      "SL000001",
      {
        channel: "Call",
        date: TODAY,
        time: "10:00",
        subject: "Check in",
        remarks: "Discussed volumes",
      },
      [],
    );
    expect(repo.snapshot().visits.map((v) => v.status)).toEqual(before);
    expect(repo.snapshot().leads[0]!.stage).toBe("Negotiation");
  });
  it("reactivates matching cancelled plans and retains their IDs", () => {
    const v = repo.snapshot().visits.find((v) => v.status === "Cancelled")!;
    const n = repo.snapshot().visits.length;
    repo.saveVisit("Salesperson", {
      owner: v.owner,
      customer: v.customer,
      date: v.date,
      time: "11:00",
      mode: v.mode,
      type: v.type,
      purpose: v.purpose,
    });
    expect(repo.snapshot().visits).toHaveLength(n);
    expect(repo.snapshot().visits.find((x) => x.id === v.id)!.status).toBe("Planned");
  });
  it("unplanned visits cannot bypass existing plans", () => {
    expect(() =>
      repo.saveVisit(
        "Salesperson",
        {
          owner: "S01",
          customer: "CU1",
          date: TODAY,
          time: "10:00",
          type: "Existing",
          mode: "Physical",
          purpose: "Retention",
          status: "Completed",
        },
        undefined,
        true,
      ),
    ).toThrow("You have a plan for this customer today. Update its outcome instead");
  });
  it("folder scan and migration run once only", () => {
    repo.scan("Admin");
    const logs = repo.snapshot().logs.length;
    expect(repo.scan("Admin")).toBe("No new or changed reports found");
    expect(repo.snapshot().logs).toHaveLength(logs);
    expect(repo.migrate("Admin")).toBe("2 Leads Imported");
    const n = repo.snapshot().leads.length;
    repo.migrate("Admin");
    expect(repo.snapshot().leads).toHaveLength(n);
  });
  it("master customers keep locked account and owner", () => {
    const c = repo.snapshot().customers[0]!;
    repo.saveCustomer(
      "Admin",
      {
        name: c.name,
        branch: "Sample Central",
        account: "AAA-BBB-999",
        owner: "S03",
        total: "30000",
        expected: "10000",
        type: "Existing",
        potential: "High",
      },
      c.id,
    );
    expect(c.account).toBe("AAA-BBB-01");
    expect(c.owner).toBe("S01");
  });
  it("reload/reset restores fresh sample data", () => {
    repo.archiveLead("Admin", "SL000001", "Test");
    repo.reset();
    expect(repo.snapshot().leads[0]!.archived).toBe(false);
  });
});
