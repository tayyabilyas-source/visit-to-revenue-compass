import sample from "./sample.json";
import { crfUniqueId } from "../domain/crf";
import type {
  Database,
  Role,
  Lead,
  Visit,
  FormValues,
  ProductAmount,
  Absence,
  Person,
  Customer,
  DigitalCrf,
  CrfDocument,
} from "../domain/model";
import {
  canWrite,
  canRead,
  canRefer,
  canCancel,
  canReport,
  canEditVisit,
  isAdmin,
  management,
  operations,
  closed,
  allowed,
  reps,
  me,
  person,
  who,
  TODAY,
  NOW,
  refreshClock,
  day,
  add,
  windowOpen,
  must,
  validateLead,
  validateFollowup,
  validateEvidence,
  validateCorrespondence,
  accountsFor,
  visitCustomers,
  uniq,
} from "../domain/rules";
import { parseRevenue, previewImport, validateAbsence, validateUser } from "../domain/reports";

export function freshDatabase(): Database {
  const db: Database = {
    ...(structuredClone(sample) as unknown as Omit<
      Database,
      "disabledOptions" | "logs" | "issues" | "scanDone" | "migrated"
    >),
    disabledOptions: [],
    logs: [["sample-activities.csv", "activities", "DONE", 2, 0, 1, "Review import issues"]],
    issues: [["sample-activities.csv", 4, "Unmapped STRIKE creator · Sample Alias"]],
    scanDone: false,
    migrated: false,
  };
  for (const p of db.staff)
    if (p.role === "National") {
      p.name = p.name.replace(/\bNational\b/g, "HOD");
      p.designation = p.designation.replace(/\bNational\b/g, "HOD");
    }
  return db;
}
export class Repository {
  private db = freshDatabase();
  private listeners = new Set<() => void>();
  private uid = Math.max(40, ...this.db.visits.map((v) => v.id));
  private idEnd = Infinity;
  private sharedChanged: (() => void) | undefined;
  snapshot = () => this.db;
  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  };
  private changed() {
    this.db = { ...this.db };
    this.listeners.forEach((fn) => fn());
    this.sharedChanged?.();
  }
  replaceShared(db: Database) {
    this.db = db;
    this.listeners.forEach((fn) => fn());
  }
  attachShared(start: number, end: number, changed: () => void) {
    this.uid = start;
    this.idEnd = end;
    this.sharedChanged = changed;
  }
  detachShared() {
    this.sharedChanged = undefined;
  }
  private nextId() {
    must(this.uid < this.idEnd, "Reload shared data before creating more records");
    return ++this.uid;
  }
  createCrf(role: Role, reference?: string) {
    const source = reference ? this.crfFor(role, reference) : undefined;
    const now = new Date().toISOString();
    const record: DigitalCrf = {
      id: "CRF-" + crfUniqueId(),
      owner: me(this.db, role).id,
      title: source?.title || "Untitled customer",
      values: { ...source?.values },
      createdAt: now,
      updatedAt: now,
      documents: [],
      ...(source ? { reference: source.id } : {}),
    };
    this.db.crfs = [...(this.db.crfs || []), record];
    this.changed();
    return record.id;
  }
  private crfFor(role: Role, id: string) {
    const record = this.db.crfs?.find((r) => r.id === id);
    must(record && (isAdmin(role) || record.owner === me(this.db, role).id), "CRF unavailable");
    return record;
  }
  updateCrf(role: Role, id: string, values: Record<string, string>) {
    const record = this.crfFor(role, id);
    must(!record.archivedAt, "Unarchive this CRF before editing");
    must(!record.savedAt, "Saved CRFs are locked. Create a new CRF from reference.");
    record.values = { ...values };
    record.title = values["client_name"]?.trim() || "Untitled customer";
    record.updatedAt = new Date().toISOString();
    this.changed();
  }
  saveCrf(role: Role, id: string, values: Record<string, string>, pdf: File) {
    const record = this.crfFor(role, id);
    must(!record.archivedAt, "Unarchive this CRF before saving");
    must(!record.savedAt, "This CRF is already locked");
    for (const key of ["client_name", "contact_person", "contact_no", "email", "address1", "city"])
      must(values[key]?.trim(), "Complete customer and contact details before saving");
    must(
      pdf.type === "application/pdf" && pdf.size > 0 && pdf.size <= 2097152,
      "Generated PDF must be at most 2 MB",
    );
    record.values = { ...values };
    record.title = values["client_name"]!.trim();
    record.generatedPdf = pdf;
    record.savedAt = record.updatedAt = new Date().toISOString();
    this.changed();
  }
  addCrfDocument(role: Role, id: string, doc: CrfDocument) {
    const record = this.crfFor(role, id);
    must(!record.archivedAt, "Unarchive this CRF before adding documents");
    must(record.savedAt && record.generatedPdf, "Save and lock this CRF first");
    must(
      doc.name.trim() && doc.file.size > 0 && doc.file.size <= 2097152,
      "Document name required; maximum file size is 2 MB",
    );
    must(
      ["application/pdf", "image/jpeg", "image/png"].includes(doc.file.type),
      "Upload a PDF, JPG or PNG",
    );
    if (doc.category === "Signed CRF") {
      must(doc.file.type === "application/pdf", "Customer-signed CRF must be a PDF");
      must(
        !record.documents.some((d) => d.category === "Signed CRF"),
        "Signed CRF already uploaded",
      );
    }
    record.documents = [...record.documents, doc];
    record.updatedAt = new Date().toISOString();
    this.changed();
  }
  archiveCrf(role: Role, id: string, archived: boolean) {
    const record = this.crfFor(role, id);
    if (archived) {
      must(
        !record.savedAt || record.documents.some((d) => d.category === "Signed CRF"),
        "Awaiting-signature CRFs must stay in the active library",
      );
      record.archivedAt = new Date().toISOString();
    } else delete record.archivedAt;
    record.updatedAt = new Date().toISOString();
    this.changed();
  }
  reset() {
    must(!this.sharedChanged, "Shared demo data cannot be reset from this browser");
    this.db = freshDatabase();
    this.uid = Math.max(40, ...this.db.visits.map((v) => v.id));
    this.changed();
  }
  private writable(role: Role, l: Lead) {
    must(canWrite(this.db, role, l), "You cannot update this lead");
  }
  private history(role: Role, l: Lead, title: string, body = "") {
    const at = new Date().toISOString();
    l.lastActivityAt = at;
    l.history.unshift({ title, body: body || who(this.db, me(this.db, role).id), at });
    this.changed();
  }
  updateLeadStage(role: Role, id: string, stage: string, reason: string) {
    const l = this.db.leads.find((item) => item.id === id);
    must(l, "Lead not found");
    this.writable(role, l);
    must(!l.archived, "Archived leads are read-only");
    must(!closed(l), "Closed leads cannot change stage");
    must(this.db.stages.includes(stage) && stage !== "Won", "Choose an available stage");
    must(stage !== l.stage, "Choose a different stage");
    l.stage = stage;
    this.history(role, l, "Stage Updated · " + stage, reason.trim());
  }
  saveLead(role: Role, x: FormValues, amounts: ProductAmount[], id?: string, priorId?: string) {
    if (x["accountNo"] && x["stage"] === "Won" && !x["numbers"])
      x = { ...x, numbers: x["accountNo"] };
    const old = this.db.leads.find((l) => l.id === id),
      prior = this.db.leads.find((l) => l.id === priorId);
    if (old) this.writable(role, old);
    else must(role !== "Coordinator", "You do not have permission for this action");
    if (prior) must(canRefer(this.db, role, prior), "Lead is outside your permitted records");
    const result = validateLead(this.db, role, x, amounts, old, prior),
      l: Lead = old || {
        id: "SL" + String(this.nextId()).padStart(6, "0"),
        name: "",
        customer: "",
        owner: "",
        stage: "New",
        branch: "",
        contact: "",
        email: "",
        phone: "",
        source: "",
        action: "",
        follow: "",
        close: "",
        amounts: [],
        accounts: [],
        won: "",
        frozen: [],
        archived: false,
        history: [],
        evidence: [],
      };
    const done = x["follow"] === l.follow && l.done;
    if (x["accountNo"]?.trim())
      result.accounts = uniq([...result.accounts, ...accountsFor(this.db, old, x["accountNo"])]);
    const contacts = Object.keys(x)
      .filter((k) => /^extraName\d+$/.test(k))
      .map((k) => {
        const i = k.slice(9);
        return {
          name: x[k] || "",
          role: x["extraRole" + i] || "",
          designation: x["extraDesignation" + i] || "",
          phone: x["extraPhone" + i] || "",
          email: x["extraEmail" + i] || "",
        };
      })
      .filter((c) => c.name);
    must(
      contacts.every((c) => !c.email || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.email)),
      "Invalid contact email",
    );
    if (!old) l.createdAt = TODAY + "T" + NOW + "+05:00";
    for (const key of [
      "leadType",
      "contactRole",
      "region",
      "zone",
      "area",
      "referredBy",
      "parentCode",
      "accountNo",
      "opportunityType",
      "opportunityTimeline",
      "competitor",
      "crossSelling",
    ] as const)
      if (key in x) l[key] = x[key] || "";
    if (x["contactsIncluded"]) l.additionalContacts = contacts;
    for (const k of [
      "name",
      "contact",
      "designation",
      "phone",
      "email",
      "city",
      "address",
      "remarks",
      "source",
      "close",
      "follow",
      "action",
      "stage",
    ] as const)
      l[k] = x[k] || "";
    Object.assign(l, result, { amounts, done });
    if (prior) l.previous = prior.id;
    if (!old) this.db.leads.push(l);
    this.history(
      role,
      l,
      old ? "Lead Updated · " + l.stage : "Lead Created",
      x["reason"] || x["duplicate"],
    );
    return l.id;
  }
  assignLead(role: Role, id: string, owner: string, reason: string) {
    const l = this.db.leads.find((l) => l.id === id)!;
    this.writable(role, l);
    must(
      management(role) && (isAdmin(role) || person(this.db, l.owner)?.active !== "Yes"),
      "You do not have permission for this action",
    );
    must(
      owner &&
        owner !== l.owner &&
        person(this.db, owner)?.active === "Yes" &&
        allowed(this.db, role, owner),
      "Choose an active new owner",
    );
    must(reason.trim(), "Reassignment reason is required");
    l.owner = owner;
    l.branch = person(this.db, owner)!.branch;
    this.history(role, l, "Lead Reassigned · " + who(this.db, owner), reason);
  }
  archiveLead(role: Role, id: string, reason: string) {
    const l = this.db.leads.find((l) => l.id === id)!;
    this.writable(role, l);
    must(reason.trim(), "Archive reason is required");
    l.archived = true;
    this.history(role, l, "Lead Archived", reason);
  }
  linkAccounts(role: Role, id: string, numbers: string) {
    const l = this.db.leads.find((l) => l.id === id)!;
    this.writable(role, l);
    const a = accountsFor(this.db, l, numbers);
    must(a.length > l.accounts.length, "Add at least one new account");
    l.accounts = a;
    this.history(role, l, "Accounts Linked", a.join(", "));
  }
  unlinkAccount(role: Role, id: string, account: string, reason: string) {
    const l = this.db.leads.find((l) => l.id === id)!;
    this.writable(role, l);
    must(isAdmin(role), "You do not have permission for this action");
    must(reason.trim(), "Reason is required");
    must(l.stage !== "Won" || l.accounts.length > 1, "A won lead must retain at least one account");
    l.accounts = l.accounts.filter((a) => a !== account);
    this.history(role, l, "Account Unlinked · " + account, reason);
  }
  followup(role: Role, id: string, x: FormValues) {
    const l = this.db.leads.find((l) => l.id === id)!;
    this.writable(role, l);
    validateFollowup(x);
    l.follow = x["date"] || l.follow;
    l.done = !x["date"];
    l.action = x["action"] || l.action;
    this.history(role, l, x["outcome"]!, x["reason"]);
  }
  correspond(
    role: Role,
    id: string,
    x: FormValues,
    files: { file: File; title: string; type: string }[],
    only = false,
  ) {
    const l = this.db.leads.find((l) => l.id === id)!;
    this.writable(role, l);
    must(!only || files.length, "Choose a supported document and title");
    files.forEach((f) => validateEvidence(f.file, f.title, f.type));
    if (!only) {
      const next = validateCorrespondence(l, x);
      if (!l.firstResponseAt) l.firstResponseAt = x["date"] + "T" + x["time"] + "+05:00";
      if (next !== l.follow) l.done = false;
      else if (x["complete"]) l.done = true;
      l.follow = next;
      l.action = x["action"] || "";
    }
    l.evidence.push(...files);
    this.history(
      role,
      l,
      only ? "Evidence Uploaded" : x["channel"] + " · " + x["date"] + " " + x["time"],
      only
        ? files.map((f) => f.title).join(", ")
        : [
            x["subject"],
            x["contact"],
            x["remarks"],
            x["outcome"],
            x["reason"],
            x["plan"] ? "Plan " + x["plan"] : "",
          ]
            .filter(Boolean)
            .join(" · "),
    );
  }
  saveVisit(role: Role, x: FormValues, id?: number, out = false) {
    refreshClock();
    let v = this.db.visits.find((v) => v.id === id);
    const o = v?.owner || x["owner"]!,
      cid = v?.customer || x["customer"]!,
      d = v?.date || x["date"]!;
    must(cid, "Choose an active customer");
    must(allowed(this.db, role, o), "Plan is outside your reporting team");
    must(
      role !== "National" || o === me(this.db, role).id,
      "HOD can manage only their own visit plans",
    );
    const same = (a: Visit) => a.owner === o && a.date === d && a.customer === cid && a !== v;
    if (out) {
      must(
        d <= TODAY && (isAdmin(role) || d === TODAY),
        "Visit outcomes must be recorded on the visit date (PKT); only Admin can correct past dates",
      );
      must(!v || canReport(this.db, role, v), "Only the plan owner can update their attendance");
      if (!v)
        must(
          reps(this.db, role).some((p) => p.id === me(this.db, role).id) &&
            o === me(this.db, role).id,
          "Only the plan owner can update their attendance",
        );
      must(d < TODAY || x["time"]! <= NOW, "Actual visit time cannot be in the future");
      must(
        !this.db.visits.some((a) => same(a) && !a.unplanned),
        "You have a plan for this customer today. Update its outcome instead",
      );
      must(
        !this.db.visits.some(same),
        "An outcome already exists for this person, customer and date",
      );
      const failed = x["status"] === "Could Not Complete";
      must(!failed || x["reason"], "Select one reason only");
      must(
        !failed || x["reason"] !== "Other" || x["remarks"]?.trim(),
        "Remarks are required for Other",
      );
      const latitude = Number(x["latitude"]),
        longitude = Number(x["longitude"]),
        accuracy = Number(x["locationAccuracy"]),
        capturedAt = x["locationCapturedAt"] || "";
      must(
        x["latitude"]?.trim() &&
          x["longitude"]?.trim() &&
          x["locationAccuracy"]?.trim() &&
          Number.isFinite(latitude) &&
          Math.abs(latitude) <= 90 &&
          Number.isFinite(longitude) &&
          Math.abs(longitude) <= 180 &&
          Number.isFinite(accuracy) &&
          accuracy >= 0 &&
          capturedAt &&
          Number.isFinite(Date.parse(capturedAt)),
        "Capture your current location before saving the visit outcome.",
      );
      if (!v) {
        v = {
          id: this.nextId(),
          owner: o,
          date: d,
          customer: cid,
          type: x["type"]!,
          purpose: x["purpose"]!,
          mode: x["mode"]!,
          time: x["time"]!,
          status: "Completed",
          unplanned: true,
        };
        this.db.visits.push(v);
      }
      Object.assign(v, {
        actual: x["time"],
        status: failed ? "Not Completed" : "Completed",
        reason: failed ? x["reason"] : "",
        outRemarks: x["remarks"],
        location: {
          latitude,
          longitude,
          accuracy,
          capturedAt,
          ...(x["locationSource"] === "test" ? { source: "test" as const } : {}),
        },
      });
      if (v.unplanned) v.time = x["time"]!;
      this.changed();
      return "Visit Outcome Saved";
    }
    must(!v || canEditVisit(this.db, role, v), "Plan changed. Refresh first");
    must(
      d >= TODAY,
      "Visit plans must be for today or a future date; past-date plans are not allowed",
    );
    must(
      d !== TODAY || x["time"]! >= NOW,
      "Visit plans for today must use the current time or a later time",
    );
    must(
      d === TODAY || windowOpen(this.db, d),
      "Submission closed: the cutoff for " +
        d +
        " was " +
        add(d, -1) +
        " " +
        this.db.cfg.cutoff +
        " PKT",
    );
    must(
      !this.db.visits.some((a) => same(a) && a.status !== "Cancelled"),
      "This customer is already planned for this person on this date",
    );
    if (!v)
      must(
        visitCustomers(this.db, role, o, x["type"]!).some((c) => c.id === cid),
        "Choose an active customer",
      );
    const old = this.db.visits.find(
      (a) => a.owner === o && a.date === d && a.customer === cid && a.status === "Cancelled",
    );
    const target = v && v.status !== "Cancelled" ? v : old;
    if (target)
      Object.assign(target, x, { owner: o, customer: cid, status: "Planned", cancel: "" });
    else
      this.db.visits.push({
        ...x,
        id: this.nextId(),
        owner: o,
        date: d,
        time: x["time"]!,
        customer: cid,
        type: x["type"]!,
        purpose: x["purpose"]!,
        mode: x["mode"]!,
        status: "Planned",
        cancel: "",
      });
    this.changed();
    return old
      ? "Existing Cancelled Plan Reactivated And Scheduled"
      : "Visit Plan Saved And Submitted";
  }
  cancelVisit(role: Role, id: number, reason: string) {
    const v = this.db.visits.find((v) => v.id === id)!;
    must(canCancel(this.db, role, v), "You do not have permission for this action");
    must(reason.trim(), "Cancellation reason is required");
    v.status = "Cancelled";
    v.cancel = reason;
    this.changed();
    return "Visit Plan Cancelled. The record and history have been retained.";
  }
  saveAbsence(role: Role, x: FormValues, id?: number) {
    must(management(role), "You do not have permission for this action");
    const a = this.db.absences.find((a) => a.id === id);
    x["owner"] = x["owner"] || a?.owner || "";
    must(
      allowed(this.db, role, x["owner"]) && (isAdmin(role) || x["owner"] !== me(this.db, role).id),
      "Choose an active team member",
    );
    validateAbsence(this.db, role, x, id);
    const split = a && !isAdmin(role) && a.from <= TODAY;
    if (split) a.to = TODAY;
    if (a && !split) Object.assign(a, x);
    else this.db.absences.push({ ...x, id: this.nextId() } as unknown as Absence);
    this.changed();
    return "Absence saved. Visit targets are adjusted for the covered working days.";
  }
  cancelAbsence(role: Role, id: number) {
    const a = this.db.absences.find((a) => a.id === id)!;
    must(
      management(role) &&
        allowed(this.db, role, a.owner) &&
        (isAdmin(role) || (a.owner !== me(this.db, role).id && a.to > TODAY)),
      "You do not have permission for this action",
    );
    if (!isAdmin(role) && a.from <= TODAY) a.to = TODAY;
    else a.cancel = true;
    this.changed();
    return "Absence cancelled. Applicable targets restored.";
  }
  saveUser(role: Role, x: FormValues, id?: string) {
    must(isAdmin(role), "You do not have permission for this action");
    const old = person(this.db, id || "");
    validateUser(this.db, x, old);
    const values = { ...x, target: Number(x["target"]) } as unknown as Person;
    if (old) Object.assign(old, values);
    else this.db.staff.push(values);
    this.changed();
    return "User saved";
  }
  saveCustomer(role: Role, x: FormValues, id?: string) {
    const old = this.db.customers.find((c) => c.id === id);
    if (old) must(allowed(this.db, role, old.owner), "You do not have permission for this action");
    must(x["name"]?.trim() && x["branch"]?.trim(), "Customer name and branch are required");
    const account = (old?.master ? old.account : x["account"] || "").toUpperCase();
    must(
      !account || !this.db.customers.some((a) => a !== old && a.account === account),
      "Account already assigned to another customer",
    );
    const value = {
      ...x,
      account,
      owner: old?.master ? old.owner : x["owner"]!,
      total: +x["total"]!,
      expected: +x["expected"]!,
    };
    if (old) Object.assign(old, value);
    else
      this.db.customers.push({
        ...value,
        id: "CU" + this.nextId(),
        master: false,
        status: "Prospect",
      } as unknown as Customer);
    this.changed();
    return "Customer saved";
  }
  aliases(role: Role, aliases: string) {
    me(this.db, role).aliases = aliases;
    this.changed();
    return "Aliases saved";
  }
  classify(role: Role, index: number, mode: string) {
    must(operations(role), "You do not have permission for this action");
    const a = this.db.strikeLog[index]!;
    a.mode = mode;
    a.basis = me(this.db, role).name;
    this.changed();
    return "Contact mode classified";
  }
  importRevenue(role: Role, text: string) {
    must(isAdmin(role), "You do not have permission for this action");
    const updates = parseRevenue(this.db, text);
    Object.assign(this.db.actuals, updates);
    this.changed();
    return Object.keys(updates).length + " Monthly Revenue Rows Imported";
  }
  importSource(role: Role, kind: string, text: string, filename: string) {
    must(
      operations(role) && (kind !== "users" || isAdmin(role)),
      "You do not have permission for this action",
    );
    const p = previewImport(this.db, kind, text, filename);
    this.db.logs.unshift([
      filename,
      kind,
      "DONE",
      p.accepted,
      p.duplicates,
      p.issues.length,
      "Sample preview",
    ]);
    this.db.issues.unshift(...p.issues);
    this.changed();
    return "Import finished. " + p.issues.length + " issues require review.";
  }
  scan(role: Role) {
    must(operations(role), "You do not have permission for this action");
    if (this.db.scanDone) return "No new or changed reports found";
    this.db.logs.unshift(["sample-sales.csv", "sales", "DONE", 3, 0, 0, "Sample folder scan"]);
    this.db.scanDone = true;
    this.changed();
    return "Folder scan finished";
  }
  saveRules(role: Role, x: FormValues) {
    must(isAdmin(role), "You do not have permission for this action");
    must(/^[0-6](,[0-6])*$/.test(x["workdays"]!), "Weekdays must be comma-separated 0–6");
    must(
      !x["holidays"] ||
        x["holidays"]
          .split(",")
          .every(
            (s) =>
              /^\d{4}-\d{2}-\d{2}$/.test(s.trim()) &&
              Number.isFinite(+new Date(s.trim() + "T12:00:00Z")),
          ),
      "Select a valid date",
    );
    must(
      x["target"]?.trim() &&
        Number.isInteger(Number(x["target"])) &&
        Number(x["target"]) >= 0 &&
        Number(x["target"]) <= 100,
      "Daily visit target must be a whole number from 0 to 100",
    );
    Object.assign(this.db.cfg, x, { target: +x["target"]!, tolerance: +x["tolerance"]! });
    this.changed();
    return "Settings saved";
  }
  saveVisitTargets(role: Role, x: FormValues) {
    must(isAdmin(role), "You do not have permission for this action");
    const target = Number(x["target"]);
    must(
      x["target"]?.trim() && Number.isInteger(target) && target >= 0 && target <= 100,
      "Daily visit target must be a whole number from 0 to 100",
    );
    const members = this.db.staff.filter(
      (p) =>
        p.active === "Yes" &&
        p.eligible === "Yes" &&
        !["Administration", "Telesales"].includes(p.channel) &&
        (x["owner"] === "all" || p.id === x["owner"]),
    );
    must(members.length, "Choose an active target-eligible user");
    for (const p of members) p.target = target;
    if (x["owner"] === "all") this.db.cfg.target = target;
    this.changed();
    return `Daily visit target updated for ${members.length} user${members.length === 1 ? "" : "s"}`;
  }
  mapping(role: Role, type: string, purposes: string[]) {
    must(isAdmin(role), "You do not have permission for this action");
    must(purposes.length, "Select at least one purpose");
    this.db.types[type] = purposes;
    this.changed();
    return "Purpose mapping saved";
  }
  option(role: Role, kind: string, x: FormValues, old?: string) {
    must(isAdmin(role), "You do not have permission for this action");
    const items = {
      stage: this.db.stages,
      product: this.db.products,
      source: this.db.sources,
      document: this.db.docs,
    }[kind]!;
    const name = old || x["label"]!.trim();
    must(
      name && !items.some((p) => p !== old && p.toLowerCase() === name.toLowerCase()),
      "Supply a unique label",
    );
    if (!old && kind === "product")
      must(
        x["short"]?.trim() &&
          !this.db.short.some((s) => s.toLowerCase() === x["short"]!.toLowerCase()),
        "Product short name must be unique",
      );
    if (!old && kind === "stage")
      must(x["classification"] === "Open", "The sample supports new Open stages only.");
    const classify = (s: string) =>
      ({ Won: "Won", Lost: "Lost", "On Hold": "OnHold" })[s] || "Open";
    if (kind === "stage" && x["active"] === "No")
      must(
        items.some(
          (s) =>
            s !== name &&
            !this.db.disabledOptions.includes(kind + "|" + s) &&
            classify(s) === classify(name),
        ),
        "Keep an active stage for " + classify(name),
      );
    if (!old) {
      items.push(name);
      if (kind === "product") this.db.short.push(x["short"]!.trim());
    }
    const key = kind + "|" + name;
    this.db.disabledOptions = this.db.disabledOptions.filter((k) => k !== key);
    if (x["active"] === "No") this.db.disabledOptions.push(key);
    this.changed();
    return "Lead Option Saved";
  }
  migrate(role: Role) {
    must(isAdmin(role), "You do not have permission for this action");
    if (this.db.migrated) return "0 Leads Imported";
    for (const [name, ref, status] of [
      ["Sample Legacy A", "SRC-01", "Active"],
      ["Sample Legacy B", "SRC-02", "Archived"],
    ])
      this.db.leads.push({
        id: "SL" + String(this.nextId()).padStart(6, "0"),
        name: name!,
        owner: "S01",
        branch: "Sample Central",
        stage: "New",
        source: "STRIKE Migration",
        amounts: [],
        frozen: [],
        accounts: [],
        close: "",
        follow: "",
        action: "",
        history: [{ title: "STRIKE Migration", body: ref! }],
        evidence: [],
        archived: status === "Archived",
        remarks: "Review contact and product allocations",
        customer: "",
        contact: "",
        email: "",
        phone: "",
        won: "",
      });
    this.db.migrated = true;
    this.changed();
    return "2 Leads Imported";
  }
}
