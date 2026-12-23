# Strike frontend implementation

The source prototype is retained in `docs/reference/prototype.html`. Its sample data was copied into `src/data/sample.json`; the original standalone XLSX exporter is retained unchanged in `src/domain/workbook.ts`.

## Delivered

- React / TanStack file-based routes, repository with optional shared Supabase demo persistence, role-based demo sign-in and page access, shared filters, account aliases, and navigation.
- Shared cards, tick bars, status tags, paginated tables, filters, dialogs, detail panels, empty states, and toasts.
- Dashboard and drill-downs, visit planner calendar and list, visit forms and outcomes, daily hierarchy report with Excel export, and attendance.
- Lead filters and priorities, table and board, rich detail tabs, stage changes, frozen winning potential, accounts, follow-ups, correspondence, evidence, reassignment, archiving, and archived references.
- Six-month acquisition reporting and CSV export, product revenue imports, customer revenue, and sales movement.
- User hierarchy, customers, Strike Leads, STRIKE Activities, import previews and issues, settings, migration preview, and guide.
- Urbanist font bundled locally, pill navigation, rounded cards, lavender / sky / mint treatments, responsive drawer, internally scrolling tables, keyboard-focus styles, accessible dialogs, and reduced-motion support.

## Verification

For Netlify hosting, `npm run build:static` builds a TanStack SPA shell into `dist/client`, omits Nitro, and includes API/SPA redirects. `netlify.toml` also deploys the shared-data function from `netlify/functions`. Configure the server-only `DATABASE_URL` in Netlify with Functions scope; see [NETLIFY.md](NETLIFY.md). Shared persistence is enabled by `VITE_SHARED_DEMO=true`: repository changes and evidence files survive refresh and appear on other devices. Unrelated concurrent edits merge transactionally; conflicting changes remain visible and unsaved until resolved. The normal `npm run build` retains the existing Lovable/server build. A manual upload of only static files cannot provide shared persistence.

The expanded Add Lead form captures customer type/name, multiple contacts and roles, address/area/region/zone/branch, referral and parent/account codes, product potential and committed revenue, opportunity type/timeline, competitor and cross-selling. Values persist through the in-memory repository and appear in lead details. Existing lead/stage/account validations remain active. New records and subsequent changes use the current Pakistan date/time for audit dates; legacy records are not assigned invented timestamps.

The lead analytics summary starts with Total Won, counting Won leads within the current scope, alongside Total TPR and Total TCR. Visit Planner opens in the current Monday–Sunday week for every role; HOD's personal planner has the same default. Saving a plan selects the week containing its visit date, and Day / Week / Month pressed states follow the actual applied dates.

Admin Settings → Operating rules has Set visit targets. Admin can apply an integer daily physical visit target from 0–100 to one active target-eligible user or all active target-eligible users. The all-users action also sets the default for newly added users. Existing target calculations continue to account for working days, holidays, absences, target start dates and eligibility. Other roles cannot change these settings through the UI. Per-user changes leave other users and the default unchanged. Targets and settings persist with the shared demo.

Manager dashboard actions are Add Visit Plan followed by Add Lead, aligned with the heading at phone widths. Mobile filter toggles display only the icon. Daily Visit Report can filter All / Planned / Unplanned; the same selection drives on-screen metrics and Excel export, while visit targets retain their existing definition.

Admin and HOD dashboards have Visits / Leads pills beside “Your team, at a glance.” Visits is the default. HOD sees only Target, Completed, TPR and TCR on the main dashboard, covering all permitted staff by default. Its personal Visit Planner has the planned completed, unplanned completed, missed planned and total planned cards and shows only HOD-owned visits. Personal planner filters are independent of company dashboard filters, and new HOD plans are assigned to HOD. Revenue uses unique customers from completed physical visits under the applied date, hierarchy and person filters. Repeated visits across dates or activity types do not multiply the total revenue. The Leads view provides full sales-lead reporting, filtering and browsing. Admin also has Add Lead in the dashboard heading actions.

Quick ranges include the full previous calendar month, with correct year/leap-year boundaries. Visit Overview uses a single Target versus Completed chart with Bar / Line pills. The line view has visible dots and a dashed target series. Both styles use the same applied filters and include nonworking days; Planned is not a comparison option. Team Coverage expands only region → zone → individual users. Each row has target, completed and a proportional completion ring instead of a chevron. Rings show the actual percentage with red below 50%, amber from 50%, blue from 80% and green at 100% or higher; a missing target is neutral. Fill is capped at 100% while the label retains overachievement. Parent totals are calculated from scoped visit records to preserve customer/date deduplication. Staff can be assigned a Region in User Hierarchy; existing staff without one are grouped by their area and clearly labeled “Area.” The separate Expected visit revenue block is removed. HOD is the displayed role name in sign-in, navigation, account, user controls and report names.

Dashboard and lead page headers and section gaps are compacted. Customer-type, visit-type and lead-status breakdowns use smaller donuts alongside their legends, retaining every status and its count/percentage without a fixed card height.

