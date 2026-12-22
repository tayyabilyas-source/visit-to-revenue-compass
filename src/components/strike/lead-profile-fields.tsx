import { useId, useState } from "react";
import { Plus, X } from "lucide-react";
import type { Lead, ProductAmount } from "../../domain/model";
import { active, allowed, me, management, person, uniq, who } from "../../domain/rules";
import { useStrike } from "./context";
import { Field, IconButton } from "./ui";
import { choices } from "./forms";
export function LeadProfileFields({
  old,
  prior,
  name,
  setName,
  owner,
  setOwner,
  amounts,
  setAmounts,
}: {
  old: Lead | undefined;
  prior: Lead | undefined;
  name: string;
  setName: (s: string) => void;
  owner: string;
  setOwner: (s: string) => void;
  amounts: ProductAmount[];
  setAmounts: React.Dispatch<React.SetStateAction<ProductAmount[]>>;
}) {
  const { db, role } = useStrike(),
    list = useId(),
    [contacts, setContacts] = useState(
      (old?.additionalContacts || []).map((c, i) => ({ ...c, key: i })),
    ),
    [zone, setZone] = useState(old?.zone || person(db, owner)?.area || me(db, role).area),
    [product, setProduct] = useState(
      amounts.find((a) => a.relevant)?.product || db.products[0] || "",
    );
  const users = active(db, role),
    branches = uniq(users.filter((p) => !zone || p.area === zone).map((p) => p.branch)),
    assessment = amounts.find((a) => a.product === product);
  const updateAmount = (key: "total" | "expected", value: string) =>
    setAmounts((a) =>
      a.map((r) => (r.product === product ? { ...r, [key]: value, relevant: true } : r)),
    );
  return (
    <>
      <h3 className="wide form-section-title">Customer & contacts</h3>
      <Field
        name="leadType"
        label="Lead Type"
        value={old?.leadType || "New"}
        options={Object.keys(db.types)}
      />
      <label className="field">
        <span>Customer / Company Name</span>
        <input
          aria-label="Company Name"
          name="name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          list={list}
          placeholder="Search or Add Customer"
        />
        <datalist id={list}>
          {db.customers
            .filter((c) => allowed(db, role, c.owner))
            .map((c) => (
              <option value={c.name} key={c.id} />
            ))}
        </datalist>
      </label>
      <Field name="contact" label="Contact Person" value={old?.contact || prior?.contact} />
      <Field name="contactRole" label="Role" value={old?.contactRole} />
      <Field name="designation" label="Designation" value={old?.designation} />
      <Field name="phone" label="Phone Number" value={old?.phone || prior?.phone} />
      <Field name="email" label="Email" value={old?.email || prior?.email} type="email" />
      <div className="wide actions">
        <button
          type="button"
          onClick={() =>
            setContacts((c) => [
              ...c,
              {
                key: c.reduce((n, r) => Math.max(n, r.key), -1) + 1,
                name: "",
                role: "",
                designation: "",
                phone: "",
                email: "",
              },
            ])
          }
        >
          <Plus size={14} />
          Add contact person
        </button>
      </div>
      <input type="hidden" name="contactsIncluded" value="yes" />
      {contacts.map((c, i) => (
        <div className="wide additional-contact" key={c.key}>
          <div className="section-heading">
            <h3>Contact Person {i + 2}</h3>
            <IconButton
              label={"Remove contact " + (i + 2)}
              onClick={() => setContacts((a) => a.filter((r) => r.key !== c.key))}
            >
              <X size={15} />
            </IconButton>
          </div>
          <div className="form-grid">
            <Field name={"extraName" + i} label={"Contact Person " + (i + 2)} value={c.name} />
            <Field name={"extraRole" + i} label={"Contact " + (i + 2) + " Role"} value={c.role} />
            <Field
              name={"extraDesignation" + i}
              label={"Contact " + (i + 2) + " Designation"}
              value={c.designation}
            />
            <Field
              name={"extraPhone" + i}
              label={"Contact " + (i + 2) + " Phone Number"}
              value={c.phone}
            />
            <Field
              name={"extraEmail" + i}
              label={"Contact " + (i + 2) + " Email"}
              value={c.email}
              type="email"
            />
          </div>
        </div>
      ))}
      <h3 className="wide form-section-title">Location & assignment</h3>
      <Field name="address" label="Address Line 1" value={old?.address} type="textarea" />
      <Field name="area" label="Area" value={old?.area || old?.city} />
      <Field name="city" label="City" value={old?.city} />
      <Field name="region" label="Region" value={old?.region} />
      <Field
        name="zone"
        label="Zone"
        value={zone}
        onChange={setZone}
        options={uniq(users.map((p) => p.area))}
      />
      <Field
        name="branch"
        label="Branch"
        value={old?.branch || prior?.branch || person(db, owner)?.branch || me(db, role).branch}
        options={branches}
      />
      <Field
        name="owner"
        label="Assigned To"
        value={owner}
        onChange={(id) => {
          setOwner(id);
          const p = person(db, id);
          if (p) setZone(p.area);
        }}
        disabled={!!old || !management(role)}
        options={[
          ["", "Unassigned"],
          ...choices(users),
          ...(owner && person(db, owner)?.active === "No"
            ? [[owner, who(db, owner)] as [string, string]]
            : []),
        ]}
      />
      <Field name="referredBy" label="Referred By" value={old?.referredBy} />
      <Field name="parentCode" label="Parent Code" value={old?.parentCode} />
      <Field
        name="accountNo"
        label="Account No"
        value={old?.accountNo || old?.accounts.join(", ")}
      />
      <h3 className="wide form-section-title">Revenue & opportunity</h3>
      <Field
        name="primaryProduct"
        label="Product"
        value={product}
        onChange={(s) => {
          setProduct(s);
          setAmounts((a) => a.map((r) => (r.product === s ? { ...r, relevant: true } : r)));
        }}
        options={amounts.map((a) => a.product)}
      />
      <div className="field">
        <span>Product assessments</span>
        <button
          type="button"
          onClick={() => {
            const next = amounts.find((a) => !a.relevant);
            if (next) {
              setProduct(next.product);
              setAmounts((a) =>
                a.map((r) => (r.product === next.product ? { ...r, relevant: true } : r)),
              );
            }
          }}
        >
          <Plus size={14} />
          Add another product
        </button>
      </div>
      <Field
        name="summaryTotal"
        label="Total Potential Revenue / month (PKR)"
        value={assessment?.total ?? ""}
        onChange={(v) => updateAmount("total", v)}
        type="number"
        min={0}
      />
      <Field
        name="summaryCommitted"
        label="Total Committed Revenue (PKR)"
        value={assessment?.expected ?? ""}
        onChange={(v) => updateAmount("expected", v)}
        type="number"
        min={0}
      />
      <Field
        name="opportunityType"
        label="Opportunity Type"
        value={old?.opportunityType || ""}
        options={[["", "Select Opportunity Type"], "Current", "Future"]}
      />
      <Field
        name="opportunityTimeline"
        label="Opportunity Timeline"
        value={old?.opportunityTimeline}
      />
      <Field name="competitor" label="Main Competitor" value={old?.competitor} />
      <Field
        name="crossSelling"
        label="Cross Selling"
        value={old?.crossSelling || "No"}
        options={["No", "Yes"]}
      />
      <Field name="remarks" label="Lead Remarks" value={old?.remarks} type="textarea" wide />
    </>
  );
}
