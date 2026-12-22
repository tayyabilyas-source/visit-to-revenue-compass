import { createFileRoute, notFound } from "@tanstack/react-router";
import { StrikeApp } from "../components/strike/app";
import { pages, type Page } from "../domain/model";
export const Route = createFileRoute("/$page")({
  beforeLoad: ({ params }) => {
    if (!(params.page in pages)) throw notFound();
  },
  head: ({ params }) => ({
    meta: [
      { title: (pages[params.page as Page] || "Strike") + " · Strike" },
      {
        name: "description",
        content: "M&P sales workspace · Visit planning, sales leads and revenue.",
      },
    ],
  }),
  component: PageRoute,
});
function PageRoute() {
  const { page } = Route.useParams();
  return <StrikeApp page={page as Page} />;
}
