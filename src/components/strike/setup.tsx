import { ReferenceLink } from "./references";
import { useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { toast } from "sonner";
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  CalendarDays,
  Check,
  Download,
  FileUp,
  FolderSync,
  GitBranch,
  Pencil,
  Plus,
  ShieldCheck,
  Target,
  Users,
} from "lucide-react";
import type { Absence, Customer, FormValues, Person } from "../../domain/model";
import { pages, roles, roleLabel } from "../../domain/model";
import { useStrike } from "./context";
import { CommonFilters } from "./visits";
import { ActionForm, choices } from "./forms";
import {
  Avatar,
  DataTable,
  Field,
  InfoGrid,
  Modal,
  Notice,
  SearchField,
  Segmented,
  StatusTag,
} from "./ui";
import {
  active,
  allowed,
  day,
  fmt,
  isAdmin,
  me,
  operations,
  people,
  person,
  pretty,
  reps,
  targetStart,
  TODAY,
  who,
} from "../../domain/rules";
import { csvText, previewImport, scopedCustomers } from "../../domain/reports";
import { RevenueImport } from "./revenue";
import { saveFile } from "./leads";

export function Attendance() {
  const { db, repo, role } = useStrike(),
    [modal, setModal] = useState<ReactNode>(null),
    close = () => setModal(null),
    rows = db.absences.filter(
      (a) => allowed(db, role, a.owner) && (isAdmin(role) || a.owner !== me(db, role).id),
    );
  const form = (a?: Absence) => setModal(<AbsenceForm absence={a} onClose={close} />);
  return (
    <>
      <div className="setup-intro lavender-wash">
        <span className="setup-intro-icon">
          <CalendarDays size={26} />
        </span>
        <div>
          <h2>A clear view of who's available.</h2>
          <p>Absences adjust physical visit targets for the covered working days.</p>
        </div>
        <button className="primary" onClick={() => form()}>
          <Plus size={15} />
          Mark absence
        </button>
      </div>
      <section className="card">
        <div className="section-heading">
          <h2>Team attendance</h2>
          <span className="muted">{rows.length} records</span>
        </div>
        <DataTable
          headers={[
            "Team member",
            "From date",
            "Through date",
            "Reason",
            "Remarks",
            "Status",
            "Actions",
          ]}
          rows={rows.map((a) => [
            <div className="person-cell">
              <Avatar name={who(db, a.owner)} />
              <strong>{who(db, a.owner)}</strong>
            </div>,
            pretty(a.from),
            pretty(a.to),
            a.reason,
            a.remarks,
            <StatusTag status={a.cancel ? "Cancelled" : "Active"} />,
            a.cancel ? (
              "—"
            ) : isAdmin(role) || a.to > TODAY ? (
              <div className="actions">
                <button onClick={() => form(a)}>Edit</button>
                <button
                  onClick={() =>
                    setModal(
                      <Modal
                        title="Cancel absence"
                        onClose={close}
                        submit="Confirm cancellation"
                        onSubmit={() => {
                          toast.success(repo.cancelAbsence(role, a.id));
                          close();
                        }}
                      >
                        <div className="wide">
                          <Notice>
                            {who(db, a.owner)} · {pretty(a.from)} — {pretty(a.to)}
                          </Notice>
                        </div>
                      </Modal>,
                    )
                  }
                >
                  Cancel absence
                </button>
              </div>
            ) : (
              "Locked"
            ),
          ])}
        />
        <Notice>
          Today and past days are locked after saving. Only administrators can correct them.
        </Notice>
      </section>
      {modal}
    </>
  );
}
function AbsenceForm({
  absence: a,
  onClose,
}: {
  absence?: Absence | undefined;
  onClose: () => void;
}) {
  const { db, repo, role } = useStrike(),
    split = a && !isAdmin(role) && a.from <= TODAY,
    [from, setFrom] = useState(split ? day(1) : a?.from || TODAY),
    [to, setTo] = useState(a?.to || from),
    available = db.staff.filter(
      (p) =>
        p.active === "Yes" &&
        allowed(db, role, p.id) &&
        (isAdmin(role) || p.id !== me(db, role).id),
    );
  return (
    <Modal
      title={a ? "Edit absence" : "Mark absence"}
      onClose={onClose}
      submit="Save absence"
      onSubmit={(x) => {
        toast.success(repo.saveAbsence(role, x, a?.id));
        onClose();
      }}
    >
      <div className="actions wide">
        <button type="button" onClick={() => setTo(from)}>
          One day
        </button>
        <button type="button" onClick={() => setTo(day(2))}>
          Multiple days
        </button>
      </div>
      <Field
        name="owner"
        label="Team member"
        value={a?.owner || available[0]?.id}
        options={choices(available)}
        disabled={!!split}
      />
      <Field
        name="reason"
        label="Reason"
        value={a?.reason}
        options={["Leave", "Sick leave", "Training", "Other"]}
      />
      <Field
        name="from"
        label="From date"
        value={from}
        type="date"
        required
        onChange={(v) => {
          setFrom(v);
          if (to < v) setTo(v);
        }}
      />
      <Field name="to" label="Through date" value={to} type="date" required onChange={setTo} />
      <Field name="remarks" label="Remarks" value={a?.remarks} type="textarea" wide />
      <div className="wide">
        <Notice>
          Both dates are included. Editing an ongoing absence changes future days only.
        </Notice>
      </div>
    </Modal>
  );
}
export function UserHierarchy() {
  const { db } = useStrike(),
    [modal, setModal] = useState<ReactNode>(null),
    [query, setQuery] = useState(""),
    close = () => setModal(null);
  return (
    <>
      <div className="setup-intro lavender-wash">
        <span className="setup-intro-icon">
          <GitBranch size={26} />
        </span>
        <div>
          <h2>The right people. The right access.</h2>
          <p>Reporting manager codes determine team visibility across Strike.</p>
        </div>
        <button className="primary" onClick={() => setModal(<UserForm onClose={close} />)}>
          <Plus size={15} />
          Add user
        </button>
      </div>
      <section className="card">
        <div className="section-heading">
          <h2>User hierarchy</h2>
          <SearchField value={query} onChange={setQuery} placeholder="Search team members…" />
        </div>
        <DataTable
          headers={[
            "Employee code",
            "Name",
            "Access role",
            "Reporting manager",
            "Branch",
            "Sales channel",
            "Daily physical target",
            "Include in visit targets",
            "Active",
            "Target starts",
            "Action",
          ]}
          rows={db.staff
            .filter((p) =>
              [p.name, p.id, p.branch, roleLabel(p.role)]
                .join(" ")
                .toLowerCase()
                .includes(query.toLowerCase()),
            )
            .map((p) => [
              p.id,
              <div className="person-cell">
                <Avatar name={p.name} />
                <span>
                  <strong>{p.name}</strong>
                  <small>{p.designation}</small>
                </span>
              </div>,
              <StatusTag status={p.role} />,
              p.manager ? who(db, p.manager) : "—",
              p.branch,
              p.channel,
              p.target,
              p.eligible,
              p.active,
              p.eligible === "Yes" ? pretty(targetStart(db, p)) : "—",
              <button onClick={() => setModal(<UserForm user={p} onClose={close} />)}>
                <Pencil size={14} />
                Edit
              </button>,
            ])}
        />
        <p className="table-caption">Targets begin after seven working days from Active date.</p>
      </section>
      {modal}
    </>
  );
}
function UserForm({ user: p, onClose }: { user?: Person; onClose: () => void }) {
  const { db, repo, role } = useStrike();
  return (
    <Modal
      large
      title={p ? "Edit user" : "Add user"}
      onClose={onClose}
      submit="Save user"
      onSubmit={(x) => {
        toast.success(repo.saveUser(role, x, p?.id));
        onClose();
      }}
    >
      <Field name="id" label="Employee code" value={p?.id} readOnly={!!p} />
      <Field name="name" label="Name" value={p?.name} />
      <Field name="email" label="Email" value={p?.email} type="email" required />
      <Field name="designation" label="Designation" value={p?.designation} />
      <Field
        name="role"
        label="Access role"
        value={p?.role || "Salesperson"}
        options={roles.map((r) => [r, roleLabel(r)] as [string, string])}
      />
      <Field
        name="manager"
        label="Reporting manager code"
        value={p?.manager}
        options={[["", "None"], ...choices(db.staff.filter((a) => a !== p))]}
      />
      <Field name="branch" label="Branch" value={p?.branch} />
      <Field name="region" label="Region" value={p?.region} />
      <Field name="area" label="Zone" value={p?.area} />
      <Field
        name="channel"
        label="Sales channel"
        value={p?.channel}
        options={["Field", "Management", "Administration", "Telesales"]}
      />
      <Field
        name="target"
        label="Daily physical target"
        value={p?.target ?? db.cfg.target}
        type="number"
        min={0}
        step={1}
      />
      <Field
        name="eligible"
        label="Include in visit targets"
        value={p?.eligible}
        options={["Yes", "No"]}
      />
      <Field name="active" label="Active" value={p?.active} options={["Yes", "No"]} />
      <Field name="start" label="Active date" value={p?.start} type="date" />
      <Field name="end" label="Inactive date" value={p?.end} type="date" />
      <Field name="aliases" label="STRIKE aliases" value={p?.aliases} type="textarea" wide />
    </Modal>
  );
}
export function Customers({ strike = false }: { strike?: boolean }) {
  const { db, role, filters } = useStrike(),
    [query, setQuery] = useState(""),
    [modal, setModal] = useState<ReactNode>(null),
    close = () => setModal(null),
    rows = scopedCustomers(db, role, filters).filter(
      (c) =>
        (!strike || c.status) &&
        [c.name, c.id, c.account, who(db, c.owner)]
          .join(" ")
          .toLowerCase()
          .includes(query.toLowerCase()),
    );
  return (
    <>
      <CommonFilters />
      <section className="card">
        <div className="section-heading">
          <div>
            <span className="eyebrow">YOUR BUSINESS RELATIONSHIPS</span>
            <h2>
              {strike ? "Strike Leads" : "Customers"}{" "}
              <span className="count-badge">{rows.length}</span>
            </h2>
          </div>
          {strike ? (
            <Link className="button primary" to="/$page" params={{ page: "activities" }}>
              STRIKE Activities
              <ArrowUpRight size={15} />
            </Link>
          ) : (
            <button className="primary" onClick={() => setModal(<CustomerForm onClose={close} />)}>
              <Plus size={15} />
              Add customer / prospect
            </button>
          )}
        </div>
        <SearchField
          value={query}
          onChange={setQuery}
          placeholder="Search customer, account, or owner…"
        />
        <DataTable
          headers={[
            "Customer / ID",
            "Account",
            "Owner",
            "Branch",
            "Category / potential",
            "Potential Revenue / month",
            "Expected Revenue / month",
            "STRIKE status",
            ...(strike ? [] : ["Action"]),
          ]}
          rows={rows.map((c) => [
            <>
              <strong>
                <ReferenceLink id={c.id} />
              </strong>
              <small>{c.id}</small>
            </>,
            <span className="account-code">{c.account || "Prospect"}</span>,
            who(db, c.owner),
            c.branch || person(db, c.owner)?.branch,
            <>
              <StatusTag status={c.type} />
              <small>{c.potential}</small>
            </>,
            fmt(c.total),
            <>
              {fmt(c.expected)}
              {c.expected > c.total && (
                <small className="negative">
                  REVIEW: Expected Revenue exceeds Potential Revenue
                </small>
              )}
            </>,
            <StatusTag status={c.status} />,
            ...(strike
              ? []
              : [
                  <button onClick={() => setModal(<CustomerForm customer={c} onClose={close} />)}>
                    Edit / map
                  </button>,
                ]),
          ])}
        />
      </section>
      {modal}
    </>
  );
}
function CustomerForm({ customer: c, onClose }: { customer?: Customer; onClose: () => void }) {
  const { db, repo, role } = useStrike();
  return (
    <Modal
      title={c ? "Edit / map customer" : "Add customer / prospect"}
      submit="Save customer"
      onClose={onClose}
      onSubmit={(x) => {
        toast.success(repo.saveCustomer(role, x, c?.id));
        onClose();
      }}
    >
      <Field name="name" label="Customer Name" value={c?.name} />
      <Field name="account" label="Account Number" value={c?.account} readOnly={!!c?.master} />
      <Field
        name="owner"
        label="Owner"
        value={c?.owner}
        options={choices(active(db, role))}
        disabled={!!c?.master}
      />
      <Field
        name="branch"
        label="Branch"
        value={c?.branch || person(db, c?.owner || active(db, role)[0]?.id || "")?.branch}
      />
      <Field name="type" label="Customer Type" value={c?.type} options={Object.keys(db.types)} />
      <Field
        name="potential"
        label="Potential"
        value={c?.potential}
        options={["High", "Medium", "Low"]}
      />
      <Field
        name="total"
        label="Potential Revenue / month"
        value={c?.total}
        type="number"
        min={0}
      />
      <Field
        name="expected"
        label="Expected Revenue / month"
        value={c?.expected}
        type="number"
        min={0}
      />
      {c?.master && (
        <div className="wide">
          <Notice>
            Existing-account assignment and account number must be changed using the Existing
            Customers uploader
          </Notice>
        </div>
      )}
    </Modal>
  );
}
export function Activities() {
  const { db, repo, role, filters } = useStrike(),
    [modal, setModal] = useState<ReactNode>(null),
    close = () => setModal(null);
  return (
    <>
      <CommonFilters />
      <section className="card">
        <div className="section-heading">
          <h2>STRIKE Activities</h2>
          <Link className="button" to="/$page" params={{ page: "strike" }}>
            Strike Leads
            <ArrowUpRight size={14} />
          </Link>
        </div>
        <DataTable
          headers={[
            "Activity time",
            "Salesperson",
            "Customer / account",
            "STRIKE type",
            "Contact mode",
            "Mode basis / updated by",
            "Action",
          ]}
          rows={db.strikeLog
            .map((a, index) => ({ a, index }))
            .filter(
              ({ a }) =>
                allowed(db, role, a.owner) &&
                (!filters.person || filters.person === a.owner) &&
                (!filters.area || person(db, a.owner)?.area === filters.area) &&
                (!filters.branch || person(db, a.owner)?.branch === filters.branch) &&
                a.date >= filters.from &&
                a.date <= filters.to,
            )
            .map(({ a, index }) => [
              pretty(a.date) + " 10:00",
              who(db, a.owner),
              <ReferenceLink
                id={
                  db.customers.find((c) => c.name === a.name && c.owner === a.owner)?.id ||
                  db.leads.find((l) => l.name === a.name && l.owner === a.owner)?.id ||
                  a.name
                }
              />,
              a.type,
              <StatusTag status={a.mode} />,
              a.basis,
              operations(role) ? (
                <button
                  onClick={() =>
                    setModal(
                      <Modal
                        title="Classify mode"
                        onClose={close}
                        submit="Save"
                        onSubmit={(x) => {
                          toast.success(repo.classify(role, index, x["mode"]!));
                          close();
                        }}
                      >
                        <Field name="mode" label="Contact Mode" value={a.mode} options={db.modes} />
                      </Modal>,
                    )
                  }
                >
                  Classify mode
                </button>
              ) : (
                "—"
              ),
            ])}
        />
        <Notice>
          From 9 December 2026, owner-reported outcomes supply completion credit. Classification
          records the reported mode.
        </Notice>
      </section>
      {modal}
    </>
  );
}
export function Imports() {
  const { db, repo, role, run } = useStrike(),
    [kind, setKind] = useState("existing"),
    [modal, setModal] = useState<ReactNode>(null),
    close = () => setModal(null);
  return (
    <>
      <div className="setup-intro sky-wash">
        <span className="setup-intro-icon">
          <FolderSync size={26} />
        </span>
        <div>
          <h2>Bring your reports together.</h2>
          <p>Preview a local CSV or simulate a scan of the sample Drive folders.</p>
        </div>
        <button className="primary" onClick={() => run(() => repo.scan(role))}>
          <FolderSync size={15} />
          Scan Drive folders
        </button>
      </div>
      <section className="card import-source">
        <div>
          <h2>Load source reports</h2>
          <p>Import history and issues change in this tab only.</p>
        </div>
        <Field
          name="kind"
          label="Import type"
          value={kind}
          onChange={setKind}
          options={[
            ["existing", "Existing Customers (account master)"],
            "activities",
            "leads",
            "sales",
            "customers",
            ...(isAdmin(role) ? ["users"] : []),
          ]}
        />
        <div className="actions">
          <button
            onClick={() =>
              saveFile(
                new Blob([csvText([db.templates[kind]!])], { type: "text/csv" }),
                "Sample_" + kind + ".csv",
              )
            }
          >
            <Download size={15} />
            Download CSV template
          </button>
          <button
            className="primary"
            onClick={() => setModal(<SourceImport kind={kind} onClose={close} />)}
          >
            <FileUp size={15} />
            Upload CSV / XLSX
          </button>
        </div>
      </section>
      <section className="card">
        <div className="section-heading">
          <h2>Import history</h2>
          <span className="count-badge">{db.logs.length}</span>
        </div>
        <DataTable
          headers={["File", "Kind", "Status", "Accepted", "Duplicates", "Issues", "Message"]}
          rows={db.logs.map((r) =>
            r.map((v, i) => (i === 2 ? <StatusTag status={String(v)} /> : v)),
          )}
        />
      </section>
      <section className="card">
        <div className="section-heading">
          <h2>Issues to review</h2>
          <span className="count-badge">{db.issues.length}</span>
        </div>
        <DataTable headers={["File", "Source row", "Detail"]} rows={db.issues} />
      </section>
      {modal}
    </>
  );
}
function SourceImport({ kind, onClose }: { kind: string; onClose: () => void }) {
  const { db, repo, role } = useStrike(),
    [file, setFile] = useState<File | undefined>(),
    [text, setText] = useState(""),
    [preview, setPreview] = useState<ReturnType<typeof previewImport> | null>(null),
    [source, setSource] = useState(""),
    name = file?.name || "sample-" + kind + ".csv";
  const sample = () => {
    setFile(undefined);
    setText(
      db.templates[kind]!.join(",") +
        "\n" +
        db.templates[kind]!.map(
          (h, i) =>
            ({
              existing: ["AAA-BBB-99", "Sample Customer Z", "Sample Central", "S01"],
              sales: [
                "2026-11-01",
                "2026-11-30",
                "AAA-BBB-01",
                "Sample Central",
                "1000",
                "20",
                "2",
              ],
            })[kind]?.[i] || "Sample " + h,
        ).join(","),
    );
  };
  return (
    <Modal
      large
      title={preview ? "Import preview" : "Upload CSV / XLSX"}
      onClose={onClose}
      submit={preview ? "Confirm Import" : "Preview"}
      onSubmit={async () => {
        if (preview) {
          toast.success(repo.importSource(role, kind, source, name));
          onClose();
        } else {
          const value = file ? await file.text() : text;
          setPreview(previewImport(db, kind, value, name));
          setSource(value);
        }
      }}
    >
      {preview ? (
        <div className="wide stack">
          <Notice>Nothing saved yet. This sample records the preview counts only.</Notice>
          <InfoGrid
            rows={[
              ["Accepted", preview.accepted],
              ["Duplicates", preview.duplicates],
              ["Issues", preview.issues.length],
            ]}
          />
          <DataTable headers={preview.heads} rows={preview.rows.slice(0, 5)} paginate={false} />
        </div>
      ) : (
        <>
          <div className="wide">
            <Notice>
              This offline preview checks CSV columns, row width and repeated rows. XLSX conversion
              requires the connected app. Confirmation updates sample history only.
            </Notice>
          </div>
          <label className="field wide">
            <span>CSV File</span>
            <input type="file" accept=".csv" onChange={(e) => setFile(e.target.files?.[0])} />
          </label>
          <div className="wide">
            <button type="button" onClick={sample}>
              Use sample CSV
            </button>
          </div>
          <Field
            name="text"
            label="Sample CSV"
            type="textarea"
            value={text}
            onChange={setText}
            wide
          />
        </>
      )}
    </Modal>
  );
}
function VisitTargetForm({ onClose }: { onClose: () => void }) {
  const { db, repo, role } = useStrike();
  const [owner, setOwner] = useState("all");
  const [target, setTarget] = useState(String(db.cfg.target));
  const members = db.staff.filter(
    (p) =>
      p.active === "Yes" &&
      p.eligible === "Yes" &&
      !["Administration", "Telesales"].includes(p.channel),
  );
  return (
    <Modal
      title="Set visit targets"
      onClose={onClose}
      submit="Apply visit target"
      onSubmit={() => {
        toast.success(repo.saveVisitTargets(role, { owner, target }));
        onClose();
      }}
    >
      <Field
        name="owner"
        label="Apply to"
        value={owner}
        onChange={(id) => {
          setOwner(id);
          setTarget(String(db.staff.find((p) => p.id === id)?.target ?? db.cfg.target));
        }}
        options={[["all", "All active target-eligible users"], ...choices(members)]}
      />
      <Field
        name="target"
        label="Daily visit target"
        value={target}
        onChange={setTarget}
        type="number"
        min={0}
        max={100}
        step={1}
        required
      />
      <div className="wide">
        <Notice>
          Physical visits per working day. Working days, holidays, absences and target eligibility
          apply automatically.
        </Notice>
      </div>
    </Modal>
  );
}
export function Settings() {
  const { db, repo, role } = useStrike(),
    [modal, setModal] = useState<ReactNode>(null),
    close = () => setModal(null),
    options = { stage: db.stages, product: db.products, source: db.sources, document: db.docs };
  const option = (kind: string, old?: string) =>
    setModal(<ConfigForm kind={kind} old={old} onClose={close} />);
  const migration = () =>
    setModal(
      <Modal
        title="Preview STRIKE Migration"
        onClose={close}
        submit={db.migrated ? undefined : "Confirm Migration"}
        onSubmit={() => {
          toast.success(repo.migrate(role));
          close();
        }}
      >
        <div className="wide stack">
          <Notice>
            Only available source correspondence is imported. Activity from November or December
            2026 through the migration time determines active status. The source records stay in
            place.
          </Notice>
          <InfoGrid
            rows={[
              ["Remaining", db.migrated ? "0" : "2"],
              ["Active", db.migrated ? "0" : "1"],
              ["Archived", db.migrated ? "0" : "1"],
              ["Batch size", "5"],
            ]}
          />
          <DataTable
            headers={["Customer", "Reference", "Treatment"]}
            rows={
              db.migrated
                ? []
                : [
                    ["Sample Legacy A", "SRC-01", "Active"],
                    ["Sample Legacy B", "SRC-02", "Archived"],
                  ]
            }
            empty="No pending sample records."
          />
          <p>
            Confirm to add these sample leads in this tab. Check missing contacts, dates and product
            allocations after migration.
          </p>
        </div>
      </Modal>,
    );
  return (
    <>
      <section className="card">
        <div className="section-heading">
          <div>
            <span className="eyebrow">CONFIGURE YOUR WORKSPACE</span>
            <h2>Sales lead configuration</h2>
          </div>
          <button onClick={migration}>
            Preview STRIKE Migration
            <ArrowUpRight size={14} />
          </button>
        </div>
        <div className="actions config-actions">
          <button onClick={() => option("stage")}>
            <Plus size={14} />
            Add Stage
          </button>
          <button onClick={() => option("product")}>
            <Plus size={14} />
            Add Product
          </button>
          <button onClick={() => option("source")}>
            <Plus size={14} />
            Add Lead Source
          </button>
          <button onClick={() => option("document")}>
            <Plus size={14} />
            Add Document Type
          </button>
          <button className="primary" onClick={() => setModal(<RevenueImport onClose={close} />)}>
            Import Monthly Acquisition Revenue
          </button>
        </div>
        {Object.entries(options).map(([kind, items]) => (
          <details className="settings-detail" key={kind} open={kind === "stage"}>
            <summary>
              {
                {
                  stage: "Stages",
                  product: "Products",
                  source: "Lead Sources",
                  document: "Document Types",
                }[kind]
              }
              <span className="count-badge">{items.length}</span>
            </summary>
            <DataTable
              paginate={false}
              headers={[
                "Type",
                "Label",
                "Short Name / Classification",
                "Active",
                "Order",
                "Actions",
              ]}
              rows={items.map((a, i) => [
                kind,
                a,
                kind === "stage"
                  ? { Won: "Won", Lost: "Lost", "On Hold": "OnHold" }[a] || "Open"
                  : kind === "product"
                    ? db.short[i]
                    : "—",
                db.disabledOptions.includes(kind + "|" + a) ? "No" : "Yes",
                i + 1,
                <button onClick={() => option(kind, a)}>Edit</button>,
              ])}
            />
          </details>
        ))}
      </section>
      <section className="card">
        <div className="section-heading">
          <h2>Operating rules</h2>
          <div className="actions">
            <button
              className="primary"
              onClick={() => setModal(<VisitTargetForm onClose={close} />)}
            >
              <Target size={14} />
              Set visit targets
            </button>
            <button
              onClick={() =>
                setModal(
                  <Modal
                    title="Operating rules"
                    onClose={close}
                    submit="Save rules"
                    onSubmit={(x) => {
                      toast.success(repo.saveRules(role, x));
                      close();
                    }}
                  >
                    <Field
                      name="target"
                      label="Default daily visit target"
                      value={db.cfg.target}
                      type="number"
                      min={0}
                      max={100}
                      step={1}
                      required
                    />
                    <Field
                      name="cutoff"
                      label="Previous-day cutoff (PKT)"
                      value={db.cfg.cutoff}
                      type="time"
                      required
                    />
                    <Field
                      name="workdays"
                      label="Workdays (0 Sunday … 6 Saturday)"
                      value={db.cfg.workdays}
                    />
                    <Field
                      name="holidays"
                      label="Holidays (YYYY-MM-DD, comma separated)"
                      value={db.cfg.holidays}
                    />
                    <Field
                      name="tolerance"
                      label="No-change tolerance (PKR)"
                      value={db.cfg.tolerance}
                      type="number"
                      min={0}
                      required
                    />
                  </Modal>,
                )
              }
            >
              <Pencil size={14} />
              Edit
            </button>
          </div>
        </div>
        <InfoGrid
          rows={[
            ["Default daily visit target", String(db.cfg.target)],
            ["Previous-day cutoff (PKT)", db.cfg.cutoff],
            ["Workdays", db.cfg.workdays],
            ["Holidays", db.cfg.holidays || "None"],
            ["No-change tolerance (PKR)", db.cfg.tolerance],
          ]}
        />
        <p className="muted">
          Use Set visit targets to update existing users. The default is used for new users.
        </p>
      </section>
      <section className="card">
        <h2>Customer Type / Purpose Mapping</h2>
        <DataTable
          paginate={false}
          headers={["Customer Type", "Allowed Purposes", "Actions"]}
          rows={Object.entries(db.types).map(([type, purposes]) => [
            type,
            purposes.join(", "),
            <button
              onClick={() =>
                setModal(
                  <Modal
                    title={"Allowed Purposes - " + type}
                    onClose={close}
                    submit="Save"
                    onSubmit={(x) => {
                      toast.success(
                        repo.mapping(
                          role,
                          type,
                          [
                            "Acquisition",
                            "Regain",
                            "Development",
                            "Retention",
                            "Complaint Resolution",
                          ].filter((_, i) => x["p" + i]),
                        ),
                      );
                      close();
                    }}
                  >
                    {[
                      "Acquisition",
                      "Regain",
                      "Development",
                      "Retention",
                      "Complaint Resolution",
                    ].map((p, i) => (
                      <label className="check-label wide" key={p}>
                        <input
                          type="checkbox"
                          name={"p" + i}
                          defaultChecked={purposes.includes(p)}
                        />
                        {p}
                      </label>
                    ))}
                  </Modal>,
                )
              }
            >
              Edit
            </button>,
          ])}
        />
        <p className="table-caption">
          <b>Visit Statuses</b> · Completed, Could Not Complete
        </p>
        <p className="table-caption">
          <b>Non-Completion Reasons</b> · {db.reasons.join(", ")}
        </p>
      </section>
      {modal}
    </>
  );
}
function ConfigForm({
  kind,
  old,
  onClose,
}: {
  kind: string;
  old?: string | undefined;
  onClose: () => void;
}) {
  const { db, repo, role } = useStrike(),
    items = { stage: db.stages, product: db.products, source: db.sources, document: db.docs }[
      kind
    ]!,
    i = items.indexOf(old || ""),
    classify = { Won: "Won", Lost: "Lost", "On Hold": "OnHold" }[old || ""] || "Open";
  return (
    <Modal
      title={old ? "Edit Lead Configuration" : "Add Lead Configuration"}
      onClose={onClose}
      submit="Save"
      onSubmit={(x) => {
        toast.success(repo.option(role, kind, x, old));
        onClose();
      }}
    >
      <Field name="kind" label="Type" value={kind} readOnly />
      <Field name="label" label="Label" value={old} readOnly={!!old} />
      {kind === "product" && (
        <Field name="short" label="Product Short Name" value={db.short[i]} readOnly={!!old} />
      )}{" "}
      {kind === "stage" && (
        <Field
          name="classification"
          label="Stage Classification"
          value={classify}
          options={["Open", "OnHold", "Won", "Lost"]}
          disabled={!!old}
        />
      )}
      <Field
        name="order"
        label="Order"
        value={old ? i + 1 : items.length + 1}
        type="number"
        readOnly
      />
      <Field
        name="active"
        label="Active"
        value={db.disabledOptions.includes(kind + "|" + old) ? "No" : "Yes"}
        options={["Yes", "No"]}
      />
      <div className="wide">
        <Notice>
          {kind === "stage" && db.leads.some((l) => l.stage === old)
            ? "Used stages cannot change reporting classification. "
            : ""}
          The sample keeps existing names and order fixed. New stages use Open classification.
        </Notice>
      </div>
    </Modal>
  );
}
export function Guide() {
  const { db } = useStrike();
  const entries = [
    [
      "Plan a visit",
      "Choose today to plan and record an on-the-spot visit. For future dates, submit before " +
        db.cfg.cutoff +
        " PKT on the previous day. New uses the internal pipeline. Lost and Existing use the customer list.",
      "planner",
    ],
    [
      "Record an outcome",
      "Choose the check mark on today’s plan. Record Completed or Could Not Complete with one reason. Use Record Unplanned Visit for a separate completed visit.",
      "planner",
    ],
    [
      "Follow a lead",
      "Open Sample Prospect A. Record correspondence and update the follow-up separately. To try Mark Won, add a reason and an unused full account such as AAA-BBB-101.",
      "leads",
    ],
    [
      "Review a win",
      "Select December 2026 and inspect Accounts / Products. The expected amount stays frozen. The actuals depend on monthly imports.",
      "acquisition",
    ],
    [
      "Review the team",
      "Expand the hierarchy or search for one member. A green up arrow means at least 100% of target. A dash means zero target.",
      "daily",
    ],
  ];
  return (
    <>
      <div className="guide-hero">
        <span className="guide-icon">
          <BookOpen size={30} />
        </span>
        <span className="eyebrow">THE STRIKE PLAYBOOK</span>
        <h2>
          Good visits.
          <br />
          Better relationships.
        </h2>
        <p>Your guide to planning, following up, and turning conversations into revenue.</p>
        <span className="guide-meta">Current day · {pretty(TODAY)} PKT</span>
      </div>
      <div className="guide-steps">
        {entries.map(([title, body, page], i) => (
          <section className="card guide-step" key={title}>
            <span className="step-number">0{i + 1}</span>
            <div>
              <h2>{title}</h2>
              <p>{body}</p>
              <Link to="/$page" params={{ page: page! }}>
                {pages[page as keyof typeof pages]}
                <ArrowUpRight size={15} />
              </Link>
            </div>
          </section>
        ))}
      </div>
      <Notice>
        Use the role menu to follow the same sample records across the team. Reload to reset.
      </Notice>
    </>
  );
}
export function Account({ onClose }: { onClose: () => void }) {
  const { db, repo, role } = useStrike(),
    p = me(db, role);
  return (
    <Modal
      title="My account"
      onClose={onClose}
      submit="Save aliases"
      onSubmit={(x) => {
        toast.success(repo.aliases(role, x["aliases"]!));
        onClose();
      }}
    >
      <div className="wide account-profile">
        <Avatar name={p.name} />
        <div>
          <h2>{p.name}</h2>
          <p>{roleLabel(role)}</p>
        </div>
      </div>
      <div className="wide">
        <InfoGrid
          rows={[
            ["Name", p.name],
            ["Employee code", p.id],
            ["Company email", p.email],
            ["Role", role],
          ]}
        />
      </div>
      <Field name="aliases" label="STRIKE aliases" type="textarea" value={p.aliases} wide />
      <div className="wide">
        <Notice>Password changes are unavailable in the offline sample.</Notice>
      </div>
    </Modal>
  );
}