Admin Sales Leads includes TPR/TCR totals, latest recorded lead/activity times, conversion/response/churn measures, average/minimum/maximum won potential, and table/chart panels for activities, pipeline stages, opportunity types, and products. Hierarchy filters use actual staff records. Region and opportunity fields use captured lead metadata. Legacy records without dates remain visible and display Not Available for timing measures. Conversion and churn use Won/Lost counts and TPR against total scoped leads/TPR; response uses recorded correspondence. Opportunity-aging figures use recorded creation dates only.

HOD, Manager and Sales Agent also receive the lead-report panels and complete Add Lead form, with role scope applied to both lead and visit figures and filter choices. HOD retains company reporting scope and has Add Lead on the dashboard.

Add Lead opens across the entire viewport with a responsive form and scrollable content between its header and save action. Escape and outside clicks do not dismiss it; cancellation uses the red cross. A successful Save Lead still closes the form. Existing Edit/Update dialogs retain their normal dismissal behavior.

Customer and lead references link to dedicated detail routes in planner lists, visit popups/details, activity drilldowns, customer lists and revenue reports. Visit details include View Lead links when a customer or account is associated with a readable sales lead. Customer details include linked leads; lead details include the customer and clickable visit records. Links and direct detail URLs respect role ownership. Unlinked or restricted records do not receive fabricated destinations.

The sales-agent dashboard replaces Team Coverage with an activity summary supporting Table/Chart views and count drill-downs. Counts use completed physical visits under the common filters. TPR is Total Potential Revenue; TCR is Expected/Committed Revenue, as confirmed by the user. Revenue counts unique customers once per activity type. Customer-type and visit-type donut charts use those filtered visits. The lead-status donut lists every configured stage, including zero counts, with counts and percentages; its date basis is next follow-up, falling back to won date and then close date. Archived leads are excluded from that chart. The dedicated lead detail URL retains its details on the left and a compact Table/Board lead browser on the right, stacking vertically on smaller screens. Sales agents also have Add Lead before Add Visit Plan on the dashboard.

Filters start collapsed, with Yesterday / Today / This Week / This Month on the left and their toggle on the right. This Week covers Monday through Sunday. Acquisition translates quick ranges into the winning month because it is a monthly report. Sidebar scrolling remains available without a visible scrollbar. The desktop header contains role selection and the fixed date/time; the redundant desktop sidebar control and Sample workspace pill are removed. Dark mode includes corrected navigation contrast and colored stat-card backgrounds.

The latest UI polish removes the dashboard subtitle and top-navigation Setup menu, highlights the applied quick date range in black/white, and keeps the mobile drawer trigger hidden at desktop widths. Activity captions use a full-width block to avoid the Tailwind `table-caption` display utility. Lead actions sit in a top toolbar with a red close button on the left; Edit, Attach Evidence, and Archive use accessible icon-only buttons.

The automated suite covers the specified fresh-data visit and lead figures for all five roles over 09–15 December 2026, domain validations, repository mutations, all-role page access, form interactions, calendar ranges, dialog dismissal, sidebar controls, themes, and separate lead detail navigation.

`npx tsc --noEmit`: passes. Production build passes. Lint retains non-blocking React fast-refresh / effect-dependency warnings.

A browser was unavailable in this session. Actual 390px rendering, screenshots, full keyboard navigation, and rendered contrast have **not** been browser-verified. The responsive and accessibility implementation is present; DOM interaction tests do not prove visual layout.

## Prototype conflicts and limitations retained

- The later UI update adds a compact sign-in page, collapsible desktop sidebar and mobile drawer, persistent light/dark preference, View/Edit/Update row actions, dedicated `/lead/:leadId` pages, and an Unplanned Visit header action for eligible reps.
- Following the design correction, the sidebar sits outside the original rounded main box. The centered top navigation and original card/calendar grids are restored; the replacement hourly matrix is removed.
- The later salesperson restriction overrides the prototype's archived-record exception: salespeople can read only leads they own, including when opening a detail URL directly. Managers and other roles retain their existing scope.

- Account suffixes accept uppercase letters and digits, not only three numeric digits.
- Non-admin absence creation permits today; editing today and past dates is locked. This differs from the task's blanket prohibition on today.
- The app uses the current Asia/Karachi date/time and refreshes its clock while open. Tests freeze the original 15-Dec-26, 15:30 PKT fixture to retain reproducible sample-data expectations. Same-day plans are supported and default to today; after saving, the owner can immediately record Completed or Could Not Complete. Future-date cutoff rules, owner-only reporting, Admin past-date corrections and duplicate protection remain in force. Future plans show a disabled Update Status action with the visit-date requirement. Past-date plan creation and future-dated outcomes are rejected.
- Source upload previews CSV only. The prototype labels the action CSV / XLSX but explicitly requires a connected app for XLSX conversion. Source import confirmation records preview counts, not production data ingestion.
- Folder scanning, geolocation, and STRIKE migration use the prototype's sample simulation. Shared demo storage now uses a Netlify Function and Supabase PostgreSQL. Real authentication and database-enforced role permissions remain outside the requested demo scope.
- The original Excel export uses its original colors, independent of the new UI palette.
