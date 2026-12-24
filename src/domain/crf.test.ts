import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { Repository } from "../data/repository";
import {
  formValues,
  observeTemplate,
  pdfPageSvg,
  preparePdfFields,
  prepareTemplate,
} from "../components/strike/crf-template";
import type { DigitalCrf } from "./model";
import { mergeShared } from "../data/shared-wire";

const values = {
  client_name: "Acme",
  contact_person: "Ali",
  contact_no: "03001234567",
  email: "ali@example.com",
  address1: "Main Road",
  city: "Karachi",
  svc_cod: "1",
};
const pdf = () => new File(["%PDF-1.7\nexample"], "crf.pdf", { type: "application/pdf" });
describe("Digital CRF lifecycle", () => {
  it("archives drafts, restores them with all fields intact, and keeps awaiting-signature forms active", () => {
    const repo = new Repository();
    const id = repo.createCrf("Salesperson");
    repo.updateCrf("Salesperson", id, values);
    repo.archiveCrf("Salesperson", id, true);
    expect(repo.snapshot().crfs![0]!.archivedAt).toBeTruthy();
    expect(() => repo.updateCrf("Salesperson", id, values)).toThrow("Unarchive");
    expect(() => repo.saveCrf("Salesperson", id, values, pdf())).toThrow("Unarchive");
    expect(() => repo.archiveCrf("Manager", id, false)).toThrow("unavailable");
    repo.archiveCrf("Salesperson", id, false);
    expect(repo.snapshot().crfs![0]!.archivedAt).toBeUndefined();
    expect(repo.snapshot().crfs![0]!.values).toEqual(values);
    repo.saveCrf("Salesperson", id, values, pdf());
    expect(() => repo.archiveCrf("Salesperson", id, true)).toThrow("Awaiting-signature");
    repo.addCrfDocument("Salesperson", id, {
      id: "signed",
      category: "Signed CRF",
      name: "Signed CRF",
      file: pdf(),
      addedAt: new Date().toISOString(),
    });
    repo.archiveCrf("Salesperson", id, true);
    const archived = repo.snapshot().crfs![0]!;
    expect(archived.archivedAt).toBeTruthy();
    expect(archived.generatedPdf).toBeDefined();
    expect(archived.documents).toHaveLength(1);
    repo.archiveCrf("Salesperson", id, false);
    expect(archived.archivedAt).toBeUndefined();
    expect(() => repo.updateCrf("Salesperson", id, values)).toThrow("locked");
  });
  it("merges first CRFs created on two devices in an existing workspace", () => {
    expect(
      mergeShared({}, { crfs: [{ id: "a", title: "A" }] }, { crfs: [{ id: "b", title: "B" }] }),
    ).toEqual({
      crfs: [
        { id: "b", title: "B" },
        { id: "a", title: "A" },
      ],
    });
  });
  it("keeps drafts editable, freezes saved values and creates an independent reference copy", () => {
    const repo = new Repository();
    const id = repo.createCrf("Salesperson");
    repo.updateCrf("Salesperson", id, values);
    repo.saveCrf("Salesperson", id, values, pdf());
    expect(() => repo.updateCrf("Salesperson", id, { ...values, client_name: "Changed" })).toThrow(
      "locked",
    );
    const copyId = repo.createCrf("Salesperson", id);
    const copy = repo.snapshot().crfs!.find((r) => r.id === copyId)!;
    expect(copy.reference).toBe(id);
    expect(copy.savedAt).toBeUndefined();
    expect(copy.generatedPdf).toBeUndefined();
    expect(copy.documents).toEqual([]);
    repo.updateCrf("Salesperson", copyId, { ...values, client_name: "Corrected" });
    expect(repo.snapshot().crfs!.find((r) => r.id === id)!.title).toBe("Acme");
    expect(copy.title).toBe("Corrected");
  });
  it("rejects incomplete saves, documents on drafts, and another user's changes", () => {
    const repo = new Repository();
    const id = repo.createCrf("Salesperson");
    expect(() => repo.saveCrf("Salesperson", id, {}, pdf())).toThrow("Complete");
    expect(() => repo.updateCrf("Manager", id, values)).toThrow("unavailable");
    expect(() => repo.createCrf("Manager", id)).toThrow("unavailable");
    expect(() =>
      repo.addCrfDocument("Salesperson", id, {
        id: "doc",
        category: "Signed CRF",
        name: "Signed CRF",
        file: pdf(),
        addedAt: new Date().toISOString(),
      }),
    ).toThrow("first");
  });
  it("stores both PDF versions and supporting documents without changing the locked form", () => {
    const repo = new Repository();
    const id = repo.createCrf("Manager");
    const original = pdf();
    repo.saveCrf("Manager", id, values, original);
    const signed = {
      id: "signed",
      category: "Signed CRF" as const,
      name: "Customer-signed copy",
      file: pdf(),
      addedAt: new Date().toISOString(),
    };
    repo.addCrfDocument("Manager", id, signed);
    expect(() => repo.addCrfDocument("Manager", id, signed)).toThrow("already uploaded");
    repo.addCrfDocument("Manager", id, {
      ...signed,
      id: "ntn",
      category: "NTN",
      name: "NTN certificate",
    });
    const record = repo.snapshot().crfs![0]!;
    expect(record.generatedPdf).toBe(original);
    expect(record.documents).toHaveLength(2);
    expect(record.values).toEqual(values);
  });
  it("round trips supplied-template fields including repeated account fields, radios and unchecked boxes", () => {
    const doc = document.implementation.createHTMLDocument();
    doc.body.innerHTML =
      '<button id="print">Print</button><input name="client_name"><input name="account_no"><input name="account_no"><input type="checkbox" name="svc_cod"><input type="checkbox" name="svc_domestic"><input name="choice" type="radio" value="Yes"><input name="choice" type="radio" value="No">';
    const record: DigitalCrf = {
      id: "test",
      owner: "S01",
      title: "Acme",
      values: { ...values, account_no: "123", choice: "Yes" },
      createdAt: "",
      updatedAt: "",
      documents: [],
    };
    prepareTemplate(doc, record, true);
    expect(formValues(doc)).toMatchObject({
      client_name: "Acme",
      account_no: "123",
      svc_cod: "1",
      svc_domestic: "0",
      choice: "Yes",
    });
    expect(Array.from(doc.querySelectorAll("input")).every((input) => input.disabled)).toBe(true);
    expect(doc.getElementById("print")).toBeNull();
  });
  it("keeps every field in the real CRF editable and persists all values through draft, lock and reference", () => {
    const template = readFileSync("public/Digital CRF.html", "utf8");
    const parse = () => new DOMParser().parseFromString(template, "text/html");
    const doc = parse();
    // Every data cell, including additional-weight volumes, must have an input.
    expect(
      Array.from(doc.querySelectorAll("td")).filter(
        (cell) => !cell.textContent?.trim() && !cell.querySelector("input"),
      ),
    ).toEqual([]);
    expect(doc.querySelectorAll("input")).toHaveLength(164);
    const repo = new Repository();
    const id = repo.createCrf("Salesperson");
    prepareTemplate(doc, repo.snapshot().crfs![0]!, false);
    const stop = observeTemplate(doc, (fields) => repo.updateCrf("Salesperson", id, fields));
    for (const [i, input] of Array.from(doc.querySelectorAll("input")).entries()) {
      expect(input.disabled || input.readOnly).toBe(false);
      if (input.type === "checkbox") input.checked = i % 2 === 0;
      else if (input.type === "radio") input.checked = true;
      else
        input.value =
          input.type === "number"
            ? "2"
            : input.type === "date"
              ? "2026-12-24"
              : input.type === "email"
                ? "client@example.com"
                : input.type === "tel"
                  ? "03001234567"
                  : input.name.includes("cnic")
                    ? "12345-1234567-1"
                    : input.name === "ntn"
                      ? "1234567-8"
                      : input.name === "iban"
                        ? "PK00ABCD0000000000000000"
                        : "Test " + input.name;
      input.dispatchEvent(new Event(i % 2 ? "input" : "change", { bubbles: true }));
    }
    const captured = formValues(doc);
    expect(repo.snapshot().crfs![0]!.values).toEqual(captured);
    for (const prefix of ["on_add05_volume_", "on_add1_volume_"])
      for (const zone of ["city", "same", "diff"]) expect(captured[prefix + zone]).toBe("2");
    const reopened = parse();
    prepareTemplate(reopened, repo.snapshot().crfs![0]!, false);
    expect(formValues(reopened)).toEqual(captured);
    repo.saveCrf("Salesperson", id, captured, pdf());
    const locked = parse();
    prepareTemplate(locked, repo.snapshot().crfs![0]!, true);
    expect(formValues(locked)).toEqual(captured);
    expect(Array.from(locked.querySelectorAll("input")).every((input) => input.disabled)).toBe(
      true,
    );
    const copyId = repo.createCrf("Salesperson", id);
    const copy = parse();
    prepareTemplate(
      copy,
      repo.snapshot().crfs!.find((r) => r.id === copyId)!,
      false,
    );
    expect(formValues(copy)).toEqual(captured);
    const iframe = document.createElement("iframe");
    document.body.append(iframe);
    try {
      const print = iframe.contentDocument!;
      print.documentElement.innerHTML = locked.documentElement.innerHTML;
      preparePdfFields(locked, print);
      expect(print.querySelectorAll("input")).toHaveLength(0);
      expect(print.querySelectorAll("[data-crf-field]")).toHaveLength(164);
      for (const original of locked.querySelectorAll("input")) {
        const outputs = Array.from(print.querySelectorAll<HTMLElement>("[data-crf-field]")).filter(
          (field) => field.dataset["crfField"] === original.name,
        );
        expect(outputs.length).toBeGreaterThan(0);
        if (original.type === "checkbox" || original.type === "radio") continue;
        expect(outputs.every((field) => field.textContent === original.value)).toBe(true);
      }
      expect(print.querySelector('[data-crf-field="svc_cod"]')?.textContent).toBe(
        captured["svc_cod"] === "1" ? "✓" : "",
      );
      expect(print.body.style.backgroundColor).toBe("rgb(255, 255, 255)");
      for (const page of print.querySelectorAll<HTMLElement>(".pg")) {
        page.getBoundingClientRect = () => ({
          x: 0,
          y: 0,
          width: 794,
          height: 1123,
          top: 0,
          left: 0,
          right: 794,
          bottom: 1123,
          toJSON: () => ({}),
        });
        const output = pdfPageSvg(page);
        const svg = new DOMParser().parseFromString(output.svg, "image/svg+xml");
        expect(svg.querySelector("parsererror")).toBeNull();
        expect(svg.querySelector("foreignObject")).not.toBeNull();
        expect(svg.querySelectorAll("input")).toHaveLength(0);
        expect(svg.querySelectorAll("[data-crf-field]")).toHaveLength(
          page.querySelectorAll("[data-crf-field]").length,
        );
      }
    } finally {
      iframe.remove();
    }
    stop();
  });
});
