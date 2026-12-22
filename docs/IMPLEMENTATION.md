# Strike frontend implementation

The source prototype is retained in `docs/reference/prototype.html`. Its sample data was copied into `src/data/sample.json`; the original standalone XLSX exporter is retained unchanged in `src/domain/workbook.ts`.

## Delivered

- React / TanStack file-based routes, in-memory repository, role-based sign-in and page access, shared filters, account aliases, and navigation.
- Shared cards, tick bars, status tags, paginated tables, filters, dialogs, detail panels, empty states, and toasts.
- Dashboard and drill-downs, visit planner calendar and list, visit forms and outcomes, daily hierarchy report with Excel export, and attendance.
- Lead filters and priorities, table and board, rich detail tabs, stage changes, frozen winning potential, accounts, follow-ups, correspondence, evidence, reassignment, archiving, and archived references.
- Six-month acquisition reporting and CSV export, product revenue imports, customer revenue, and sales movement.
- User hierarchy, customers, Strike Leads, STRIKE Activities, import previews and issues, settings, migration preview, and guide.
- Urbanist font bundled locally, pill navigation, rounded cards, lavender / sky / mint treatments, responsive drawer, internally scrolling tables, keyboard-focus styles, accessible dialogs, and reduced-motion support.

## Verification

The expanded Add Lead form captures customer type/name, multiple contacts and roles, address/area/region/zone/branch, referral and parent/account codes, product potential and committed revenue, opportunity type/timeline, competitor and cross-selling. Values persist through the in-memory repository and appear in lead details. Existing lead/stage/account validations remain active. New records and subsequent changes use the fixed prototype clock for audit dates; legacy records are not assigned invented timestamps.

Manager dashboard actions are Add Visit Plan followed by Add Lead, aligned with the heading at phone widths. Mobile filter toggles display only the icon. Daily Visit Report can filter All / Planned / Unplanned; the same selection drives on-screen metrics and Excel export, while visit targets retain their existing definition.

Admin Sales Leads includes TPR/TCR totals, latest recorded lead/activity times, conversion/response/churn measures, average/minimum/maximum won potential, and table/chart panels for activities, pipeline stages, opportunity types, and products. Hierarchy filters use actual staff records. Region and opportunity fields use captured lead metadata. Legacy records without dates remain visible and display Not Available for timing measures. Conversion and churn use Won/Lost counts and TPR against total scoped leads/TPR; response uses recorded correspondence. Opportunity-aging figures use recorded creation dates only.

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
- The fixed clock remains 15-Dec-26, 15:30 PKT, including the fixed Monday–Sunday lead-priority window.
- Source upload previews CSV only. The prototype labels the action CSV / XLSX but explicitly requires a connected app for XLSX conversion. Source import confirmation records preview counts, not production data ingestion.
- Folder scanning, geolocation, and STRIKE migration use the prototype's local sample simulation. No backend, real authentication, external connector, or durable storage was added.
- The original Excel export uses its original colors, independent of the new UI palette.
