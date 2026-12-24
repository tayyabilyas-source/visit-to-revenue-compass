import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CrfRecordCard } from "./digital-crf";
import type { DigitalCrf } from "../../domain/model";

afterEach(cleanup);
const record: DigitalCrf = {
  id: "CRF-example",
  owner: "S01",
  title: "Example customer",
  values: { client_name: "Example customer" },
  createdAt: "2026-12-24T09:00:00Z",
  updatedAt: "2026-12-24T09:00:00Z",
  savedAt: "2026-12-24T09:00:00Z",
  generatedPdf: new File(["%PDF"], "example.pdf", { type: "application/pdf" }),
  documents: [],
};
function show(value: DigitalCrf = record) {
  const actions = {
    onView: vi.fn(),
    onReference: vi.fn(),
    onSource: vi.fn(),
    onUpload: vi.fn(),
    onArchive: vi.fn(),
    onEmail: vi.fn(),
    onWhatsapp: vi.fn(),
  };
  render(<CrfRecordCard record={value} owner="Example rep" {...actions} />);
  return actions;
}
describe("CRF card actions", () => {
  it("keeps View as the primary CTA and exposes upload and reference actions in the overflow menu", async () => {
    const actions = show();
    fireEvent.click(screen.getByRole("button", { name: "View" }));
    expect(actions.onView).toHaveBeenCalledOnce();
    expect(screen.getByRole("button", { name: "View" })).toHaveClass("primary");
    expect(screen.getByRole("button", { name: "Share" })).toBeEnabled();
    fireEvent.keyDown(screen.getByRole("button", { name: "More actions for Example customer" }), {
      key: "Enter",
    });
    expect(await screen.findByRole("menuitem", { name: "New from reference" })).toBeVisible();
    expect(screen.getByRole("menuitem", { name: "Print PDF" })).toBeVisible();
    expect(screen.getByRole("menuitem", { name: "Archive" })).toHaveAttribute(
      "data-disabled",
    );
    fireEvent.click(screen.getByRole("menuitem", { name: "Upload / documents (0)" }));
    expect(actions.onUpload).toHaveBeenCalledOnce();
  });
  it("disables sharing an unfinished draft but keeps reference and archive actions available", async () => {
    const draft = { ...record };
    delete draft.savedAt;
    delete draft.generatedPdf;
    const actions = show(draft);
    const shareButton = screen.getByRole("button", { name: "Share" });
    expect(shareButton).toBeDisabled();
    fireEvent.click(shareButton);
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    fireEvent.keyDown(screen.getByRole("button", { name: "More actions for Example customer" }), {
      key: "Enter",
    });
    expect(await screen.findByRole("menuitem", { name: "Print PDF" })).toHaveAttribute(
      "data-disabled",
    );
    fireEvent.click(screen.getByRole("menuitem", { name: "New from reference" }));
    expect(actions.onReference).toHaveBeenCalledOnce();
  });
});
