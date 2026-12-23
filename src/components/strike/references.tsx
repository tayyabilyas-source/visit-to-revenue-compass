import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { useStrike } from "./context";
import { linkedLeads, referenceTarget } from "../../domain/references";
import { customer } from "../../domain/rules";
export function ReferenceLink({
  id,
  children,
  onNavigate,
}: {
  id: string;
  children?: ReactNode;
  onNavigate?: () => void;
}) {
  const { db, role } = useStrike(),
    target = referenceTarget(db, role, id),
    text = children || target?.name || customer(db, id)?.name || id;
  if (!target) return <>{text}</>;
  return target.kind === "lead" ? (
    <Link
      className="reference-link"
      to="/lead/$leadId"
      params={{ leadId: target.id }}
      onClick={onNavigate}
    >
      {text}
    </Link>
  ) : (
    <Link
      className="reference-link"
      to="/customer/$customerId"
      params={{ customerId: target.id }}
      onClick={onNavigate}
    >
      {text}
    </Link>
  );
}
export function RelatedLeadLinks({ id, onNavigate }: { id: string; onNavigate?: () => void }) {
  const { db, role } = useStrike(),
    leads = linkedLeads(db, role, id);
  return leads.length ? (
    <div className="related-lead-links" aria-label="Linked leads">
      {leads.map((l) => (
        <Link
          key={l.id}
          className="button"
          to="/lead/$leadId"
          params={{ leadId: l.id }}
          onClick={onNavigate}
        >
          View Lead · {l.name}
          {l.archived ? " · Archived" : ""}
        </Link>
      ))}
    </div>
  ) : null;
}
