import type { DigitalCrf } from "../../domain/model";

export function formValues(doc: Document) {
  const values: Record<string, string> = {};
  for (const input of doc.querySelectorAll<HTMLInputElement>("input[name]")) {
    if (input.type === "checkbox") values[input.name] = input.checked ? "1" : "0";
    else if (input.type === "radio") {
      if (input.checked) values[input.name] = input.value;
    } else values[input.name] = input.value;
  }
  return values;
}
export function observeTemplate(doc: Document, onChange: (values: Record<string, string>) => void) {
  const capture = (event: Event) => {
    const source = event.target as HTMLInputElement | null;
    if (source?.tagName !== "INPUT" || !source.name) return;
    if (!["radio", "checkbox"].includes(source.type)) {
      doc.getElementsByName(source.name).forEach((node) => {
        if (node.tagName === "INPUT") {
          const input = node as HTMLInputElement;
          input.value = source.value;
          input.classList.toggle("has", !!source.value);
        }
      });
    }
    onChange(formValues(doc));
  };
  doc.addEventListener("input", capture);
  doc.addEventListener("change", capture);
  return () => {
    doc.removeEventListener("input", capture);
    doc.removeEventListener("change", capture);
  };
}
export function prepareTemplate(doc: Document, record: DigitalCrf, locked: boolean) {
  doc.getElementById("print")?.remove();
  for (const input of doc.querySelectorAll<HTMLInputElement>("input[name]")) {
    const value = record.values[input.name] || "";
    if (input.type === "checkbox") input.checked = value === "1";
    else if (input.type === "radio") input.checked = value === input.value;
    else input.value = value;
    input.classList.toggle("has", !!input.value);
    input.disabled = locked;
    if (
      ["client_name", "contact_person", "contact_no", "email", "address1", "city"].includes(
        input.name,
      )
    )
      input.required = true;
    input.setAttribute("aria-label", input.name.replaceAll("_", " "));
  }
  const styles = doc.createElement("style");
  styles.textContent = `
    input:disabled{opacity:1;color:#111;-webkit-text-fill-color:#111}
    td:has(>input){padding:0}
    td>input{display:block;width:100%;height:7.6mm;min-height:7.6mm;padding:0 1mm}
    input[type=number]{appearance:textfield;-moz-appearance:textfield}
    input[type=number]::-webkit-inner-spin-button,input[type=number]::-webkit-outer-spin-button{-webkit-appearance:none;margin:0}
    @media screen {body{background:#f8f6f5;padding:12px}.pg{margin:0 auto 16px}}
    @media screen and (max-width:700px) {
      body{padding:8px;font-size:12px}.pg{width:100%;height:auto;min-height:0;padding:12px;overflow:visible;gap:10px}
      header{height:auto;gap:12px}header h1{font-size:22px}.logo{height:45px;max-width:110px;object-fit:contain}
      .g{border:0}.r{flex-wrap:wrap;gap:5px;margin-bottom:8px;height:auto!important}
      .l,.v{width:100%!important;min-height:34px;height:auto;border:1px solid #ddd;padding:7px;flex-wrap:wrap;white-space:normal}
      .l{background:#f8f4f1}.v input:not([type=radio]):not([type=checkbox]){min-height:30px;font-size:14px}
      .bar{margin:0;font-size:14px;padding:7px}.sec{font-size:13px;line-height:28px}.sec b{width:100px}
      .tops{grid-template-columns:repeat(2,minmax(0,1fr))}.tops div{height:62px}.tops b{height:25px;line-height:25px}.tops input{height:33px}
      input{font-size:13px}input.box{height:30px}.ck{font-size:11px}.ck input{width:24px;height:20px;flex-shrink:0}
      .two{flex-direction:column}.two>div{width:100%!important}.pk{flex-wrap:wrap}.pk>div{min-width:45%}
      .tc{height:auto;display:block;font-size:11px!important;line-height:1.5}.col{gap:8px;margin-bottom:12px}
      .sign{flex-wrap:wrap}.sign label{flex:1 1 40%}.acct{flex-wrap:wrap;font-size:12px}.acct div{flex:1 1 40%}
      table{font-size:9px}td,th{padding:2px}td input{font-size:12px;min-height:34px}.st{font-size:11px}
    }`;
  doc.head.append(styles);
}

