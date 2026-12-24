# Digital CRF

Open **Digital CRF** from the document icon in the top navbar or the sidebar (`/crf`).

1. Choose **New CRF** and fill the supplied Customer Registration Form. Every input saves its current value as a draft. Close and reopen a draft to continue.
2. **Save & lock CRF** validates the required customer/contact fields and entered field formats, creates an A4 PDF from `public/Digital CRF.html`, and freezes the form values. The original template is retained for printing; its editor adapts to mobile screens.
3. Open or download the saved PDF to print. The **Mail** and **WhatsApp** icons appear directly on saved CRFs and the form toolbar. On browsers that support native file sharing, select the intended app in the device share sheet to attach the complete PDF. Desktop email fallback downloads an editable `.eml` mail draft with the full PDF already attached; open it in a compatible mail application, check the recipient and send. Desktop WhatsApp fallback downloads the PDF and offers to open WhatsApp Web; attach the downloaded PDF to the chosen chat. WhatsApp browser links cannot attach local binary files. No message is sent automatically.
4. Use **New from reference** for corrections. This creates a new ID with copied field values, without copying the previous PDF, signature or documents. The original remains locked.
5. Under **Documents**, upload the customer-signed PDF and confirm that it belongs to this CRF. This marks the CRF **Completed**. The system PDF and signed PDF stay attached as separate files. The application records this confirmation; it does not verify handwriting or digital signatures.
6. Attach Undertaking, NTN, IBAN Details and other named documents. Supported uploads: PDF/JPG/PNG, maximum 2 MB per file, matching the existing shared file API limit. A signed CRF must be PDF. Saved documents are retained and cannot overwrite the locked form.

The library includes status, customer/ID/account search, creation dates, sorting and pagination. Users see their own forms; Admin can see the full library.

Cards have a compact lavender header with customer, CRF ID, status and owner/date, followed by system/signed PDF availability and primary **View** and **Share** actions. Share is disabled until a draft is saved. The three-dot menu contains **New from reference**, **View source CRF** when applicable, **Upload / documents**, **Print PDF**, **Download PDF**, and **Archive / Unarchive**. Drafts and completed forms can be archived; awaiting-signature forms stay active. **Archived CRFs** opens `/crf-archive`. Archived drafts are read-only until restored. Archiving retains all values, PDFs and documents.

## Storage and deployment

- With `VITE_SHARED_DEMO=true`, the existing Netlify Functions `/api/demo` connection stores CRF records in the workspace JSON and uploads PDFs/documents through the existing shared file transport. No database schema change or migration is needed. The global shared-save indicator reports pending saves or connection failures.
- Without shared mode, CRFs and files persist in this browser's IndexedDB. They are not shared across devices; clearing site data removes them. The library explicitly shows the current local save state.
- Deploy using the existing Netlify build (`npm run build:static`) with the shared demo environment enabled and server `DATABASE_URL` configured. The supplied HTML template must ship with the public assets.
- HTTPS is required for native browser file sharing. Local HTTP preview still supports download and compose actions.

PDF rendering dependencies are loaded only when saving a CRF. Browser PDF viewers provide print controls; on mobile, downloading and opening the PDF may be needed.
