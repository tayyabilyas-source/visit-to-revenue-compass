import { crfUniqueId } from "../../domain/crf";

function fileBase64(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1] || "");
    reader.onerror = () => reject(new Error("Could not read the PDF attachment"));
    reader.readAsDataURL(file);
  });
}
const wrapBase64 = (value: string) => value.match(/.{1,76}/g)?.join("\r\n") || "";

/** A real MIME attachment; mailto URLs cannot carry binary files. */
export async function crfEmailDraft(pdf: File, customer: string, recipient: string) {
  const boundary = "strike-" + crfUniqueId();
  const filename = pdf.name.replace(/[\r\n"\\]/g, "_");
  const email = /^[^\s<>@]+@[^\s<>@]+\.[^\s<>@]+$/.test(recipient) ? recipient : "";
  const subject = btoa(
    Array.from(new TextEncoder().encode(`Customer Registration Form — ${customer}`), (b) =>
      String.fromCharCode(b),
    ).join(""),
  );
  const attachment = await fileBase64(pdf);
  const lines = [
    "X-Unsent: 1",
    `To: ${email}`,
    `Subject: =?UTF-8?B?${subject}?=`,
    "MIME-Version: 1.0",
    `Content-Type: multipart/mixed; boundary="${boundary}"`,
    "",
    `--${boundary}`,
    "Content-Type: text/plain; charset=UTF-8",
    "Content-Transfer-Encoding: 7bit",
    "",
    "Please review the attached Customer Registration Form PDF, sign it and return the signed copy.",
    "",
    `--${boundary}`,
    `Content-Type: application/pdf; name="${filename}"`,
    "Content-Transfer-Encoding: base64",
    `Content-Disposition: attachment; filename="${filename}"`,
    "",
    wrapBase64(attachment),
    `--${boundary}--`,
    "",
  ];
  return new File([lines.join("\r\n")], filename.replace(/\.pdf$/i, "") + ".eml", {
    type: "message/rfc822",
  });
}