export async function generateCrfPdf(doc: Document, id: string) {
  const { jsPDF } = await import("jspdf");
  const maxBytes = 2 * 1024 * 1024;
  await doc.fonts.ready;
  await Promise.all(Array.from(doc.images).map((image) => image.decode().catch(() => {})));
  // Wait for the print document to load before asking the renderer to clone it.
  const capture = document.createElement("iframe");
  capture.style.cssText = "position:fixed;left:-20000px;top:0;width:1000px;height:1200px;border:0";
  try {
    const copy = doc.documentElement.cloneNode(true) as HTMLElement;
    copy.querySelectorAll("script").forEach((script) => script.remove());
    await new Promise<void>((resolve, reject) => {
      const timeout = setTimeout(
        () => reject(new Error("Print preview took too long. Your draft is saved; retry.")),
        20000,
      );
      capture.onload = () => {
        clearTimeout(timeout);
        resolve();
      };
      capture.onerror = () => {
        clearTimeout(timeout);
        reject(new Error("Could not load the print preview"));
      };
      capture.srcdoc = "<!doctype html>" + copy.outerHTML;
      document.body.append(capture);
    });
    const target = capture.contentDocument!;
    await target.fonts.ready;
    await Promise.all(Array.from(target.images).map((image) => image.decode().catch(() => {})));
    preparePdfFields(doc, target);
    const pages = target.querySelectorAll<HTMLElement>(".pg");
    if (!pages.length) throw new Error("CRF print pages are missing. Reopen your draft and retry.");
    const canvases: HTMLCanvasElement[] = [];
    for (const page of Array.from(pages)) canvases.push(await renderPdfPage(page));
    // Try the clearest print render first, lowering compression/resolution only
    // as needed to keep both local saves and shared uploads within the 2 MiB cap.
    const presets: [number, number][] = [
      [1, 0.9],
      [1, 0.84],
      [1, 0.78],
      [0.85, 0.84],
      [0.85, 0.76],
      [0.7, 0.82],
      [0.7, 0.72],
      [0.55, 0.78],
      [0.55, 0.68],
      [0.42, 0.62],
    ];
    for (const [scale, quality] of presets) {
      const pdf = new jsPDF({ unit: "mm", format: "a4", compress: true });
      for (const [index, source] of canvases.entries()) {
        const canvas = scale === 1 ? source : scaleCanvas(source, scale);
        if (index) pdf.addPage();
        pdf.addImage(canvas.toDataURL("image/jpeg", quality), "JPEG", 0, 0, 210, 297);
        pdf.setFontSize(6);
        pdf.setTextColor(110);
        pdf.text(id, 10, 295);
        if (canvas !== source) {
          canvas.width = 1;
          canvas.height = 1;
        }
      }
      const blob = pdf.output("blob");
      if (blob.size <= maxBytes) return new File([blob], `${id}.pdf`, { type: "application/pdf" });
    }
    throw new Error(
      "Could not reduce the generated PDF below 2 MB. Shorten the form values and retry.",
    );
  } finally {
    capture.remove();
  }
}

