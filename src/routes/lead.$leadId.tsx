import { createFileRoute } from "@tanstack/react-router";
import { StrikeApp } from "../components/strike/app";
export const Route = createFileRoute("/lead/$leadId")({
  head: () => ({ meta: [{ title: "Lead details · Strike" }] }),
  component: LeadPage,
});
function LeadPage() {
  const { leadId } = Route.useParams();
  return <StrikeApp page="leads" leadId={leadId} />;
}
