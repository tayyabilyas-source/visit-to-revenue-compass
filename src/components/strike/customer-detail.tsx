import { useStrike } from "./context";
import { allowed, fmt, who } from "../../domain/rules";
import { DetailPanel, InfoGrid, Notice } from "./ui";
import { RelatedLeadLinks } from "./references";
export function CustomerDetail({
  customerId,
  onClose,
}: {
  customerId: string;
  onClose: () => void;
}) {
  const { db, role } = useStrike(),
    c = db.customers.find((c) => c.id === customerId);
  if (!c || !allowed(db, role, c.owner))
    return <Notice error>Customer is outside your permitted records</Notice>;
  return (
    <DetailPanel title="Customer details" onClose={onClose}>
      <h2>{c.name}</h2>
      <InfoGrid
        rows={[
          ["Customer ID", c.id],
          ["Account", c.account],
          ["Owner", who(db, c.owner)],
          ["Type", c.type],
          ["Branch", c.branch || db.staff.find((p) => p.id === c.owner)?.branch],
          ["Potential", c.potential],
          ["TPR", "PKR " + fmt(c.total)],
          ["TCR", "PKR " + fmt(c.expected)],
          ["Status", c.status],
        ]}
      />
      <RelatedLeadLinks id={c.id} />
    </DetailPanel>
  );
}