export function pdfPageSvg(page: HTMLElement) {
  const view = page.ownerDocument.defaultView!;
  const rect = page.getBoundingClientRect();
  if (!rect.width || !rect.height)
    throw new Error("Print layout is not ready. Retry saving your draft.");
  const copy = page.cloneNode(true) as HTMLElement;
  const sourceElements = [page, ...page.querySelectorAll<HTMLElement>("*")];
  const copyElements = [copy, ...copy.querySelectorAll<HTMLElement>("*")];
  sourceElements.forEach((element, index) => {
    const style = view.getComputedStyle(element);
    const output = copyElements[index]!;
    // Use resolved browser styles directly, with no third-party CSS parser.
    for (const property of Array.from(style)) {
      const value = style.getPropertyValue(property);
      if (value.trim()) output.style.setProperty(property, value);
    }
  });
  copy.style.margin = "0";
  copy.style.width = `${rect.width}px`;
  copy.style.height = `${rect.height}px`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${rect.width}" height="${rect.height}" viewBox="0 0 ${rect.width} ${rect.height}"><foreignObject width="100%" height="100%">${new XMLSerializer().serializeToString(copy)}</foreignObject></svg>`;
  return { svg, width: rect.width, height: rect.height };
}

async function renderPdfPage(page: HTMLElement) {
  const { svg, width, height } = pdfPageSvg(page);
  const image = new Image();
  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error("PDF page rendering timed out. Your draft is safe.")),
      20000,
    );
    image.onload = () => {
      clearTimeout(timer);
      resolve();
    };
    image.onerror = () => {
      clearTimeout(timer);
      reject(new Error("Could not render the CRF print page. Your draft is safe."));
    };
    image.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
  });
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(width * 3);
  canvas.height = Math.ceil(height * 3);
  const context = canvas.getContext("2d");
  if (!context) throw new Error("This browser cannot generate PDF pages");
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas;
}

function scaleCanvas(source: HTMLCanvasElement, scale: number) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(source.width * scale));
  canvas.height = Math.max(1, Math.round(source.height * scale));
  const context = canvas.getContext("2d");
  if (!context) throw new Error("This browser cannot compress the CRF print pages");
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(source, 0, 0, canvas.width, canvas.height);
  return canvas;
}

/** Static print fields avoid browser-specific native control styles in PDF capture. */
export function preparePdfFields(source: Document, target: Document) {
  target.documentElement.style.backgroundColor = "#fff";
  target.body.style.backgroundColor = "#fff";
  const originals = source.querySelectorAll<HTMLInputElement>("input");
  const fields = target.querySelectorAll<HTMLInputElement>("input");
  if (originals.length !== fields.length) throw new Error("CRF print fields do not match the form");
  // Read all field geometry before replacing any field, keeping the A4 layout stable.
  const prepared = Array.from(fields).map((input, index) => {
    const original = originals[index]!;
    input.value = original.value;
    input.checked = original.checked;
    const style = target.defaultView!.getComputedStyle(input);
    const rect = input.getBoundingClientRect();
    const output = target.createElement("span");
    for (const property of Array.from(style)) {
      const value = style.getPropertyValue(property);
      if (value.trim()) output.style.setProperty(property, value);
    }
    const check = ["checkbox", "radio"].includes(input.type);
    output.style.display = "inline-flex";
    output.style.boxSizing = "border-box";
    if (rect.width > 0) output.style.width = `${rect.width}px`;
    if (rect.height > 0) output.style.height = `${rect.height}px`;
    output.style.color = "#111";
    output.style.setProperty("-webkit-text-fill-color", "#111");
    output.style.backgroundColor = "transparent";
    output.style.overflow = "hidden";
    output.style.whiteSpace = "pre-wrap";
    output.style.alignItems = "center";
    output.style.justifyContent = check || style.textAlign === "center" ? "center" : "flex-start";
    const placeholder = input.matches(".dep input, .off input, input.box") ? input.placeholder : "";
    output.textContent = check
      ? original.checked
        ? "✓"
        : input.closest(".yn")
          ? original.value
          : ""
      : original.value || placeholder;
    output.dataset["crfField"] = input.name;
    return { input, output };
  });
  prepared.forEach(({ input, output }) => input.replaceWith(output));
}
export function downloadFile(file: File) {
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = file.name;
  link.style.position = "fixed";
  link.style.left = "-10000px";
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
