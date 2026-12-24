import { describe, expect, it } from "vitest";
import { crfEmailDraft } from "../components/strike/crf-sharing";

const text = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsText(file);
  });

describe("CRF PDF email sharing", () => {
  it("attaches the entire PDF byte-for-byte in an editable MIME email draft", async () => {
    const bytes = new Uint8Array([
      37,
      80,
      68,
      70,
      45,
      ...Array.from({ length: 1000 }, (_, i) => i % 256),
    ]);
    const pdf = new File([bytes], "CRF-example.pdf", { type: "application/pdf" });
    const draft = await crfEmailDraft(pdf, "Customer & Company", "customer@example.com");
    const body = await text(draft);
    expect(draft.name).toBe("CRF-example.eml");
    expect(body).toContain("X-Unsent: 1\r\nTo: customer@example.com");
    expect(body).toContain('Content-Disposition: attachment; filename="CRF-example.pdf"');
    const attachment = body
      .split('filename="CRF-example.pdf"\r\n\r\n')[1]!
      .split("\r\n--")[0]!
      .replaceAll("\r\n", "");
    expect(Uint8Array.from(atob(attachment), (character) => character.charCodeAt(0))).toEqual(
      bytes,
    );
  });
  it("prevents recipient and filename text from injecting mail headers", async () => {
    const pdf = new File(["%PDF-example"], 'name"\r\nBcc:other@example.com.pdf', {
      type: "application/pdf",
    });
    const body = await text(
      await crfEmailDraft(
        pdf,
        "Name\r\nBcc:other@example.com",
        "bad@example.com\r\nBcc:other@example.com",
      ),
    );
    expect(body).not.toMatch(/\r\nBcc:/);
    expect(body).toContain("To: \r\n");
  });
});
