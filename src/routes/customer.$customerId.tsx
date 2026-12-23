import { createFileRoute } from "@tanstack/react-router";
import { StrikeApp } from "../components/strike/app";
export const Route = createFileRoute("/customer/$customerId")({
  head: () => ({ meta: [{ title: "Customer details · Strike" }] }),
  component: CustomerPage,
});
function CustomerPage() {
  const { customerId } = Route.useParams();
  return <StrikeApp page="customers" customerId={customerId} />;
}
