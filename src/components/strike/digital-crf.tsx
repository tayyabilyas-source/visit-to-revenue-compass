import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import {
  CopyPlus,
  Download,
  Eye,
  FileCheck2,
  FileText,
  Plus,
  Printer,
  Upload,
  X,
  Archive,
  ArchiveRestore,
  Share2,
  MoreHorizontal,
  CircleCheck,
  Clock3,
} from "lucide-react";
import { toast } from "sonner";
import type { CrfDocument, DigitalCrf } from "../../domain/model";
import { crfUniqueId } from "../../domain/crf";
import { crfEmailDraft } from "./crf-sharing";
import { me, who } from "../../domain/rules";
import { readLocalCrfs, writeLocalCrfs } from "../../data/crf-local";
import { useStrike } from "./context";
import { EmptyState, Modal, SearchField, Segmented, TickBar } from "./ui";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "../ui/dropdown-menu";
import {
  downloadFile,
  formValues,
  generateCrfPdf,
  observeTemplate,
  prepareTemplate,
} from "./crf-template";

const status = (record: DigitalCrf) =>
  !record.savedAt
    ? "Draft"
    : record.documents.some((d) => d.category === "Signed CRF")
      ? "Completed"
      : "Awaiting signature";
const stamp = (value: string) =>
  new Date(value).toLocaleString("en-GB", {
    timeZone: "Asia/Karachi",
    dateStyle: "medium",
    timeStyle: "short",
  });
const shortId = (id: string) => "CRF-" + id.slice(4, 12).toUpperCase();

