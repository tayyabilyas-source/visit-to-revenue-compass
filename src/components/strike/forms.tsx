import { LeadProfileFields } from "./lead-profile-fields";
import { ReferenceLink, RelatedLeadLinks } from "./references";
import { weekDateRange } from "../../domain/date-ranges";
import { useState } from "react";
import { Check, ChevronDown, MapPin, AlertCircle } from "lucide-react";
import { toast } from "sonner";
import type { Lead, Visit, ProductAmount, FormValues } from "../../domain/model";
import {
  active,
  reps,
  me,
  person,
  management,
  isAdmin,
  closed,
  TODAY,
  NOW,
  day,
  windowOpen,
  visitCustomers,
  canRead,
  similar,
  amount,
  fmt,
  who,
} from "../../domain/rules";
import { useStrike } from "./context";
import { Field, Modal, Notice, DataTable, InfoGrid } from "./ui";
import { Popover, PopoverContent, PopoverTrigger } from "../ui/popover";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "../ui/command";
export const choices = (a: { id: string; name: string }[]): [string, string][] =>
  a.map((p) => [p.id, p.name + " · " + p.id]);
export function VisitForm({
  visitId,
  outcome = false,
  leadId,
  prefillDate,
  onClose,
}: {
  visitId?: number | undefined;
  outcome?: boolean;
  leadId?: string | undefined;
  prefillDate?: string | undefined;
  onClose: () => void;
}) {
  const { db, repo, role, setFilters, setPlannerFilters } = useStrike(),
    v = db.visits.find((v) => v.id === visitId),
    l = db.leads.find((l) => l.id === leadId),
    linked = l && db.customers.find((c) => c.master && c.id === l.customer);
  const defaultOwner =
    (role === "National" ? me(db, role).id : "") ||
    v?.owner ||
    linked?.owner ||
    l?.owner ||
    (reps(db, role).some((p) => p.id === me(db, role).id)
      ? me(db, role).id
      : reps(db, role)[0]?.id || "");
  const [formClock] = useState(() => ({ today: TODAY, now: NOW }));
  const [owner, setOwner] = useState(defaultOwner),
    [type, setType] = useState(v?.type || (l && !linked ? "New" : "Existing")),
    [mode, setMode] = useState(v?.mode || "Physical"),
    [cid, setCid] = useState(v?.customer || linked?.id || l?.id || ""),
    [status, setStatus] = useState(
      v?.status === "Not Completed" ? "Could Not Complete" : "Completed",
    ),
    [captured, setCaptured] = useState<Visit["location"]>();
  const [capturing, setCapturing] = useState(false);
  const [locationError, setLocationError] = useState("");
  const captureLocation = () => {
    setLocationError("");
    if (!window.isSecureContext) {
      setCaptured({
        latitude: 24.8297,
        longitude: 67.10121,
        accuracy: 0,
        capturedAt: new Date().toISOString(),
        source: "test",
      });
      return;
    }
    if (!navigator.geolocation) {
      setLocationError(
        "This browser does not support location. Use a browser with location enabled.",
      );
      return;
    }
    setCapturing(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setCaptured({
          latitude: coords.latitude,
          longitude: coords.longitude,
          accuracy: coords.accuracy,
          capturedAt: new Date().toISOString(),
        });
        setCapturing(false);
      },
      (error) => {
        setCapturing(false);
        setLocationError(
          error.code === 1
            ? "Location permission denied. Allow location access in your browser and try again."
            : error.code === 3
              ? "Location capture timed out. Enable device location and try again."
              : "Could not get your location. Enable device location and try again.",
        );
      },
      { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 },
    );
  };
  const [customerOpen, setCustomerOpen] = useState(false);
  const fixed = outcome && v,
    unplanned = outcome && (!v || v.unplanned),
    edit = v && v.status !== "Cancelled",
    planDate = v?.date || prefillDate || formClock.today,
    plannedTime =
      v?.time && (planDate !== formClock.today || v.time >= formClock.now)
        ? v.time
        : planDate === formClock.today
          ? formClock.now
          : "09:00",
    title = outcome
      ? unplanned
        ? "Record Unplanned Visit"
        : "Update Visit Status"
      : edit
        ? "Edit Visit Plan"
        : v
          ? "Schedule Cancelled Visit Again"
          : "Add Visit Plan";
  return (
    <Modal
      className={!outcome ? "visit-plan-modal" : ""}
      title={title}
      {...(!outcome ? { description: "Plan a visit and it will appear on your schedule." } : {})}
      onClose={onClose}
      submit={outcome ? "Save Visit Outcome" : edit ? "Save Visit Plan" : "Submit Visit Plan"}
      onSubmit={(x) => {
        if (outcome && !captured)
          throw new Error("Capture your current location before saving the visit outcome.");
        const values: FormValues = { ...x, owner, customer: cid, type };
        if (outcome && captured)
          Object.assign(values, {
            latitude: String(captured.latitude),
            longitude: String(captured.longitude),
            locationAccuracy: String(captured.accuracy),
            locationCapturedAt: captured.capturedAt,
            ...(captured.source === "test" ? { locationSource: "test" } : {}),
          });
        const msg = repo.saveVisit(role, values, visitId, outcome);
        if (!outcome)
          (role === "National" ? setPlannerFilters : setFilters)({
            ...weekDateRange(values["date"]!),
            person: owner,
          });
        toast.success(msg);
        onClose();
      }}
    >
      <Field
        name="owner"
        label="Person"
        value={owner}
        options={choices(
          reps(db, role).filter((p) => role !== "National" || p.id === me(db, role).id),
        )}
        disabled={outcome || !!edit || role === "National"}
        onChange={(s) => {
          setOwner(s);
          setCid("");
        }}
      />
      {fixed ? (
        <div className="wide">
          <Notice>
            {db.customers.find((c) => c.id === cid)?.name || l?.name} · {v.purpose} · {v.mode}
          </Notice>
        </div>
      ) : (
        <>
          <Field name="type" label="Customer Type">
            <input type="hidden" name="type" value={type} />
            <div className="visit-segmented" role="group" aria-label="Customer type">
              {Object.keys(db.types).map((item) => (
                <button
                  type="button"
                  key={item}
                  aria-pressed={type === item}
                  className={type === item ? "active" : ""}
                  onClick={() => {
                    setType(item);
                    setCid("");
                  }}
                >
                  {item}
                </button>
              ))}
            </div>
          </Field>
          <Field name="purpose" label="Purpose" value={v?.purpose} options={db.types[type] || []} />
          <Field name="customer" label="Customer" required>
            <input type="hidden" name="customer" value={cid} />
            <Popover open={customerOpen} onOpenChange={setCustomerOpen}>
              <PopoverTrigger asChild>
                <button
                  type="button"
                  className="visit-customer-trigger"
                  aria-label="Select a customer"
                >
                  <span>
                    {visitCustomers(db, role, owner, type).find((item) => item.id === cid)?.name ||
                      (type === "New" ? "Select from Lead Pipeline" : "Select a customer")}
                  </span>
                  <ChevronDown size={16} />
                </button>
              </PopoverTrigger>
              <PopoverContent className="visit-customer-popover" align="start">
                <Command>
                  <CommandInput placeholder="Search customers..." aria-label="Search customers" />
                  <CommandList>
                    <CommandEmpty>No matching customers.</CommandEmpty>
                    <CommandGroup>
                      {visitCustomers(db, role, owner, type).map((item) => (
                        <CommandItem
                          key={item.id}
                          value={`${item.name} ${"account" in item ? item.account : "Lead"} ${item.id}`}
                          onSelect={() => {
                            setCid(item.id);
                            setCustomerOpen(false);
                          }}
                        >
                          <Check
                            className={
                              cid === item.id
                                ? "visit-customer-check selected"
                                : "visit-customer-check"
                            }
                            size={15}
                          />
                          <span>{item.name}</span>
                          <small>{"account" in item ? item.account : item.id}</small>
                        </CommandItem>
                      ))}
                    </CommandGroup>
                  </CommandList>
                </Command>
              </PopoverContent>
            </Popover>
          </Field>
          <Field name="mode" label="Contact mode">
            <input type="hidden" name="mode" value={mode} />
            <div className="visit-segmented" role="group" aria-label="Contact mode">
              {db.modes.map((item) => (
                <button
                  type="button"
                  key={item}
                  aria-pressed={mode === item}
                  className={mode === item ? "active" : ""}
                  onClick={() => setMode(item)}
                >
                  {item}
                </button>
              ))}
            </div>
          </Field>
        </>
      )}
      <div className={!outcome ? "visit-date-field" : undefined}>
        <Field
          name="date"
          label={outcome ? "Actual Date" : "Visit date"}
          value={planDate}
          type="date"
          readOnly={!!edit || outcome}
          required
          min={outcome ? undefined : TODAY}
        />
        {!outcome && (
          <small className="visit-field-hint">
            You can edit this plan from the planner, subject to the future-plan cutoff.
          </small>
        )}
      </div>
      <Field
        name="time"
        label={outcome ? "Actual Time" : "Planned Time"}
        value={outcome ? v?.actual || formClock.now : plannedTime}
        type="time"
        required
        min={!outcome && planDate === formClock.today ? formClock.now : undefined}
      />
      {outcome && (
        <>
          <Field
            name="status"
            label="Visit Status"
            value={status}
            onChange={setStatus}
            options={unplanned ? ["Completed"] : ["Completed", "Could Not Complete"]}
          />
          {status === "Could Not Complete" && (
            <Field
              name="reason"
              label="Reason"
              value={v?.reason}
              options={[["", "Select one reason"], ...db.reasons]}
            />
          )}
        </>
      )}
      <Field
        name="remarks"
        label="Remarks"
        value={outcome ? v?.outRemarks : v?.remarks || l?.action}
        type="textarea"
        wide
      />
      <div className="wide">
        {outcome ? (
          <>
            <button type="button" disabled={capturing} onClick={captureLocation}>
              <MapPin size={16} />
              {capturing
                ? "Capturing location…"
                : captured
                  ? "Recapture Current Location"
                  : "Capture Current Location (Required)"}
            </button>
            {captured && (
              <p role="status">
                {captured.source === "test" ? "Test location captured: " : "Location captured: "}
                {captured.latitude.toFixed(5)}, {captured.longitude.toFixed(5)}
                {captured.source !== "test" &&
                  " · Accuracy ±" + Math.round(captured.accuracy) + " m"}
              </p>
            )}
            {locationError && <Notice error>{locationError}</Notice>}
            <Notice>
              Current location must be captured before saving. Only the owner can update attendance
              on the visit date before midnight PKT. Admin can correct past dates.
            </Notice>
          </>
        ) : (
          <Notice>
            <strong>Good to know:</strong> Today’s plans can be updated immediately after saving.
            Future plans close at {db.cfg.cutoff} PKT on the previous day. Only the owner can record
            attendance; Admin can correct past dates.
          </Notice>
        )}
      </div>
    </Modal>
  );
}
export function LeadForm({
  leadId,
  mode = "",
  priorId,
  onClose,
  onSaved,
}: {
  leadId?: string | undefined;
  mode?: string;
  priorId?: string | undefined;
  onClose: () => void;
  onSaved?: (id: string) => void;
}) {
  const { db, repo, role } = useStrike(),
    old = db.leads.find((l) => l.id === leadId),
    prior = db.leads.find((l) => l.id === priorId);
  const [stage, setStage] = useState(mode === "won" ? "Won" : old?.stage || "New"),
    [name, setName] = useState(old?.name || prior?.name || ""),
    [owner, setOwner] = useState(
      old
        ? old.owner
        : management(role)
          ? prior?.owner && person(db, prior.owner)?.active === "Yes"
            ? prior.owner
            : ""
          : me(db, role).id,
    );
  const items = db.products.filter(
      (p) =>
        !db.disabledOptions.includes("product|" + p) || old?.amounts.some((a) => a.product === p),
    ),
    [amounts, setAmounts] = useState<ProductAmount[]>(
      items.map(
        (product) =>
          old?.amounts.find((a) => a.product === product) || {
            product,
            total: "",
            expected: "",
            relevant: false,
          },
      ),
    );
  const update = (i: number, key: keyof ProductAmount, value: string | boolean) =>
    setAmounts((a) =>
      a.map((r, j) =>
        i === j
          ? { ...r, [key]: value, ...(key === "relevant" && !value ? { expected: "" } : {}) }
          : r,
      ),
    );
  const matches = db.leads.filter(
    (l) => l !== old && l !== prior && canRead(db, role, l) && name && similar(l.name, name),
  );
  const availableStages =
    old && closed(old) && !management(role)
      ? [old.stage]
      : db.stages.filter(
          (s) =>
            (mode !== "stage" || s !== "Won") &&
            (!db.disabledOptions.includes("stage|" + s) || s === old?.stage),
        );
  if (mode === "stage" && old) {
    return (
      <Modal
        title="Update Lead Stage"
        description={`${old.name} · ${old.id}`}
        onClose={onClose}
        submit="Save Stage"
        onSubmit={(x) => {
          repo.updateLeadStage(role, old.id, stage, x["reason"] || "");
          toast.success("Lead stage updated · " + stage);
          onClose();
        }}
      >
        <Field
          name="stage"
          label="Lead Stage"
          value={stage}
          onChange={setStage}
          options={availableStages.filter((item) => item !== old.stage)}
        />
        <Field name="reason" label="Stage update note (optional)" type="textarea" wide />
      </Modal>
    );
  }
  return (
    <Modal
      large
      fullScreen={!old}
      closeOnly={!old}
      title={
        mode === "won"
          ? "Mark Won"
          : mode === "stage"
            ? "Update Lead Stage"
            : old
              ? "Edit Sales Lead"
              : "Add Sales Lead"
      }
      onClose={onClose}
      submit={mode === "won" ? "Mark Won" : "Save Lead"}
      onSubmit={(x) => {
        const id = repo.saveLead(
          role,
          { ...x, owner, stage, name },
          amounts.filter((a) => a.total !== "" || a.relevant),
          leadId,
          priorId,
        );
        toast.success(old ? "Lead Updated · " + stage : "Lead Created");
        onSaved?.(id);
        onClose();
      }}
    >
      {prior && (
        <div className="wide">
          <Notice>
            New ID Will Be Generated · Previous Lead Reference {prior.id} · Archived Record
            Unchanged
          </Notice>
        </div>
      )}
      <LeadProfileFields
        old={old}
        prior={prior}
        name={name}
        setName={setName}
        owner={owner}
        setOwner={setOwner}
        amounts={amounts}
        setAmounts={setAmounts}
      />
      <Field
        name="source"
        label="Sales Lead Source"
        value={old?.source || "Prospecting"}
        options={db.sources.filter(
          (s) => !db.disabledOptions.includes("source|" + s) || s === old?.source,
        )}
      />
      <Field
        name="stage"
        label={mode === "stage" ? "Stage" : "Lead Status"}
        value={stage}
        onChange={setStage}
        options={availableStages}
      />
      <Field name="close" label="Target Closing Date" type="date" value={old?.close} />
      <Field name="follow" label="Next Follow-Up Date" type="date" value={old?.follow} />
      <Field name="action" label="Next Action" value={old?.action} />
      {stage === "Won" && (
        <>
          <Field
            name="won"
            label="Actual Won Date (Admin May Backdate)"
            value={old?.won || TODAY}
            type="date"
            readOnly={!isAdmin(role) || !!old?.won}
          />
          <Field
            name="numbers"
            label="Account Numbers For Winning (One Per Line)"
            type="textarea"
            wide
          />
          <div className="wide muted">
            Existing linked accounts are retained. Add further accounts here.
          </div>
        </>
      )}
      <Field
        name="reason"
        label="Remarks / Reason For Stage, Date Or Follow-Up Change"
        type="textarea"
      />
      <Field name="duplicate" label="Reason If Creating A Separate Similar Lead" type="textarea" />
      {matches.length > 0 && (
        <div className="wide">
          <Notice>
            <AlertCircle size={16} />
            Similar Leads Found · {matches.map((l) => l.name + " · " + l.id).join(", ")}
          </Notice>
        </div>
      )}
      <div className="wide">
        <h3>Product Potential · Monthly PKR</h3>
        <DataTable
          paginate={false}
          headers={["Product", "Total Potential", "Relevant", "Expected Potential"]}
          rows={amounts.map((a, i) => [
            a.product,
            <input
              aria-label={a.product + " Total Potential"}
              type="number"
              min="0"
              step=".01"
              value={a.total}
              onChange={(e) => update(i, "total", e.target.value)}
            />,
            <input
              aria-label={a.product + " Relevant"}
              type="checkbox"
              checked={a.relevant}
              onChange={(e) => update(i, "relevant", e.target.checked)}
            />,
            <input
              aria-label={a.product + " Expected Potential"}
              type="number"
              min="0"
              step=".01"
              disabled={!a.relevant}
              value={a.expected}
              onChange={(e) => update(i, "expected", e.target.value)}
            />,
          ])}
        />
        <div className="potential-total">
          Expected Revenue <strong>PKR {fmt(amount(amounts))}</strong>
          <span>/ Month</span>
        </div>
      </div>
    </Modal>
  );
}
export function CorrespondenceForm({
  leadId,
  only = false,
  onClose,
}: {
  leadId: string;
  only?: boolean;
  onClose: () => void;
}) {
  const { db, repo, role } = useStrike(),
    l = db.leads.find((l) => l.id === leadId)!;
  const [files, setFiles] = useState<File[]>([]),
    [channel, setChannel] = useState("Call");
  const [formClock] = useState(() => ({ today: TODAY, now: NOW }));
  return (
    <Modal
      large
      title={only ? "Attach Evidence" : "Add Correspondence"}
      onClose={onClose}
      submit={only ? "Attach Evidence" : "Save Correspondence"}
      onSubmit={(x) => {
        repo.correspond(
          role,
          leadId,
          x,
          files.map((file, i) => ({ file, title: x["title" + i] || "", type: x["doc" + i] || "" })),
          only,
        );
        toast.success(only ? "Evidence Uploaded" : "Correspondence Saved");
        onClose();
      }}
    >
      {!only && (
        <>
          <Field
            name="channel"
            label="Channel"
            value={channel}
            onChange={setChannel}
            options={["Call", "Email", "WhatsApp", "Physical Visit"]}
          />
          <Field name="date" label="Date" value={formClock.today} type="date" required />
          <Field name="time" label="Time" value={formClock.now} type="time" required />
          <Field name="contact" label="Contact Person" value={l.contact} />
          <Field name="subject" label="Subject" />
          <Field name="outcome" label="Outcome" value="Discussion Held" />
          <Field name="remarks" label="Correspondence Remarks" type="textarea" wide />
          <Field name="action" label="Next Action" value={l.action} />
          <Field name="follow" label="Next Follow-Up Date" value={l.follow} type="date" />
          <Field name="reason" label="Reason If Rescheduling" type="textarea" wide />
          <label className="check-label wide">
            <input name="complete" type="checkbox" />
            This Correspondence Completes The Current Follow-Up
          </label>
          {channel === "Physical Visit" && (
            <Field
              name="plan"
              label="Link Physical Visit Plan (Optional)"
              options={[
                ["", "No link"],
                ...db.visits
                  .filter(
                    (v) =>
                      (role !== "Salesperson" || v.owner === me(db, role).id) &&
                      !v.unplanned &&
                      v.status !== "Cancelled" &&
                      v.customer === (l.customer || l.id),
                  )
                  .map(
                    (v) =>
                      [String(v.id), v.date + " " + v.time + " · " + who(db, v.owner)] as [
                        string,
                        string,
                      ],
                  ),
              ]}
              wide
            />
          )}
          <div className="wide">
            <Notice>
              Visit status and stage remain unchanged. Use Visit Planner to record attendance.
            </Notice>
          </div>
        </>
      )}
      <label className="field wide">
        <span>Evidence files · 2 MB per file</span>
        <input
          aria-label="Evidence files"
          type="file"
          multiple
          accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.png,.jpg,.jpeg,.txt,.eml,.msg"
          onChange={(e) => setFiles(Array.from(e.target.files || []))}
        />
      </label>
      {files.map((f, i) => (
        <div className="evidence-file wide" key={i}>
          <strong>{f.name}</strong>
          <div className="form-grid">
            <Field name={"title" + i} label="Title" />
            <Field
              name={"doc" + i}
              label="Document Type"
              options={[
                ["", "Select type"],
                ...db.docs.filter((s) => !db.disabledOptions.includes("document|" + s)),
              ]}
            />
          </div>
        </div>
      ))}
      <p className="wide muted">
        PDF, Word, Excel, PowerPoint, PNG, JPEG, TXT, EML or MSG. Files stay in this tab.
      </p>
    </Modal>
  );
}
export function FollowupForm({ leadId, onClose }: { leadId: string; onClose: () => void }) {
  const { db, repo, role } = useStrike(),
    l = db.leads.find((l) => l.id === leadId)!;
  return (
    <Modal
      title={"Update Follow-Up — " + l.name}
      submit="Save"
      onClose={onClose}
      onSubmit={(x) => {
        repo.followup(role, leadId, x);
        toast.success(x["outcome"]);
        onClose();
      }}
    >
      <Field name="original" label="Original Follow-Up" value={l.follow} type="date" readOnly />
      <Field
        name="outcome"
        label="Outcome"
        value="Complete Follow-Up"
        options={["Complete Follow-Up", "Reschedule"]}
      />
      <Field name="date" label="Next Follow-Up Date" type="date" />
      <Field name="action" label="Next Action" value={l.action} />
      <Field name="reason" label="Reason / Outcome Remarks" type="textarea" wide />
    </Modal>
  );
}
export function ActionForm({
  title,
  label = "Reason",
  submit = "Save",
  onClose,
  onSubmit,
  children,
}: {
  title: string;
  label?: string;
  submit?: string;
  onClose: () => void;
  onSubmit: (x: FormValues) => string | void;
  children?: React.ReactNode;
}) {
  return (
    <Modal
      title={title}
      onClose={onClose}
      submit={submit}
      onSubmit={(x) => {
        const msg = onSubmit(x);
        if (msg) toast.success(msg);
        onClose();
      }}
    >
      {children}
      <Field name="reason" label={label} type="textarea" wide />
    </Modal>
  );
}
export function VisitDetails({ visit, onClose }: { visit: Visit; onClose: () => void }) {
  const { db } = useStrike();
  return (
    <Modal title="Visit Details" onClose={onClose}>
      <div className="wide">
        <InfoGrid
          rows={[
            ["Customer", <ReferenceLink id={visit.customer} onNavigate={onClose} />],
            ["Person", who(db, visit.owner)],
            ["Visit Date", visit.date],
            ["Planned Time", visit.unplanned ? "Unplanned" : visit.time],
            ["Contact Mode", visit.mode],
            ["Purpose", visit.purpose],
            ["Visit Status", visit.status],
            ["Actual Time", visit.actual],
            ["Reason", visit.reason || visit.cancel],
            ["Remarks", visit.outRemarks || visit.remarks],
            [
              "Captured Location",
              visit.location
                ? `${visit.location.latitude.toFixed(5)}, ${visit.location.longitude.toFixed(5)} (${visit.location.source === "test" ? "Test location" : `±${Math.round(visit.location.accuracy)} m`})`
                : "Not recorded",
            ],
          ]}
        />
        <RelatedLeadLinks id={visit.customer} onNavigate={onClose} />
      </div>
    </Modal>
  );
}
