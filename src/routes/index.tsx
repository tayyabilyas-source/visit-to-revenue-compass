import { createFileRoute } from "@tanstack/react-router";
import { StrikeApp } from "../components/strike/app";

// The home route ships no og:image, so serve-time hosting can inject the
// project's social preview (explicit og:image or latest screenshot).
export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Strike · Sales Workspace" },
      {
        name: "description",
        content:
          "Plan visits, follow sales opportunities, and turn customer conversations into revenue with Strike.",
      },
    ],
  }),
  component: StrikeApp,
});

// IMPORTANT: Replace this placeholder. See ./README.md for routing conventions.
