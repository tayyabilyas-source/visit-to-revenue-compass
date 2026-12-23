import { ReferenceLink } from "./references";
import { useNavigate } from "@tanstack/react-router";
import { useState, type ReactNode } from "react";
import { ArrowUpRight, Download, FileUp, TrendingUp, Wallet } from "lucide-react";
import { toast } from "sonner";
import { useStrike } from "./context";
import { CommonFilters, OrgFields } from "./visits";
import { DataTable, Field, FilterBar, InfoGrid, Modal, Notice, StatCard, StatusTag } from "./ui";
import { saveFile, LeadDetail } from "./leads";
import { MONTH, fmt, pretty, leadMatch, who, amount, sum, person } from "../../domain/rules";
import {
  acquisitionMonths,
  acquisitionRow,
  csvText,
  periods,
  movement,
  scopedCustomers,
  lastPhysicalVisit,
  revenueHeaders,
} from "../../domain/reports";
import type { Lead, LeadFilters } from "../../domain/model";

export function RevenueImport({ onClose }: { onClose: () => void }) {
  const { repo, role } = useStrike(),
    [file, setFile] = useState<File | undefined>(),
    [text, setText] = useState("");
  return (
    <Modal
      title="Import Monthly Product Revenue"
      onClose={onClose}
      submit="Import Revenue"
      onSubmit={async () => {
        toast.success(repo.importRevenue(role, file ? await file.text() : text));
        onClose();
      }}
    >
      <div className="wide">
        <Notice>
          Month, Account Number, Product, Revenue · YYYY-MM · Product name or short name · PKR.
          Matching values are replaced.
        </Notice>
      </div>
      <label className="field wide">
        <span>CSV File</span>
        <input
          type="file"
          accept=".csv"
          onChange={(e) => {
            setFile(e.target.files?.[0]);
            setText("");
          }}
        />
      </label>
      <div className="actions wide">
        <button
          type="button"
          onClick={() => {
            setFile(undefined);
            setText("Month,Account Number,Product,Revenue\n2026-12,AAA-BBB-01,Dom,22000");
          }}
        >
          Use sample CSV
        </button>
        <button
          type="button"
          onClick={() =>
            saveFile(
              new Blob([csvText([revenueHeaders, ["2026-12", "AAA-BBB-01", "Dom", 22000]])], {
                type: "text/csv",
              }),
              "Sample_Revenue.csv",
            )
          }
        >
          Download sample CSV
        </button>
      </div>
      <Field
        name="sampleText"
        label="Sample CSV preview"
        value={text}
        onChange={setText}
        type="textarea"
        wide
      />
    </Modal>
  );
}
export function Acquisition() {
  const navigate = useNavigate();
  const { db, role } = useStrike(),
    [f, setF] = useState<Partial<LeadFilters>>({ month: MONTH }),
    [modal, setModal] = useState<ReactNode>(null),
    close = () => setModal(null),
    m = f.month || MONTH,
    months = acquisitionMonths(m),
    rows = db.leads.filter((l) => leadMatch(db, role, l, f) && l.won?.startsWith(m));
  const detail = (l: Lead) =>
    setModal(
      <Modal title={l.name + " — Acquisition Detail"} onClose={close} large>
        <div className="wide stack">
          <h3>Monthly Actual Revenue By Account / Product</h3>
          <DataTable
            headers={["Account", "Product", ...months]}
            rows={l.accounts.flatMap((a) =>
              db.products
                .filter(
                  (p) =>
                    (!f.product || f.product === p) &&
                    (l.frozen.some((r) => r.product === p && r.relevant) ||
                      months.some((d) => [d, a, p].join("|") in db.actuals)),
                )
                .map((p) => [
                  <ReferenceLink
                    id={db.customers.find((c) => c.account === a)?.id || l.id}
                    onNavigate={close}
                  >
                    {a}
                  </ReferenceLink>,
                  p,
                  ...months.map((d) =>
                    db.actuals[[d, a, p].join("|")] == null
                      ? "Not Available"
                      : fmt(db.actuals[[d, a, p].join("|")]!),
                  ),
                ]),
            )}
          />
          <h3>Won-Stage Product Baseline</h3>
          <DataTable
            headers={["Product", "Relevant", "Monthly Expected Potential"]}
            rows={l.frozen.map((a) => [a.product, a.relevant ? "Yes" : "No", fmt(a.expected)])}
          />
          <InfoGrid
            rows={[
              ["Won Date", pretty(l.won)],
              [
                "Lead ID",
                <ReferenceLink id={l.id} onNavigate={close}>
                  {l.id}
                </ReferenceLink>,
              ],
            ]}
          />
        </div>
      </Modal>,
    );
  const exportCSV = () => {
    const out: unknown[][] = [
      ["Hierarchy", "Customer", "Monthly Expected Potential", "Measure", ...months],
    ];
    rows.forEach((l) => {
      const r = acquisitionRow(db, l, m, f.product);
      out.push(
        [
          who(db, l.owner),
          l.name,
          r.base,
          "Actual Revenue",
          ...r.values.map((v) => v ?? "Not Available"),
        ],
        [who(db, l.owner), l.name, r.base, "Achievement", ...r.achievements],
      );
    });
    saveFile(new Blob([csvText(out)], { type: "text/csv" }), "Sample_Acquisition_" + m + ".csv");
  };
  return (
    <>
      <div className="stats-grid three-stats">
        <StatCard
          label="Acquired leads"
          value={rows.length}
          color="lavender"
          subtitle="Won in selected month"
        />
        <StatCard
          label="Frozen expected potential"
          value={"PKR " + fmt(sum(rows, (l) => amount(l.frozen, f.product)))}
          color="mint"
          subtitle="Monthly baseline at first win"
        />
        <StatCard
          label="Revenue window"
          value="6 months"
          color="sky"
          subtitle="From the winning month"
        />
      </div>
      <FilterBar
        range={f}
        onQuickRange={(from) => setF({ ...f, month: from.slice(0, 7) })}
        onApply={setF}
        onReset={() => setF({ month: MONTH })}
      >
        <Field name="month" label="Winning Month" type="month" value={m} required />
        <Field
          name="product"
          label="Product"
          value={f.product}
          options={[["", "All products"], ...db.products]}
        />
        <OrgFields values={f} />
      </FilterBar>
      <section className="card">
        <div className="section-heading">
          <div>
            <span className="eyebrow">FROM OPPORTUNITY TO REVENUE</span>
            <h2>New acquisition — six-month progress</h2>
          </div>
          <div className="actions">
            {role === "Admin" && (
              <button onClick={() => setModal(<RevenueImport onClose={close} />)}>
                <FileUp size={15} />
                Import revenue
              </button>
            )}
            <button className="primary" onClick={exportCSV}>
              <Download size={15} />
              Export CSV
            </button>
          </div>
        </div>
        <p className="table-caption">
          Monthly PKR · Expected potential is frozen at first win. Partial months use the full
          baseline. Try July 2026 for a full sample window.
        </p>
        <DataTable
          headers={[
            "Hierarchy",
            "Customer",
            "Monthly Expected Potential",
            "Measure",
            ...months.map((d) =>
              new Date(d + "-01T12:00:00Z").toLocaleDateString("en-GB", {
                month: "short",
                year: "numeric",
                timeZone: "UTC",
              }),
            ),
          ]}
          empty="No wins for this month and scope."
          rows={rows.map((l) => {
            const r = acquisitionRow(db, l, m, f.product);
            return [
              <>
                {who(db, l.owner)}
                <small>{l.branch}</small>
              </>,
              <>
                <button
                  className="text-link"
                  onClick={() => void navigate({ to: "/lead/$leadId", params: { leadId: l.id } })}
                >
                  {l.name}
                </button>
                <small>{l.accounts.join(", ")}</small>
                <button onClick={() => detail(l)}>
                  Accounts / Products
                  <ArrowUpRight size={13} />
                </button>
              </>,
              <strong>PKR {fmt(r.base)}</strong>,
              <>
                Actual Revenue<small>Achievement</small>
              </>,
              ...r.values.map((v, i) =>
                v === null ? (
                  <span className="muted">Not Available</span>
                ) : (
                  <>
                    <strong>{fmt(v)}</strong>
                    <span className="revenue-achievement">{r.achievements[i]}</span>
                    {r.partial[i] && <span className="partial-label">Partial Month</span>}
                  </>
                ),
              ),
            ];
          })}
        />
      </section>
    </>
  );
}
export function RevenuePage({ sales = false }: { sales?: boolean }) {
  const { db, role, filters } = useStrike(),
    [current, setCurrent] = useState("November 2026"),
    [baseline, setBaseline] = useState("October 2026"),
    list = scopedCustomers(db, role, filters).filter(
      (c) => !sales || lastPhysicalVisit(db, role, c.id, filters),
    );
  const data = list.map((c) => ({ c, m: movement(db, c.id, current, baseline, c.expected) }));
  return (
    <>
      <CommonFilters />
      <div className="stats-grid three-stats">
        <StatCard
          label="Customers in scope"
          value={list.length}
          subtitle={sales ? "With completed physical visits" : "All scoped customers"}
          color="lavender"
        />
        <StatCard
          label="Current period revenue"
          value={"PKR " + fmt(sum(data, (r) => r.m.current ?? 0))}
          subtitle={current}
          color="mint"
        />
        <StatCard
          label="Expected monthly revenue"
          value={"PKR " + fmt(sum(list, (c) => c.expected))}
          subtitle="Customer expected revenue"
          color="sky"
        />
      </div>
      <section className="card">
        <div className="section-heading">
          <div>
            <span className="eyebrow">REVENUE INTELLIGENCE</span>
            <h2>{sales ? "Revenue on customers physically visited" : "Customer revenue"}</h2>
          </div>
          <span className="round-glyph">
            <TrendingUp size={18} />
          </span>
        </div>
        <div className="period-fields">
          <Field
            name="current"
            label="Current reporting period"
            value={current}
            onChange={setCurrent}
            options={periods}
          />
          <Field
            name="baseline"
            label="Baseline period"
            value={baseline}
            onChange={setBaseline}
            options={periods}
          />
        </div>
        <Notice>
          {current === baseline
            ? "Select different periods of equal length, or two complete calendar months, to classify growth."
            : "Comparable calendar windows selected."}{" "}
          Missing customer-period records show Data unavailable.
        </Notice>
        <DataTable
          headers={[
            "Customer",
            "Owner",
            "Last physical activity",
            "Baseline revenue",
            "Current revenue",
            "Change PKR",
            "Change %",
            "Movement",
            "Expected Revenue achievement",
          ]}
          rows={data.map(({ c, m }) => [
            <strong>
              <ReferenceLink id={c.id} />
            </strong>,
            who(db, c.owner),
            pretty(lastPhysicalVisit(db, role, c.id, filters)),
            m.baseline == null ? "—" : fmt(m.baseline),
            m.current == null ? "—" : fmt(m.current),
            m.delta === null ? "—" : fmt(m.delta),
            m.change,
            <StatusTag status={m.status} />,
            m.achievement,
          ])}
        />
      </section>
    </>
  );
}
