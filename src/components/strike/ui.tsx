import { useEffect, useId, useState, type ReactNode } from "react";
import {
  ArrowDownRight,
  ArrowUpRight,
  ArrowUp,
  ArrowDown,
  ChevronLeft,
  ChevronRight,
  Search,
  X,
  SlidersHorizontal,
  Inbox,
  CalendarDays,
} from "lucide-react";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "../ui/dialog";
import type { FormValues } from "../../domain/model";
import { roleLabel } from "../../domain/model";
import { quickDateRanges } from "../../domain/date-ranges";
import { achievement, fmt, TODAY, MONTH, day, add, date, pretty } from "../../domain/rules";

export function IconButton({
  label,
  children,
  onClick,
  disabled = false,
}: {
  label: string;
  children: ReactNode;
  onClick?: (() => void) | undefined;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      className="icon-button"
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
    >
      {children}
    </button>
  );
}
export function PageHeader({
  title,
  description,
  descriptionClassName,
  eyebrow = "M&P · CORPORATE BUSINESS",
  titleAddon,
  children,
}: {
  title: string;
  description: string;
  descriptionClassName?: string | undefined;
  eyebrow?: string | null | undefined;
  titleAddon?: ReactNode | undefined;
  children?: ReactNode;
}) {
  return (
    <div className="page-header">
      <div>
        {eyebrow && <div className="eyebrow">{eyebrow}</div>}
        <div className="page-title-line">
          <h1>{title}</h1>
          {titleAddon}
        </div>
        {description && <p className={descriptionClassName}>{description}</p>}
      </div>
      <div className="actions">{children}</div>
    </div>
  );
}
export function TickBar({
  value,
  max = 100,
  color = "lavender",
}: {
  value: number;
  max?: number;
  color?: string;
}) {
  return (
    <div
      className={"tick-bar " + color}
      role="meter"
      aria-label="Progress"
      aria-valuenow={value}
      aria-valuemin={0}
      aria-valuemax={Math.max(value, max)}
    >
      {Array.from({ length: 42 }, (_, i) => (
        <i key={i} className={i < (value / (max || 1)) * 42 ? "filled" : ""} />
      ))}
    </div>
  );
}
export function StatCard({
  label,
  value,
  subtitle,
  color = "lavender",
  onClick,
  icon,
  spark,
}: {
  label: string;
  value: number | string;
  subtitle: ReactNode;
  color?: string | undefined;
  onClick?: (() => void) | undefined;
  icon?: ReactNode;
  spark?: number[];
}) {
  const body = (
    <>
      <div className="stat-label">
        {label}
        <span>{icon || <ArrowUpRight size={16} />}</span>
      </div>
      <div className="stat-value">{typeof value === "number" ? fmt(value) : value}</div>
      <div className="stat-sub">{subtitle}</div>
      <TickBar
        value={typeof value === "number" ? value : 0}
        max={Math.max(typeof value === "number" ? value : 1, 30)}
        color={color}
      />
      {spark && (
        <svg className="sparkline" viewBox="0 0 100 26" aria-hidden="true">
          <polyline
            points={spark
              .map(
                (n, i) =>
                  `${(i * 100) / Math.max(spark.length - 1, 1)},${24 - (21 * n) / Math.max(1, ...spark)}`,
              )
              .join(" ")}
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
          />
        </svg>
      )}
    </>
  );
  return onClick ? (
    <button className={"card stat-card " + color} onClick={onClick}>
      {body}
    </button>
  ) : (
    <div className={"card stat-card " + color}>{body}</div>
  );
}
export function Achievement({ actual, base }: { actual: number; base: number }) {
  const a = achievement(actual, base);
  return a ? (
    <span className={a.up ? "positive change" : "negative change"}>
      {a.up ? <ArrowUp size={12} /> : <ArrowDown size={12} />} {a.value}%
    </span>
  ) : (
    <span className="muted">—</span>
  );
}
export function StatusTag({ status }: { status: string }) {
  const type = [
    "Completed",
    "Won",
    "Active",
    "Growth",
    "DONE",
    "Activated / resumed business",
  ].includes(status)
    ? "success"
    : ["Lost", "Missed", "Not Completed", "Overdue", "Decline", "FAILED"].includes(status)
      ? "danger"
      : ["Planned", "Qualified", "Negotiation", "Contacted", "Proposal Submitted"].includes(status)
        ? "purple"
        : status === "Cancelled"
          ? "neutral"
          : "warning";
  return (
    <span className={"status-tag " + type}>
      <i />
      {roleLabel(status)}
    </span>
  );
}
export function Avatar({
  name,
  size = "",
  image = true,
}: {
  name: string;
  size?: string;
  image?: boolean;
}) {
  const hash = Array.from(name.trim().toLowerCase()).reduce(
    (value, character) => (Math.imul(value, 31) + character.charCodeAt(0)) >>> 0,
    0,
  );
  const src = `/avatars/${2 + (hash % 16)}.png`;
  return (
    <span className={"avatar " + size} aria-hidden="true">
      {name
        .replace("Sample ", "")
        .split(" ")
        .map((v) => v[0])
        .slice(0, 2)
        .join("")}
      {image && (
        <img
          key={src}
          src={src}
          alt=""
          loading="lazy"
          decoding="async"
          onError={(event) => {
            event.currentTarget.style.display = "none";
          }}
        />
      )}
    </span>
  );
}
export function EmptyState({
  title = "No matching records",
  description = "Try adjusting your filters to see more results.",
  action,
}: {
  title?: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="empty-state">
      <span className="empty-icon">
        <Inbox size={28} />
      </span>
      <h3>{title}</h3>
      <p>{description}</p>
      {action}
    </div>
  );
}
export function Notice({ children, error = false }: { children: ReactNode; error?: boolean }) {
  return (
    <div className={"notice " + (error ? "error" : "")} role={error ? "alert" : undefined}>
      {children}
    </div>
  );
}
export function Segmented({
  options,
  value,
  onChange,
  label = "View",
}: {
  options: string[];
  value: string;
  onChange: (v: string) => void;
  label?: string;
}) {
  return (
    <div className="segmented" role="group" aria-label={label}>
      {options.map((o) => (
        <button
          type="button"
          key={o}
          aria-pressed={value === o}
          className={value === o ? "selected" : ""}
          onClick={() => onChange(o)}
        >
          {o}
        </button>
      ))}
    </div>
  );
}
export function SearchField({
  value,
  onChange,
  placeholder = "Search records…",
  label = "Search",
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  label?: string;
}) {
  return (
    <label className="search-field">
      <Search size={16} />
      <input
        type="search"
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
      />
    </label>
  );
}
export function Field({
  name,
  label,
  value,
  type = "text",
  options,
  required = false,
  disabled = false,
  readOnly = false,
  min,
  max,
  step,
  onChange,
  children,
  wide = false,
}: {
  name: string;
  label: string;
  value?: string | number | undefined;
  type?: string;
  options?: (string | [string, string])[] | undefined;
  required?: boolean;
  disabled?: boolean;
  readOnly?: boolean;
  min?: string | number | undefined;
  max?: string | number | undefined;
  step?: string | number | undefined;
  onChange?: ((v: string) => void) | undefined;
  children?: ReactNode;
  wide?: boolean;
}) {
  const id = useId();
  const props = {
    id,
    name,
    "aria-label": label,
    required,
    disabled,
    readOnly,
    ...(onChange
      ? {
          value: value ?? "",
          onChange: (
            e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>,
          ) => onChange(e.target.value),
        }
      : { defaultValue: value ?? "" }),
  };
  return (
    <label className={wide ? "field wide" : "field"} htmlFor={id}>
      <span>
        {label}
        {required && <b className="required"> *</b>}
      </span>
      {children ||
        (options ? (
          <select key={onChange ? undefined : String(value ?? "")} {...props}>
            {options.map((o) => (
              <option key={Array.isArray(o) ? o[0] : o} value={Array.isArray(o) ? o[0] : o}>
                {Array.isArray(o) ? o[1] : o}
              </option>
            ))}
          </select>
        ) : type === "textarea" ? (
          <textarea key={onChange ? undefined : String(value ?? "")} {...props} rows={3} />
        ) : (
          <input
            key={onChange ? undefined : String(value ?? "")}
            {...props}
            type={type}
            min={min}
            max={max}
            step={step ?? (type === "number" ? ".01" : undefined)}
          />
        ))}
    </label>
  );
}
export function InfoGrid({ rows }: { rows: [string, ReactNode][] }) {
  return (
    <dl className="info-grid">
      {rows.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value || "—"}</dd>
        </div>
      ))}
    </dl>
  );
}
export function DataTable({
  headers,
  rows,
  empty,
  page: externalPage,
  onPage,
  pageSize: externalSize,
  onSize,
  total,
  paginate = true,
  className = "",
}: {
  headers: ReactNode[];
  rows: ReactNode[][];
  empty?: string;
  page?: number;
  onPage?: (v: number) => void;
  pageSize?: number;
  onSize?: (v: number) => void;
  total?: number;
  paginate?: boolean;
  className?: string;
}) {
  const [ownPage, setPage] = useState(1),
    [ownSize, setSize] = useState(10),
    size = externalSize ?? ownSize,
    count = total ?? rows.length,
    pageCount = Math.max(1, Math.ceil(count / size)),
    page = Math.min(externalPage ?? ownPage, pageCount);
  const updatePage = onPage || setPage,
    updateSize = (n: number) => {
      (onSize || setSize)(n);
      updatePage(1);
    };
  const shown = paginate && total === undefined ? rows.slice((page - 1) * size, page * size) : rows;
  return (
    <div className={"data-table " + className}>
      {rows.length ? (
        <div className="table-scroll" role="region" aria-label="Records table" tabIndex={0}>
          <table>
            <thead>
              <tr>
                {headers.map((h, i) => (
                  <th key={i} scope="col">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {shown.map((r, i) => (
                <tr key={i}>
                  {r.map((v, j) => (
                    <td key={j}>{v ?? "—"}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <EmptyState title={empty || "No matching records"} />
      )}{" "}
      {paginate && (
        <div className="table-footer">
          <label>
            Rows per page{" "}
            <select
              aria-label="Rows per page"
              value={size}
              onChange={(e) => updateSize(+e.target.value)}
            >
              {[10, 25, 50, 100, 200].map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>
          <span>
            {fmt(count)} records · Page {page} of {pageCount}
          </span>
          <div className="actions">
            <IconButton
              label="Previous page"
              disabled={page <= 1}
              onClick={() => updatePage(page - 1)}
            >
              <ChevronLeft size={16} />
            </IconButton>
            <IconButton
              label="Next page"
              disabled={page >= pageCount}
              onClick={() => updatePage(page + 1)}
            >
              <ChevronRight size={16} />
            </IconButton>
          </div>
        </div>
      )}
    </div>
  );
}
export function Modal({
  title,
  children,
  onClose,
  submit,
  onSubmit,
  large = false,
  description,
  fullScreen = false,
  closeOnly = false,
  className = "",
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
  submit?: string | undefined;
  onSubmit?: ((x: FormValues, form: HTMLFormElement) => void | Promise<void>) | undefined;
  large?: boolean;
  description?: string;
  fullScreen?: boolean;
  closeOnly?: boolean;
  className?: string;
}) {
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !closeOnly) onClose();
      }}
    >
      <DialogContent
        fullScreen={fullScreen}
        className={
          "strike-modal " +
          className +
          " " +
          (large ? "large " : "") +
          (fullScreen ? "full-screen-modal " : "") +
          (closeOnly ? "close-only-modal" : "")
        }
        onEscapeKeyDown={(e) => {
          if (closeOnly) e.preventDefault();
        }}
        onPointerDownOutside={(e) => {
          if (closeOnly) e.preventDefault();
        }}
        onInteractOutside={(e) => {
          if (closeOnly) e.preventDefault();
        }}
      >
        <header>
          <div>
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription>
              {description ||
                (import.meta.env["VITE_SHARED_DEMO"] === "true"
                  ? "Shared demo data · Changes sync across devices."
                  : "Sample data · Changes last until you reload.")}
            </DialogDescription>
          </div>
          <IconButton label="Close dialog" onClick={onClose}>
            <X size={20} />
          </IconButton>
        </header>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!onSubmit) return;
            const form = e.currentTarget;
            setBusy(true);
            setError("");
            try {
              await onSubmit(Object.fromEntries(new FormData(form).entries()) as FormValues, form);
            } catch (e) {
              setError(e instanceof Error ? e.message : "Unable to save");
            } finally {
              setBusy(false);
            }
          }}
        >
          <div className="modal-body">
            <div className="form-grid">{children}</div>
            {error && <Notice error>{error}</Notice>}
          </div>
          <footer>
            {!closeOnly && (
              <button type="button" onClick={onClose}>
                {submit ? "Cancel" : "Close"}
              </button>
            )}
            {submit && (
              <button className="primary" type="submit" disabled={busy}>
                {busy ? "Saving…" : submit}
                <ArrowUpRight size={15} />
              </button>
            )}
          </footer>
        </form>
      </DialogContent>
    </Dialog>
  );
}
export function DetailPanel({
  children,
  title,
  onClose,
  actions,
}: {
  children: ReactNode;
  title: string;
  onClose: () => void;
  actions?: ReactNode;
}) {
  return (
    <section className="card detail-panel" aria-label={title}>
      <div className="detail-toolbar">
        <IconButton label="Close detail" onClick={onClose}>
          <X size={18} />
        </IconButton>
        <h2 className="sr-only">{title}</h2>
        {actions}
      </div>
      {children}
    </section>
  );
}
export function FilterBar({
  children,
  onApply,
  onReset,
  onQuickRange,
  range,
  rangeUnderButton = false,
}: {
  children: ReactNode;
  onApply: (x: FormValues) => void;
  onReset: () => void;
  onQuickRange?: ((from: string, to: string) => void) | undefined;
  range?:
    { from?: string | undefined; to?: string | undefined; month?: string | undefined } | undefined;
  rangeUnderButton?: boolean;
}) {
  const [open, setOpen] = useState(false),
    [selectedQuick, setSelectedQuick] = useState(""),
    id = useId();
  const quickRanges = quickDateRanges(TODAY);
  return (
    <div className="filter-container">
      <div className="filter-toolbar">
        <div className="quick-filters">
          <span>Quick range</span>
          {quickRanges.map(({ label, from, to }) => (
            <button
              type="button"
              key={label}
              aria-pressed={
                range?.from && range?.to
                  ? range.from === from && range.to === to
                  : range?.month
                    ? selectedQuick
                      ? selectedQuick === label
                      : ["This Month", "Last Month"].includes(label) &&
                        range.month === from.slice(0, 7)
                    : selectedQuick === label
              }
              onClick={() => {
                setSelectedQuick(label);
                if (onQuickRange) onQuickRange(from, to);
                else onApply({ month: from.slice(0, 7) });
              }}
            >
              {label}
            </button>
          ))}
        </div>
        <button
          className="filter-toggle"
          aria-label="Filter your view"
          type="button"
          aria-expanded={open}
          aria-controls={id}
          onClick={() => setOpen(!open)}
        >
          <SlidersHorizontal size={15} />
          <span className="filter-toggle-label">Filter your view</span>
          <span className="filter-toggle-sign" aria-hidden="true">
            {open ? "−" : "+"}
          </span>
        </button>
        {rangeUnderButton && range?.from && range.to && (
          <div className="applied-range">
            <span className="range-caption">
              <CalendarDays size={13} />
              {pretty(range.from)} — {pretty(range.to)}
            </span>
          </div>
        )}
      </div>
      <form
        id={id}
        hidden={!open}
        className="card filter-bar"
        onSubmit={(e) => {
          e.preventDefault();
          onApply(Object.fromEntries(new FormData(e.currentTarget)) as FormValues);
          setSelectedQuick("");
          setOpen(false);
        }}
      >
        <div className="filter-fields">
          {children}
          <div className="actions filter-actions">
            <button className="primary" type="submit">
              Apply filters
            </button>
            <button
              type="button"
              className="text-button"
              onClick={() => {
                setSelectedQuick("");
                onReset();
              }}
            >
              Reset
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