export function DigitalCrfLibrary({ archived = false }: { archived?: boolean }) {
  const navigate = useNavigate();
  const { db, repo, role, run } = useStrike();
  const shared = import.meta.env["VITE_SHARED_DEMO"] === "true";
  const [ready, setReady] = useState(shared);
  const [localError, setLocalError] = useState("");
  const [storageStatus, setStorageStatus] = useState("");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("All");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [sort, setSort] = useState("Newest updated");
  const [selected, setSelected] = useState<string | null>(null);
  const [upload, setUpload] = useState<DigitalCrf | null>(null);
  const [page, setPage] = useState(1);
  useEffect(() => {
    if (shared) return;
    let active = true;
    void readLocalCrfs()
      .then((records) => {
        if (!active) return;
        repo.replaceShared({ ...repo.snapshot(), crfs: repo.snapshot().crfs || records });
        setReady(true);
      })
      .catch(() => {
        if (active)
          setLocalError(
            "Browser storage is unavailable. Enable site storage and reload to keep your CRFs.",
          );
      });
    return () => {
      active = false;
    };
  }, [repo, shared]);
  useEffect(() => {
    if (!ready || shared) return;
    setStorageStatus("Saving to this browser…");
    void writeLocalCrfs(db.crfs || [])
      .then(() => setStorageStatus("Saved in this browser"))
      .catch(() => {
        setStorageStatus("Browser save failed — keep this page open and free storage space.");
      });
  }, [db.crfs, db, ready, shared]);
  const records = (db.crfs || []).filter((r) => role === "Admin" || r.owner === me(db, role).id);
  const scopedRecords = records.filter((r) => !!r.archivedAt === archived);
  const active = records.find((r) => r.id === selected);
  const list = scopedRecords
    .filter(
      (r) =>
        (filter === "All" || status(r) === filter) &&
        (!from || r.createdAt.slice(0, 10) >= from) &&
        (!to || r.createdAt.slice(0, 10) <= to) &&
        [r.title, r.id, r.values["account_no"], who(db, r.owner)]
          .join(" ")
          .toLowerCase()
          .includes(query.toLowerCase()),
    )
    .sort((a, b) =>
      sort === "Customer A–Z"
        ? a.title.localeCompare(b.title)
        : sort === "Oldest created"
          ? a.createdAt.localeCompare(b.createdAt)
          : b.updatedAt.localeCompare(a.updatedAt),
    );
  const pages = Math.max(1, Math.ceil(list.length / 12));
  const currentPage = Math.min(page, pages);
  const create = (reference?: string) =>
    run(() => {
      const id = repo.createCrf(role, reference);
      if (archived) {
        void navigate({ to: "/$page", params: { page: "crf" } });
        toast.success("New reference draft created in your active library");
      } else setSelected(id);
    });
  const shareFile = async (record: DigitalCrf, channel: "email" | "whatsapp") => {
    if (!record.generatedPdf) return;
    if (navigator.share && navigator.canShare?.({ files: [record.generatedPdf] })) {
      try {
        await navigator.share({
          files: [record.generatedPdf],
          title: shortId(record.id),
          text: record.title,
        });
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return;
        // Fall back to an attachment-containing email draft or the PDF itself.
      }
    }
    try {
      if (channel === "email") {
        downloadFile(
          await crfEmailDraft(record.generatedPdf, record.title, record.values["email"] || ""),
        );
        toast.success(
          "Email draft downloaded with the complete PDF attached. Open the .eml file in your mail app, check the recipient and send.",
          { duration: 12000 },
        );
      } else {
        downloadFile(record.generatedPdf);
        toast.info(
          "PDF downloaded. This browser cannot attach it to WhatsApp automatically. Open a chat, choose Attach → Document, and select the downloaded PDF.",
          {
            duration: 15000,
            action: {
              label: "Open WhatsApp",
              onClick: () => {
                window.open("https://web.whatsapp.com/", "_blank", "noopener,noreferrer");
              },
            },
          },
        );
      }
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError"))
        toast.error(
          error instanceof Error
            ? error.message
            : "Could not share the PDF. Download it and attach it manually.",
        );
    }
  };
  if (!ready)
    return (
      <section className="card">
        <p role={localError ? "alert" : "status"}>{localError || "Opening your CRF library…"}</p>
      </section>
    );
  return (
    <>
      <div className="crf-library-toolbar">
        <div>
          <h3>{archived ? "Your archived CRFs." : "Your forms, in one place."}</h3>
        </div>
        <div className="actions">
          <Link className="button" to="/$page" params={{ page: archived ? "crf" : "crf-archive" }}>
            {archived ? <ArchiveRestore size={16} /> : <Archive size={16} />}
            {archived ? "Active library" : "Archived CRFs"}
          </Link>
          <button className="primary" onClick={() => create()}>
            <Plus size={16} /> New CRF
          </button>
        </div>
      </div>
      {!shared && storageStatus.startsWith("Browser save failed") && (
        <p className="crf-storage-note" role="alert">
          {storageStatus}
        </p>
      )}
      <div className="crf-summary">
        {["All", "Draft", "Awaiting signature", "Completed"].map((label, index) => (
          <button
            className={`card stat-card ${["lavender", "mint", "sky", "mint"][index]}`}
            key={label}
            aria-pressed={filter === label}
            onClick={() => {
              setFilter(label);
              setPage(1);
            }}
          >
            <div className="stat-label">
              {label === "All" ? "All CRFs" : label}
              <span>
                {index === 3 ? (
                  <CircleCheck size={16} />
                ) : index === 2 ? (
                  <Clock3 size={16} />
                ) : (
                  <FileText size={16} />
                )}
              </span>
            </div>
            <div className="stat-value">
              {scopedRecords.filter((r) => label === "All" || status(r) === label).length}
            </div>
            <div className="stat-sub">{archived ? "Archived CRFs" : "Active library"}</div>
            <TickBar
              value={scopedRecords.filter((r) => label === "All" || status(r) === label).length}
              max={Math.max(scopedRecords.length, 1)}
              color={["lavender", "mint", "sky", "mint"][index]!}
            />
          </button>
        ))}
      </div>
      <section className="card crf-library">
        <div className="crf-filters">
          <SearchField
            value={query}
            onChange={(value) => {
              setQuery(value);
              setPage(1);
            }}
            placeholder="Search customer, CRF ID or account…"
          />
          <label className="field">
            <span>Created from</span>
            <input
              type="date"
              value={from}
              onChange={(e) => {
                setFrom(e.target.value);
                setPage(1);
              }}
            />
          </label>
          <label className="field">
            <span>Through</span>
            <input
              type="date"
              min={from}
              value={to}
              onChange={(e) => {
                setTo(e.target.value);
                setPage(1);
              }}
            />
          </label>
          <label className="field">
            <span>Sort</span>
            <select value={sort} onChange={(e) => setSort(e.target.value)}>
              {["Newest updated", "Oldest created", "Customer A–Z"].map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
          <button
            onClick={() => {
              setQuery("");
              setFilter("All");
              setFrom("");
              setTo("");
              setPage(1);
            }}
          >
            Reset
          </button>
        </div>
        {list.length === 0 ? (
          <EmptyState
            title="No CRFs found"
            description="Create your first Digital CRF or change the filters."
          />
        ) : (
          <div className="crf-record-grid">
            {list.slice((currentPage - 1) * 12, currentPage * 12).map((record) => (
              <CrfRecordCard
                key={record.id}
                record={record}
                owner={who(db, record.owner)}
                onView={() => setSelected(record.id)}
                onReference={() => create(record.id)}
                onSource={() => setSelected(record.reference!)}
                onUpload={() => setUpload(record)}
                onArchive={() => {
                  run(() => {
                    repo.archiveCrf(role, record.id, !record.archivedAt);
                    return record.archivedAt ? "CRF archived" : "CRF restored to active library";
                  });
                }}
                onEmail={() => void shareFile(record, "email")}
                onWhatsapp={() => void shareFile(record, "whatsapp")}
              />
            ))}
          </div>
        )}
        <div className="crf-pagination">
          <span>
            {list.length} records · Page {currentPage} of {pages}
          </span>
          <button disabled={currentPage <= 1} onClick={() => setPage(currentPage - 1)}>
            Previous
          </button>
          <button disabled={currentPage >= pages} onClick={() => setPage(currentPage + 1)}>
            Next
          </button>
        </div>
      </section>
      {active && (
        <CrfEditor
          key={active.id}
          record={active}
          onClose={() => setSelected(null)}
          onReference={() => create(active.id)}
          onEmail={() => void shareFile(active, "email")}
          onWhatsapp={() => void shareFile(active, "whatsapp")}
          onUpload={() => setUpload(active)}
          onArchive={() => {
            if (
              run(() => {
                repo.archiveCrf(role, active.id, !active.archivedAt);
                return active.archivedAt ? "CRF archived" : "CRF restored to active library";
              })
            )
              setSelected(null);
          }}
        />
      )}
      {upload && (
        <CrfDocuments
          record={records.find((r) => r.id === upload.id)!}
          onClose={() => setUpload(null)}
        />
      )}
    </>
  );
}

export function CrfRecordCard({
  record,
  owner,
  onView,
  onReference,
  onSource,
  onUpload,
  onArchive,
  onEmail,
  onWhatsapp,
}: {
  record: DigitalCrf;
  owner: string;
  onView: () => void;
  onReference: () => void;
  onSource: () => void;
  onUpload: () => void;
  onArchive: () => void;
  onEmail: () => void;
  onWhatsapp: () => void;
}) {
  const state = status(record);
  const print = () => {
    if (!record.generatedPdf) return;
    const url = URL.createObjectURL(record.generatedPdf);
    window.open(url, "_blank", "noopener,noreferrer");
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  };
  return (
    <article className="crf-record">
      <div className="crf-card-header">
        <span className="crf-card-avatar">
          <FileText size={21} />
        </span>
        <div className="crf-card-identity">
          <h3>{record.title}</h3>
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              className="icon-button crf-more"
              aria-label={`More actions for ${record.title}`}
            >
              <MoreHorizontal size={19} />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent className="strike-dropdown crf-actions-menu" align="end">
            <DropdownMenuItem onSelect={onReference}>
              <CopyPlus size={15} /> New from reference
            </DropdownMenuItem>
            {record.reference && (
              <DropdownMenuItem onSelect={onSource}>
                <Eye size={15} /> View source CRF
              </DropdownMenuItem>
            )}
            <DropdownMenuItem disabled={!record.savedAt || !!record.archivedAt} onSelect={onUpload}>
              <Upload size={15} /> Upload / documents ({record.documents.length})
            </DropdownMenuItem>
            <DropdownMenuItem disabled={!record.generatedPdf} onSelect={print}>
              <Printer size={15} /> Print PDF
            </DropdownMenuItem>
            <DropdownMenuItem
              disabled={!record.generatedPdf}
              onSelect={() => record.generatedPdf && downloadFile(record.generatedPdf)}
            >
              <Download size={15} /> Download PDF
            </DropdownMenuItem>
            <DropdownMenuItem
              disabled={!record.archivedAt && state === "Awaiting signature"}
              onSelect={onArchive}
            >
              {record.archivedAt ? <ArchiveRestore size={15} /> : <Archive size={15} />}
              {record.archivedAt ? "Unarchive" : "Archive"}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <div className="crf-card-meta">
          <span className="crf-id" title={record.id}>
            {shortId(record.id)}
          </span>
          <span className={`crf-card-state state-${state.split(" ")[0]}`}>
            {record.archivedAt ? "Archived · " : ""}
            {state}
          </span>
        </div>
        <small className="crf-card-owner">
          {owner} · {stamp(record.updatedAt)}
        </small>
      </div>
      <div className="crf-document-progress">
        <span>
          <FileText size={14} /> System PDF{" "}
          {record.generatedPdf ? (
            <CircleCheck size={13} className="crf-pdf-ready" aria-label="Available" />
          ) : (
            <Clock3 size={13} className="crf-pdf-pending" aria-label="Not yet generated" />
          )}
        </span>
        <span>
          <FileText size={14} /> Signed PDF{" "}
          {state === "Completed" ? (
            <CircleCheck size={13} className="crf-pdf-ready" aria-label="Uploaded" />
          ) : (
            <Clock3 size={13} className="crf-pdf-pending" aria-label="Awaiting upload" />
          )}
        </span>
      </div>
      <div className="crf-record-actions">
        <button className="primary crf-view-cta" onClick={onView}>
          <Eye size={15} /> View
        </button>
        {record.generatedPdf ? (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button title="Share CRF PDF">
                <Share2 size={15} /> Share
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent className="strike-dropdown" align="end">
              <DropdownMenuItem onSelect={onEmail}>
                <img className="crf-menu-icon" src="/mail.png" alt="" /> Email PDF
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={onWhatsapp}>
                <img className="crf-menu-icon" src="/mobile.png" alt="" /> WhatsApp PDF
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        ) : (
          <button
            disabled
            title="Save this draft to create a shareable PDF"
            aria-label="Share"
            aria-description="Save this draft to create a shareable PDF"
          >
            <Share2 size={15} /> Share
          </button>
        )}
      </div>
    </article>
  );
}

function CrfShareButtons({ onEmail, onWhatsapp }: { onEmail: () => void; onWhatsapp: () => void }) {
  return (
    <>
      <button
        type="button"
        className="crf-share-icon"
        onClick={onEmail}
        aria-label="Email CRF PDF"
        title="Email CRF PDF"
      >
        <img src="/mail.png" alt="" />
      </button>
      <button
        type="button"
        className="crf-share-icon"
        onClick={onWhatsapp}
        aria-label="Share CRF PDF on WhatsApp"
        title="Share CRF PDF on WhatsApp"
      >
        <img src="/mobile.png" alt="" />
      </button>
    </>
  );
}

function CrfEditor({
  record,
  onClose,
  onReference,
  onEmail,
  onWhatsapp,
  onUpload,
  onArchive,
}: {
  record: DigitalCrf;
  onClose: () => void;
  onReference: () => void;
  onEmail: () => void;
  onWhatsapp: () => void;
  onUpload: () => void;
  onArchive: () => void;
}) {
  const { repo, role, run } = useStrike();
  const frame = useRef<HTMLIFrameElement>(null);
  const cleanup = useRef<(() => void) | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState(record.savedAt ? "Saved PDF" : "Form");
  const [pdfUrl, setPdfUrl] = useState("");
  useEffect(() => {
    if (!record.generatedPdf) return;
    const url = URL.createObjectURL(record.generatedPdf);
    setPdfUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [record.generatedPdf]);
  useEffect(() => () => cleanup.current?.(), []);
  const save = async () => {
    const doc = frame.current?.contentDocument;
    if (!doc || !loaded || busy || record.archivedAt) return;
    for (const input of doc.querySelectorAll<HTMLInputElement>("input")) {
      if (!input.checkValidity()) {
        input.scrollIntoView({ block: "center" });
        input.reportValidity();
        toast.error("Check " + input.name.replaceAll("_", " "));
        return;
      }
    }
    setBusy(true);
    doc.querySelectorAll<HTMLInputElement>("input").forEach((input) => {
      input.disabled = true;
    });
    try {
      const values = formValues(doc);
      const pdf = await generateCrfPdf(doc, record.id);
      const saved = run(() => {
        repo.saveCrf(role, record.id, values, pdf);
        return "CRF saved and locked. Share the PDF for customer signature.";
      });
      if (saved) setTab("Saved PDF");
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "PDF generation failed. Your draft is safe; retry saving.",
      );
    } finally {
      setBusy(false);
      if (!repo.snapshot().crfs?.find((r) => r.id === record.id)?.savedAt)
        doc.querySelectorAll<HTMLInputElement>("input").forEach((input) => {
          input.disabled = false;
        });
    }
  };
  return (
    <div className="crf-editor" role="dialog" aria-modal="true" aria-label="Digital CRF editor">
      <header className="crf-editor-header">
        <button
          className="icon-button crf-close"
          disabled={busy}
          aria-label="Close CRF"
          onClick={onClose}
        >
          <X size={20} />
        </button>
        <div>
          <h2>{record.title}</h2>
          <small>
            {shortId(record.id)} ·{" "}
            {busy
              ? "Generating PDF…"
              : record.savedAt
                ? "Saved & locked"
                : "Draft autosaved · " + stamp(record.updatedAt)}
          </small>
        </div>
        <div className="actions">
          {(record.archivedAt || status(record) !== "Awaiting signature") && (
            <button disabled={busy} onClick={onArchive}>
              {record.archivedAt ? <ArchiveRestore size={15} /> : <Archive size={15} />}
              {record.archivedAt ? "Unarchive" : "Archive"}
            </button>
          )}
          {record.savedAt ? (
            <>
              <button onClick={onReference}>
                <CopyPlus size={15} /> New from reference
              </button>
              <button onClick={onUpload} disabled={!!record.archivedAt}>
                <Upload size={15} /> Documents
              </button>
              <CrfShareButtons onEmail={onEmail} onWhatsapp={onWhatsapp} />
              <button className="primary" onClick={() => downloadFile(record.generatedPdf!)}>
                <Download size={15} /> Download PDF
              </button>
            </>
          ) : record.archivedAt ? (
            <button onClick={onReference}>
              <CopyPlus size={15} /> New from reference
            </button>
          ) : (
            <button className="primary" disabled={!loaded || busy} onClick={() => void save()}>
              {busy ? "Preparing PDF…" : "Save & lock CRF"}
            </button>
          )}
        </div>
      </header>
      <div className="crf-editor-info">
        <p>
          {record.archivedAt
            ? "Archived CRF. Unarchive to return it to your active library."
            : record.savedAt
              ? "This saved form is read-only. Create a new CRF from its reference to make corrections."
              : "Enter customer details. Changes save as a draft automatically. Saving creates an immutable PDF; use your browser’s PDF print option after saving."}
        </p>
        {record.savedAt && (
          <Segmented options={["Saved PDF", "Form"]} value={tab} onChange={setTab} />
        )}
      </div>
      {record.savedAt && tab === "Saved PDF" ? (
        <div className="crf-pdf-area">
          <div className="actions">
            <button
              onClick={() => {
                const win = window.open(pdfUrl, "_blank");
                if (!win) toast.error("Allow popups to open the PDF for printing");
              }}
            >
              <Printer size={15} /> Open PDF / Print
            </button>
            <span className="muted">
              Use the PDF viewer’s Print button. On mobile, download and open the PDF.
            </span>
          </div>
          <object data={pdfUrl} type="application/pdf" className="crf-pdf-viewer">
            <p>
              <button onClick={() => downloadFile(record.generatedPdf!)}>
                Download PDF to view or print
              </button>
            </p>
          </object>
        </div>
      ) : (
        <iframe
          ref={frame}
          className="crf-form-frame"
          title="Customer registration form"
          src="/Digital%20CRF.html"
          onLoad={() => {
            const doc = frame.current?.contentDocument;
            if (!doc) return;
            cleanup.current?.();
            prepareTemplate(doc, record, !!record.savedAt || !!record.archivedAt);
            cleanup.current =
              record.savedAt || record.archivedAt
                ? null
                : observeTemplate(doc, (values) => {
                    run(() => repo.updateCrf(role, record.id, values));
                  });
            setLoaded(true);
          }}
        />
      )}
    </div>
  );
}

function CrfDocuments({ record, onClose }: { record: DigitalCrf; onClose: () => void }) {
  const { repo, role, run } = useStrike();
  const [category, setCategory] = useState<CrfDocument["category"]>("Signed CRF");
  const [name, setName] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const signed = record.documents.some((d) => d.category === "Signed CRF");
  const add = async () => {
    if (!file) {
      toast.error("Choose a document");
      return;
    }
    if (category === "Signed CRF" && !confirmed) {
      toast.error("Confirm this is the customer-signed copy of this CRF");
      return;
    }
    if (category === "Other" && !name.trim()) {
      toast.error("Enter the document name");
      return;
    }
    setBusy(true);
    try {
      if (file.type === "application/pdf" && (await file.slice(0, 5).text()) !== "%PDF-")
        throw new Error("Choose a valid PDF file");
      if (
        run(() => {
          repo.addCrfDocument(role, record.id, {
            id: crfUniqueId(),
            category,
            name: category === "Other" ? name.trim() : category,
            file,
            addedAt: new Date().toISOString(),
          });
          return category === "Signed CRF"
            ? "Signed PDF attached. CRF completed."
            : "Document attached";
        })
      ) {
        setFile(null);
        setName("");
        setConfirmed(false);
        if (input.current) input.current.value = "";
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not upload document");
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal
      title={`Documents · ${shortId(record.id)}`}
      onClose={onClose}
      description="Keep the system PDF, signed copy and supporting documents together."
    >
      <div className="crf-documents">
        <div className="crf-document-row">
          <FileText size={18} />
          <div>
            <strong>System-generated CRF</strong>
            <small>Locked · {stamp(record.savedAt!)}</small>
          </div>
          <button onClick={() => downloadFile(record.generatedPdf!)}>
            <Download size={14} /> PDF
          </button>
        </div>
        {record.documents.map((doc) => (
          <div className="crf-document-row" key={doc.id}>
            <FileCheck2 size={18} />
            <div>
              <strong>{doc.name}</strong>
              <small>
                {doc.file.name} · {stamp(doc.addedAt)}
              </small>
            </div>
            <button onClick={() => downloadFile(doc.file)}>
              <Download size={14} /> Open / save
            </button>
          </div>
        ))}
        {!signed && (
          <p className="crf-storage-note">
            Awaiting the customer-signed PDF. Upload it to mark this CRF Completed.
          </p>
        )}
        <div className="crf-upload-form">
          <label className="field">
            <span>Document type</span>
            <select
              value={category}
              onChange={(e) => {
                setCategory(e.target.value as CrfDocument["category"]);
                setFile(null);
                setConfirmed(false);
                if (input.current) input.current.value = "";
              }}
            >
              {(["Signed CRF", "Undertaking", "NTN", "IBAN Details", "Other"] as const).map((c) => (
                <option key={c} disabled={c === "Signed CRF" && signed}>
                  {c}
                </option>
              ))}
            </select>
          </label>
          {category === "Other" && (
            <label className="field">
              <span>Document name *</span>
              <input required value={name} onChange={(e) => setName(e.target.value)} />
            </label>
          )}
          <label className="field">
            <span>
              {category === "Signed CRF" ? "Customer-signed PDF" : "PDF, JPG or PNG"} · up to 2 MB
            </span>
            <input
              ref={input}
              type="file"
              required
              accept={
                category === "Signed CRF"
                  ? "application/pdf"
                  : "application/pdf,image/jpeg,image/png"
              }
              onChange={(e) => setFile(e.target.files?.[0] || null)}
            />
          </label>
          {category === "Signed CRF" && (
            <label className="crf-confirm">
              <input
                type="checkbox"
                required
                checked={confirmed}
                onChange={(e) => setConfirmed(e.target.checked)}
              />{" "}
              I confirm this is the signed copy of {shortId(record.id)} returned by this customer.
            </label>
          )}
          <button
            className="primary"
            disabled={busy || (category === "Signed CRF" && signed)}
            type="button"
            onClick={() => void add()}
          >
            <Upload size={15} /> {busy ? "Attaching…" : "Save document"}
          </button>
        </div>
      </div>
    </Modal>
  );
}
