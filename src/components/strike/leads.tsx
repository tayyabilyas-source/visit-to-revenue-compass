import { ReferenceLink } from "./references";
import { AdminLeadAnalytics } from "./admin-lead-analytics";
import { useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";
import { toast } from "sonner";
import {
  ArrowUpRight,
  Pencil,
  Archive as ArchiveIcon,
  Building2,
  CalendarDays,
  ChevronRight,
  CircleCheck,
  Clock3,
  Download,
  FileText,
  Mail,
  MoreHorizontal,
  Paperclip,
  Phone,
  Plus,
  Search,
  Target,
  UserRound,
} from "lucide-react";
import { useStrike, defaultLeadFilters } from "./context";
import {
  Achievement,
  Avatar,
  DataTable,
  DetailPanel,
  EmptyState,
  Field,
  FilterBar,
  IconButton,
  InfoGrid,
  Modal,
  Notice,
  SearchField,
  Segmented,
  StatCard,
  StatusTag,
} from "./ui";
import {
  LeadForm,
  CorrespondenceForm,
  FollowupForm,
  ActionForm,
  VisitForm,
  VisitDetails,
  choices,
} from "./forms";
import { OrgFields } from "./visits";
import {
  active,
  amount,
  allowed,
  canRead,
  canWrite,
  canRefer,
  closed,
  filterLeads,
  leadStats,
  leadScope,
  people,
  dueOptions,
  fmt,
  MONTH,
  TODAY,
  day,
  who,
  person,
  priority,
  pretty,
  me,
  management,
  isAdmin,
} from "../../domain/rules";
import type { Lead, LeadFilters } from "../../domain/model";

export function LeadDetail({ leadId, onClose }: { leadId: string; onClose: () => void }) {
  const { db, role, repo } = useStrike(),
    l = db.leads.find((l) => l.id === leadId)!,
    [tab, setTab] = useState("Overview"),
    [modal, setModal] = useState<ReactNode>(null),
    close = () => setModal(null);
  if (!l || !canRead(db, role, l))
    return <Notice error>Lead is outside your permitted records</Notice>;
  const writable = canWrite(db, role, l),
    canAssign = management(role) && (isAdmin(role) || person(db, l.owner)?.active !== "Yes");
  const edit = (mode = "") => setModal(<LeadForm leadId={l.id} mode={mode} onClose={close} />);
  function content() {
    if (tab === "Overview")
      return (
        <>
          <div className="lead-overview-grid">
            <section className="detail-block">
              <div className="section-heading">
                <h3>
                  <UserRound size={17} />
                  Contact details
                </h3>
                <span className="round-glyph">
                  <ArrowUpRight size={16} />
                </span>
              </div>
              <InfoGrid
                rows={[
                  ["Contact person", l.contact],
                  ["Designation", l.designation],
                  ["Phone", l.phone],
                  ["Email", l.email],
                  ["City", l.city],
                  ["Address", l.address],
                ]}
              />
            </section>
            <section className="detail-block">
              <div className="section-heading">
                <h3>
                  <CalendarDays size={17} />
                  Next steps
                </h3>
                <StatusTag status={priority(l)} />
              </div>
              <div className="next-action">
                <span>Next follow-up</span>
                <strong>{l.done ? "Completed" : pretty(l.follow)}</strong>
                <p>{l.action || "No next action recorded"}</p>
                {writable && (
                  <button onClick={() => setModal(<FollowupForm leadId={l.id} onClose={close} />)}>
                    Update Follow-Up
                    <ArrowUpRight size={14} />
                  </button>
                )}
              </div>
              <InfoGrid
                rows={[
                  ["Target closing", pretty(l.close)],
                  ["Actual won date", pretty(l.won)],
                ]}
              />
            </section>
          </div>
          <section className="detail-block">
            <h3>Lead information</h3>
            <InfoGrid
              rows={[
                ["Lead ID", l.id],
                ["Assigned to", who(db, l.owner)],
                ["Branch / Area", l.branch + " / " + (person(db, l.owner)?.area || "Central")],
                ["Lead source", l.source],
                ["Lead Type", l.leadType],
                ["Contact Role", l.contactRole],
                ["Region", l.region],
                ["Zone", l.zone],
                ["Area", l.area],
                ["Referred By", l.referredBy],
                ["Parent Code", l.parentCode],
                ["Account No", l.accountNo || l.accounts.join(", ")],
                ["Linked customer", l.customer ? <ReferenceLink id={l.customer} /> : "—"],
                ["Opportunity Type", l.opportunityType],
                ["Opportunity Timeline", l.opportunityTimeline],
                ["Main Competitor", l.competitor],
                ["Cross Selling", l.crossSelling],
                ["Remarks", l.remarks],
              ]}
            />
          </section>
          {!!l.additionalContacts?.length && (
            <section className="detail-block">
              <h3>Additional contacts</h3>
              <DataTable
                paginate={false}
                headers={["Contact", "Role", "Designation", "Phone", "Email"]}
                rows={l.additionalContacts.map((c) => [
                  c.name,
                  c.role,
                  c.designation,
                  c.phone,
                  c.email,
                ])}
              />
            </section>
          )}
          {l.previous && (
            <Notice>
              Previous Lead Reference · <ReferenceLink id={l.previous}>{l.previous}</ReferenceLink>
              {!canRead(
                db,
                role,
                db.leads.find((a) => a.id === l.previous)!,
              ) && " · Restricted"}
            </Notice>
          )}
        </>
      );
    if (tab === "Products")
      return (
        <DataTable
          headers={["Product", "Total / Month", "Relevant", "Expected / Month"]}
          rows={l.amounts.map((a) => [
            a.product,
            fmt(a.total),
            a.relevant ? "Yes" : "No",
            a.expected === "" ? "—" : fmt(a.expected),
          ])}
        />
      );
    if (tab === "History")
      return (
        <div className="history-list">
          {l.history.map((h, i) => (
            <div key={i}>
              <span className="history-marker">
                <Clock3 size={15} />
              </span>
              <div>
                <strong>{h.title}</strong>
                <time dateTime={h.at || l.createdAt || undefined}>
                  {formatHistoryTime(h.at || l.createdAt)}
                </time>
                <p>{h.body}</p>
              </div>
            </div>
          ))}
        </div>
      );
    if (tab === "Accounts")
      return (
        <>
          <DataTable
            headers={["Account Number", "Action"]}
            empty="No Linked Accounts"
            rows={l.accounts.map((n) => [
              <span className="account-code">
                <ReferenceLink id={db.customers.find((c) => c.account === n)?.id || n}>
                  {n}
                </ReferenceLink>
              </span>,
              writable && isAdmin(role) ? (
                <button
                  onClick={() =>
                    setModal(
                      <ActionForm
                        title="Unlink Account"
                        onClose={close}
                        submit="Unlink"
                        onSubmit={(x) => {
                          repo.unlinkAccount(role, l.id, n, x["reason"]!);
                          return "Account Unlinked · " + n;
                        }}
                      />,
                    )
                  }
                >
                  Unlink
                </button>
              ) : (
                "—"
              ),
            ])}
          />
          {writable && (
            <button
              onClick={() =>
                setModal(
                  <Modal
                    title="Link Accounts"
                    onClose={close}
                    submit="Link Accounts"
                    onSubmit={(x) => {
                      repo.linkAccounts(role, l.id, x["numbers"]!);
                      toast.success("Accounts Linked");
                      close();
                    }}
                  >
                    <Field
                      name="numbers"
                      label="Account Numbers (One Per Line)"
                      type="textarea"
                      wide
                    />
                  </Modal>,
                )
              }
            >
              <Plus size={15} />
              Link Accounts
            </button>
          )}
        </>
      );
    if (tab === "Visits")
      return (
        <DataTable
          headers={["Date", "Person", "Purpose", "Visit Status"]}
          empty="No linked visits"
          rows={db.visits
            .filter(
              (v) =>
                allowed(db, role, v.owner) &&
                (v.customer === (l.customer || l.id) ||
                  l.accounts.includes(
                    db.customers.find((c) => c.id === v.customer)?.account || "",
                  )),
            )
            .map((v) => [
              <button
                className="text-link"
                onClick={() => setModal(<VisitDetails visit={v} onClose={close} />)}
              >
                {pretty(v.date)}
              </button>,
              who(db, v.owner),
              v.purpose,
              <StatusTag status={v.status} />,
            ])}
        />
      );
    return (
      <DataTable
        headers={["Title", "Document Type", "File"]}
        empty="No evidence attached"
        rows={l.evidence.map((e) => [
          e.title,
          e.type,
          <button className="text-link" onClick={() => saveFile(e.file, e.file.name)}>
            <Paperclip size={14} />
            {e.file.name}
          </button>,
        ])}
      />
    );
  }
  return (
    <DetailPanel
      title="Lead details"
      onClose={onClose}
      actions={
        <div className="lead-actions">
          {writable ? (
            <>
              <button
                className="icon-button lead-icon-action"
                aria-label="Edit Lead"
                title="Edit Lead"
                onClick={() => edit()}
              >
                <Pencil size={16} />
              </button>
              {!closed(l) && <button onClick={() => edit("stage")}>Update Stage</button>}
              {!closed(l) && (
                <button className="primary" onClick={() => edit("won")}>
                  <CircleCheck size={14} />
                  Mark as Won
                </button>
              )}
              <button
                onClick={() => setModal(<CorrespondenceForm leadId={l.id} onClose={close} />)}
              >
                + Correspondence
              </button>
              <button onClick={() => setModal(<FollowupForm leadId={l.id} onClose={close} />)}>
                Update Follow-Up
              </button>
              <button
                className="icon-button lead-icon-action"
                aria-label="Attach Evidence"
                title="Attach Evidence"
                onClick={() => setModal(<CorrespondenceForm leadId={l.id} only onClose={close} />)}
              >
                <Paperclip size={14} />
              </button>
              {canAssign && (
                <button
                  onClick={() =>
                    setModal(
                      <ActionForm
                        title="Assign / Reassign Lead"
                        label="Reassignment Reason"
                        submit="Confirm Reassignment"
                        onClose={close}
                        onSubmit={(x) => {
                          repo.assignLead(role, l.id, x["owner"]!, x["reason"]!);
                          return "Lead Reassigned · " + who(db, x["owner"]!);
                        }}
                      >
                        <Field
                          name="owner"
                          label="New Active Owner"
                          options={[
                            ["", "Select owner"],
                            ...choices(active(db, role).filter((p) => p.id !== l.owner)),
                          ]}
                        />
                      </ActionForm>,
                    )
                  }
                >
                  Assign / Reassign
                </button>
              )}
              <button
                className="danger-button icon-button lead-icon-action"
                aria-label="Archive"
                title="Archive"
                onClick={() =>
                  setModal(
                    <ActionForm
                      title="Archive Lead"
                      label="Archive Reason"
                      submit="Archive"
                      onClose={close}
                      onSubmit={(x) => {
                        repo.archiveLead(role, l.id, x["reason"]!);
                        return "Lead Archived";
                      }}
                    >
                      <div className="wide">
                        <Notice>Its ID and history will be retained.</Notice>
                      </div>
                    </ActionForm>,
                  )
                }
              >
                <ArchiveIcon size={16} />
              </button>
            </>
          ) : canRefer(db, role, l) ? (
            <button
              className="primary"
              onClick={() => setModal(<LeadForm priorId={l.id} onClose={close} />)}
            >
              Create New Lead With Reference
            </button>
          ) : null}
          {!l.archived && l.owner && person(db, l.owner)?.active === "Yes" && (
            <button onClick={() => setModal(<VisitForm leadId={l.id} onClose={close} />)}>
              <CalendarDays size={14} />
              Plan Visit
            </button>
          )}
        </div>
      }
    >
      <div className="lead-detail-heading">
        <span className="company-icon">
          <Building2 size={25} />
        </span>
        <div>
          <div className="eyebrow">{l.id}</div>
          <h2>{l.name}</h2>
          <p>
            {l.branch} · {who(db, l.owner)}
          </p>
        </div>
        <StatusTag status={l.archived ? "Archived" : l.stage} />
      </div>
      <div className="lead-summary">
        <div>
          <span>Expected / month</span>
          <strong>
            <small>PKR</small> {fmt(amount(l.amounts))}
          </strong>
        </div>
        <div>
          <span>Total potential</span>
          <strong>
            <small>PKR</small> {fmt(l.amounts.reduce((s, a) => s + Number(a.total), 0))}
          </strong>
        </div>
        <div>
          <span>Target closing</span>
          <strong>{pretty(l.close)}</strong>
        </div>
      </div>
      <div className="stage-stepper" aria-label="Lead stages">
        {db.stages.map((s, i) => (
          <span
            className={
              (l.stage === s ? "current " : "") + (i < db.stages.indexOf(l.stage) ? "passed" : "")
            }
            key={s}
          >
            <i>{i < db.stages.indexOf(l.stage) ? <CircleCheck size={12} /> : i + 1}</i>
            {s}
          </span>
        ))}
      </div>
      {l.archived && (
        <Notice>Archived leads are read-only. Create a new lead with reference</Notice>
      )}
      {!l.archived && !writable && <Notice>You cannot update this lead</Notice>}
      <div className="detail-tabs" role="tablist" aria-label="Lead detail">
        {["Overview", "Products", "History", "Accounts", "Visits", "Evidence"].map((t) => (
          <button role="tab" aria-selected={tab === t} key={t} onClick={() => setTab(t)}>
            {t}
            {t === "History" && <span>{l.history.length}</span>}
          </button>
        ))}
      </div>
      <div className="detail-content" role="tabpanel">
        {content()}
      </div>
      {modal}
    </DetailPanel>
  );
}

function formatHistoryTime(value?: string) {
  if (!value) return "Date not recorded";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date not recorded";
  return `${new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Karachi",
  }).format(date)} · ${new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "Asia/Karachi",
  }).format(date)} PKT`;
}

function LeadUpdatePopup({ leadId, onClose }: { leadId: string; onClose: () => void }) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !document.querySelector("[data-radix-dialog-content]"))
        onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  return (
    <div
      className="lead-update-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="lead-update-dialog" role="dialog" aria-modal="true" aria-label="Lead update">
        <LeadDetail leadId={leadId} onClose={onClose} />
      </div>
    </div>
  );
}
export function SalesLeads({
  embedded = false,
  dashboard = false,
  leadIds,
}: {
  embedded?: boolean;
  dashboard?: boolean;
  leadIds?: string[];
}) {
  const navigate = useNavigate();
  const openLead = (id: string) => void navigate({ to: "/lead/$leadId", params: { leadId: id } });
  const [modal, setModal] = useState<ReactNode>(null);
  const { db, role, leadFilters: f, setLeadFilters, leadPageView } = useStrike(),
    [page, setPage] = useState(1),
    [size, setSize] = useState(10);
  const showDashboard = !embedded && (dashboard || leadPageView === "Dashboard");
  const stats = leadStats(db, role, f),
    rows = filterLeads(db, role, f).filter((l) => !leadIds || leadIds.includes(l.id)),
    shown = rows.slice(
      (Math.min(page, Math.max(1, Math.ceil(rows.length / size))) - 1) * size,
      Math.min(page, Math.max(1, Math.ceil(rows.length / size))) * size,
    );
  const update = (x: Partial<LeadFilters>) => {
    setLeadFilters({ ...f, ...x });
    setPage(1);
  };
  const nextVisit = (l: Lead) =>
    db.visits
      .filter(
        (v) =>
          v.customer === (l.customer || l.id) &&
          v.status !== "Cancelled" &&
          v.date >= TODAY &&
          v.owner === l.owner,
      )
      .sort((a, b) => a.date.localeCompare(b.date))[0];
  return (
    <>
      {!embedded && (
        <>
          {showDashboard && (
            <div className="section-heading">
              <div className="pipeline-title">
                <h2>Your pipeline, in focus.</h2>
              </div>
              <Segmented
                options={["Table", "Board"]}
                value={f.layout}
                onChange={(layout) => update({ layout })}
              />
            </div>
          )}
          <FilterBar
            range={f}
            onQuickRange={(from, to) =>
              update({ from, to, month: from.slice(0, 7), year: from.slice(0, 4) })
            }
            onApply={(x) =>
              update(
                role !== "Coordinator" && x["year"] && x["month"]
                  ? { ...x, month: x["year"] + "-" + x["month"].slice(-2) }
                  : x,
              )
            }
            onReset={() => {
              setLeadFilters(defaultLeadFilters());
              setPage(1);
            }}
          >
            <OrgFields
              values={f}
              areaLabel={role !== "Coordinator" ? "Zone" : "Area"}
              personLabel={role !== "Coordinator" ? "Sales Person" : "Person"}
            />
            {role !== "Coordinator" && (
              <>
                <Field
                  name="year"
                  label="Year"
                  value={f.year || f.month.slice(0, 4)}
                  type="number"
                  min={1900}
                  max={2100}
                />
                <Field
                  name="region"
                  label="Region"
                  value={f.region}
                  options={[
                    ["", "All regions"],
                    ...Array.from(
                      new Set(
                        leadScope(db, role, {})
                          .map((l) => l.region)
                          .filter((r): r is string => !!r),
                      ),
                    ),
                  ]}
                />
                <Field
                  name="regionalManager"
                  label="Regional Sales Manager"
                  value={f.regionalManager}
                  options={[
                    ["", "All regional managers"],
                    ...choices(people(db, role).filter((p) => p.role === "National")),
                  ]}
                />
                <Field
                  name="salesManager"
                  label="Sales Manager"
                  value={f.salesManager}
                  options={[
                    ["", "All sales managers"],
                    ...choices(people(db, role).filter((p) => p.role === "Manager")),
                  ]}
                />
                <Field
                  name="branchManager"
                  label="Branch Manager"
                  value={f.branchManager}
                  options={[
                    ["", "All branch managers"],
                    ...choices(
                      people(db, role).filter((p) => /branch manager/i.test(p.designation)),
                    ),
                  ]}
                />
              </>
            )}
            <Field
              name="product"
              label="Product"
              value={f.product}
              options={[["", "All products"], ...db.products]}
            />
            <Field
              name="stage"
              label="Stage"
              value={f.stage}
              options={[["", "All stages"], ...db.stages]}
            />
            <Field name="month" label="Winning / Closing Month" value={f.month} type="month" />
            <Field name="from" label="Follow-Up From" value={f.from} type="date" />
            <Field name="to" label="Through" value={f.to} type="date" />
          </FilterBar>
          {showDashboard && (
            <div className="stats-grid lead-stats">
              {[
                "Total Leads",
                f.from || f.to ? "Closing In Range" : "Closing This Month",
                "Overdue Follow-Ups",
                "Due Today",
                "Due Tomorrow",
                "Due This Week",
              ].map((label, i) => (
                <StatCard
                  key={label}
                  label={label}
                  value={stats[i]!.length}
                  color={["lavender", "mint", "amber", "sky", "lavender", "sky"][i]}
                  subtitle={
                    i < 2 ? (
                      <>
                        Expected PKR{" "}
                        <strong>{fmt(stats[i]!.reduce((s, l) => s + amount(l.amounts), 0))}</strong>{" "}
                        / month
                      </>
                    ) : i === 5 ? (
                      "Mon – Sun"
                    ) : i === 2 ? (
                      "Needs attention"
                    ) : (
                      "Follow-Up Agenda"
                    )
                  }
                  onClick={() =>
                    update({
                      tab: "Active",
                      view:
                        i === 0
                          ? "All Leads"
                          : i === 1
                            ? "Monthly Closing Targets"
                            : "Follow-Up Agenda",
                      due: i < 2 ? "All Due" : dueOptions[i - 1]!,
                      month: MONTH,
                      query: "",
                      from: "",
                      to: "",
                    })
                  }
                />
              ))}
            </div>
          )}
        </>
      )}
      {showDashboard && role !== "Coordinator" && (
        <AdminLeadAnalytics
          scope={f}
          leads={leadScope(db, role, f).filter((l) => {
            if (l.archived) return false;
            if (!f.from && !f.to) return !l.createdAt || l.createdAt.startsWith(f.month || "");
            const date = l.createdAt?.slice(0, 10) || l.follow || l.won || l.close;
            return !date || ((!f.from || date >= f.from) && (!f.to || date <= f.to));
          })}
        />
      )}
      <div className="lead-workspace">
        <section className="card lead-list">
          {embedded && (
            <Segmented
              options={["Table", "Board"]}
              value={f.layout}
              onChange={(layout) => update({ layout })}
              label="Lead layout"
            />
          )}
          <div className="lead-list-controls">
            <Segmented
              options={["Active", "Unassigned", "Archived"]}
              value={f.tab}
              onChange={(tab) => update({ tab })}
            />
            <Field
              name="lead-view"
              label="View"
              value={f.view}
              onChange={(view) => update({ view, due: "All Due" })}
              options={["Follow-Up Agenda", "Monthly Closing Targets", "All Leads"]}
            />
          </div>
          <SearchField
            value={f.query || ""}
            onChange={(query) => update({ query })}
            placeholder="Search lead, ID, or contact…"
            label="Search leads"
          />
          <div className="due-chips" role="group" aria-label="Follow-up due filter">
            {dueOptions.map((d) => (
              <button
                key={d}
                aria-pressed={f.due === d}
                className={f.due === d ? "active" : ""}
                onClick={() => update({ due: d })}
              >
                {d}
              </button>
            ))}
          </div>
          {f.layout === "Board" ? (
            <div className="lead-board" tabIndex={0} role="region" aria-label="Lead board">
              {db.stages.map((stage) => (
                <div className="board-column" key={stage}>
                  <h3>
                    <i />
                    {stage}
                    <span>{shown.filter((l) => l.stage === stage).length}</span>
                  </h3>
                  {shown
                    .filter((l) => l.stage === stage)
                    .map((l) => (
                      <button key={l.id} className="board-lead" onClick={() => openLead(l.id)}>
                        <span className="eyebrow">{l.id}</span>
                        <strong>{l.name}</strong>
                        <span>PKR {fmt(amount(l.amounts))} / month</span>
                        <small>{who(db, l.owner)}</small>
                        <StatusTag status={priority(l)} />
                      </button>
                    ))}
                </div>
              ))}
            </div>
          ) : embedded ? (
            <div className="lead-preview-list">
              {shown.map((l) => (
                <div className="compact-lead" key={l.id}>
                  <button className="lead-preview" onClick={() => openLead(l.id)}>
                    <Avatar name={l.name.replace("Sample ", "")} image={false} />
                    <span>
                      <strong>{l.name}</strong>
                      <small>
                        {l.id} · {who(db, l.owner)}
                      </small>
                      <span className="preview-meta">
                        <StatusTag status={l.stage} />
                        <b>PKR {fmt(amount(l.amounts))}</b>
                      </span>
                      <span className="preview-follow">
                        <Clock3 size={12} />
                        {priority(l)}
                      </span>
                    </span>
                    <ChevronRight size={15} />
                  </button>
                </div>
              ))}
              {!shown.length && <EmptyState title="No matching leads" />}
            </div>
          ) : (
            <>
              <div className="sales-lead-mobile-cards" aria-label="Sales leads">
                {shown.map((l) => (
                  <article className="sales-lead-mobile-card" key={l.id}>
                    <div className="sales-lead-mobile-card-head">
                      <Avatar name={l.name.replace("Sample ", "")} image={false} />
                      <span className="sales-lead-mobile-identity">
                        <strong>{l.name}</strong>
                        <small>
                          {l.id} · {l.contact}
                        </small>
                      </span>
                      <StatusTag status={l.stage} />
                    </div>
                    <div className="sales-lead-mobile-meta">
                      <div>
                        <span>Follow-up</span>
                        <StatusTag status={priority(l)} />
                        <small>{l.action || "No next action"}</small>
                      </div>
                      <div>
                        <span>Assigned to</span>
                        <strong>{who(db, l.owner)}</strong>
                        <small>{l.branch}</small>
                      </div>
                      <div>
                        <span>Expected · Close</span>
                        <strong>PKR {fmt(amount(l.amounts))}</strong>
                        <small>{pretty(l.close)}</small>
                      </div>
                    </div>
                    <div className="lead-row-actions sales-lead-mobile-actions">
                      <button onClick={() => openLead(l.id)} aria-label={"View " + l.name}>
                        View
                      </button>
                      <button
                        disabled={!canWrite(db, role, l)}
                        onClick={() =>
                          setModal(<LeadForm leadId={l.id} onClose={() => setModal(null)} />)
                        }
                        aria-label={"Edit " + l.name}
                      >
                        Edit
                      </button>
                      <button
                        className="lead-row-update-action"
                        disabled={!canWrite(db, role, l)}
                        onClick={() =>
                          setModal(<LeadUpdatePopup leadId={l.id} onClose={() => setModal(null)} />)
                        }
                        aria-label={"Update stage " + l.name}
                      >
                        Update
                      </button>
                      <button
                        className="icon-button lead-plan-visit-action"
                        disabled={!canWrite(db, role, l)}
                        onClick={() =>
                          setModal(<VisitForm leadId={l.id} onClose={() => setModal(null)} />)
                        }
                        aria-label={"Plan visit for " + l.name}
                        title="Plan Visit"
                      >
                        <CalendarDays size={15} />
                      </button>
                    </div>
                  </article>
                ))}
                {!shown.length && <EmptyState title="No matching leads" />}
              </div>
              <DataTable
                className="sales-lead-table"
                headers={[
                  "Lead Name / ID",
                  "Stage",
                  "Assigned To",
                  "Expected / Month",
                  "Target Close",
                  "Next Follow-Up",
                  "Next Visit",
                  "Actions",
                ]}
                rows={shown.map((l) => [
                  <button className="lead-name-button" onClick={() => openLead(l.id)}>
                    <Avatar name={l.name.replace("Sample ", "")} image={false} />
                    <span>
                      <strong>{l.name}</strong>
                      <small>
                        {l.id} · {l.contact}
                      </small>
                    </span>
                  </button>,
                  <StatusTag status={l.stage} />,
                  <>
                    {who(db, l.owner)}
                    <small>
                      {l.branch}
                      {person(db, l.owner)?.active === "No" ? " · Owner Inactive" : ""}
                    </small>
                  </>,
                  <strong>PKR {fmt(amount(l.amounts))}</strong>,
                  pretty(l.close),
                  <>
                    <StatusTag status={priority(l)} />
                    <small>{l.action}</small>
                  </>,
                  pretty(nextVisit(l)?.date),
                  <div className="lead-row-actions">
                    <button onClick={() => openLead(l.id)} aria-label={"View " + l.name}>
                      View
                    </button>
                    <button
                      disabled={!canWrite(db, role, l)}
                      onClick={() =>
                        setModal(<LeadForm leadId={l.id} onClose={() => setModal(null)} />)
                      }
                      aria-label={"Edit " + l.name}
                    >
                      Edit
                    </button>
                    <button
                      className="lead-row-update-action"
                      disabled={!canWrite(db, role, l)}
                      onClick={() =>
                        setModal(<LeadUpdatePopup leadId={l.id} onClose={() => setModal(null)} />)
                      }
                      aria-label={"Update stage " + l.name}
                    >
                      Update
                    </button>
                    <button
                      className="icon-button lead-plan-visit-action"
                      disabled={!canWrite(db, role, l)}
                      onClick={() =>
                        setModal(<VisitForm leadId={l.id} onClose={() => setModal(null)} />)
                      }
                      aria-label={"Plan visit for " + l.name}
                      title="Plan Visit"
                    >
                      <CalendarDays size={15} />
                    </button>
                  </div>,
                ])}
                total={rows.length}
                page={page}
                onPage={setPage}
                pageSize={size}
                onSize={setSize}
              />
            </>
          )}
          {(embedded || f.layout === "Board") && (
            <DataTable
              headers={[]}
              rows={[]}
              total={rows.length}
              page={page}
              onPage={setPage}
              pageSize={size}
              onSize={setSize}
              className="pagination-only"
            />
          )}
          {f.layout === "Board" && (
            <small className="muted">Board shows the current filtered page.</small>
          )}
        </section>
        {modal}
      </div>
    </>
  );
}
export function saveFile(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob),
    a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
