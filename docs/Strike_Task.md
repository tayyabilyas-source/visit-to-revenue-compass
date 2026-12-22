# TASK: Build the Strike web app (frontend)

## Agent instructions

You are a senior solution architect and design engineer. Build **Strike**, an M&P sales web app:

- **Module A:** Visit Planner and visit reports
- **Module B:** Sales Leads, follow-ups and lead reports

Attached: `prototype.html` and 5 reference images.

Do the tasks **in order**. After each one, stop, report what you built, and wait for "next".

## Standing rules (apply to every task)

**Source of truth**
- `prototype.html` holds the business logic, validations, messages, permissions, labels and sample data.
- If this file and `prototype.html` disagree, the prototype wins. Report the conflict.
- Port the logic exactly. Do not simplify, improve, rename or invent rules, fields, statuses or features.
- If something looks like a bug, keep it and list it. Do not fix it.
- Reference images supply the **look only**. Never copy their content, brand names or features.

**Tech**
- React, TypeScript, Tailwind, shadcn/ui, Recharts, lucide-react.
- Frontend only: no Supabase, backend or real auth. State in memory; reload resets.
- Business rules live in `/src/domain` as pure functions with Vitest tests. Components never re-implement a rule.
- Data access goes through one repository layer so a real API can replace it later.
- Fixed clock: today = 2026-12-15, now = 15:30 PKT. Never use the system date.
- Currency PKR, en-US number grouping, max 2 decimals. Dates as `15-Dec-26`.

**Design system**
- Font: Urbanist. Large light-weight numbers, medium headings.
- Canvas `#ECEDEF`, shell `#F7F7F8`, cards `#FFFFFF`, ink `#111214`, muted `#6B7280`.
- Accents: lavender `#DCD6FF` / `#7C6CF2`, sky `#93C5F8`, blue `#3B82F6`, mint `#7DF9A0` (fills only), amber `#F5A623`, pink `#EC4899`, red `#E5484D`.
- Status text: success `#0F7A43`, danger `#B4232A`, always with a label or icon.
- Radius: shell 28px, cards 20px, controls pill-shaped. Very soft shadows, almost no borders.
- Black pill for the active nav item and primary action.
- Segmented tick progress bars, diagonal-hatch chart areas, soft gradient event cards, round icon buttons, avatar initials.
- Motion 150–250ms, respect reduced motion. Keyboard accessible with visible focus.
- Desktop first, fully usable at 390px (nav becomes a drawer, tables scroll inside their card).

---

## Task 1: Foundation and domain logic

- [ ] Read `prototype.html` completely before writing code.
- [ ] Shared components: AppShell, pill top nav, PageHeader, StatCard, TickBar, StatusTag, DataTable (10/25/50/100/200 rows), FilterBar, Modal, DetailPanel, EmptyState, Toast.
- [ ] Copy sample data verbatim: staff, customers, leads, visit seeding, absences, revenue actuals, movement data, STRIKE log, config and all lists.
- [ ] Port to `/src/domain`: team, allowed, permissions, lead read/write/refer, visit window, cancel/report rules, target start date, visit metrics, lead due rules, similar-name match.
- [ ] Sign-in with role picker (Admin, National, Manager, Salesperson, Coordinator), prefilled sample email and password.
- [ ] Nav: Dashboard, Daily Visit Report, Visit Planner, Sales Leads, Acquisition Revenue, Revenue. Setup menu: Team Attendance, User Hierarchy, Customers, Strike Leads, Sales Movement, Imports & Issues, Settings, Guide.

**Permissions**
- Manager sees own reporting team (recursive). Salesperson sees self. Others see all.
- Users and Settings: Admin only. Attendance: Admin, National, Manager. Imports: Admin, Coordinator.
- Changing role resets filters and redirects if the page is not permitted.
- Header button: Sales Leads shows "+ Add Lead" (hidden for Coordinator). Daily Visit Report and Acquisition show none. Other pages show "+ Add Visit Plan".

**Done when:** the shell works for all 5 roles and tests pass.

## Task 2: Visit Planner

Style: `Visitplanner_page_with_calender.webp`

- [ ] Left rail: mini calendar (selected week as black pill), Create card (Visit Plan, Unplanned Visit), completed vs planned tick bar.
- [ ] Calendar | List toggle. Calendar has Day/Week/Month, gradient event cards (Planned lavender, Completed mint, Not Completed amber, Cancelled grey hatch) and a dark popover with permitted actions.
- [ ] List columns: Actions, Visit, Person, Customer, Type & Purpose, Status, Remarks. Non-completed first, then date and time.
- [ ] The calendar is a new view of the same data. Its visible range drives From/Through. Clicking a future date may prefill it; all validations still apply.
- [ ] Filters: From, Through, Area, Branch, Designation, Person, Yesterday/Today/This Month, search. Max range one year.
- [ ] On page entry: today to today, person = me if I am a rep. Filters are shared with report pages.

**Rules**
- Window open for date d: d > today AND (d > tomorrow OR now <= 22:00).
- Plans are future dates inside the window. No duplicate person+customer+date unless Cancelled; a matching Cancelled record is reactivated.
- New = Acquisition (unarchived pipeline leads with no linked customer). Lost = Regain. Existing = Development, Retention, Complaint Resolution. Lost and Existing use the master customer list within the selected person's team.
- Contact modes: Physical, Call, Online.
- Edit button disabled if unplanned, or neither window open nor cancellable.
- Cancel: date >= today, not Completed/Cancelled, and (Admin, or window open and (owner or Manager/National/Admin)). Reason mandatory; record kept.
- Report outcome: not Cancelled, and (Admin with date <= today, or owner on the visit date).
- Outcome: Completed or Could Not Complete (stored as Not Completed). Failure needs one reason; "Other" needs remarks. Time cannot be in the future.
- Unplanned visit: button only if I am a rep; Completed only; blocked if a plan or outcome already exists for that person+customer+date.
- Location capture is optional and simulated.
- Keep the preview states (Normal, Empty, Error, Permission denied) in a small demo menu.

**Done when:** every validation and toast message matches the prototype.

## Task 3: Visit reports and attendance

Style: `User_pager_or_dashboard_of_user.jpeg`, `Main_Dashboard1.png`

**Metrics**
- Target start = 8th working day counting from Active date (inclusive). Mon–Fri minus holidays. No target on or after the inactive date.
- Target = sum over working days of each eligible, present member's daily target. Absence removes that day. Telesales excluded.
- Only Physical, non-Cancelled visits. Deduplicate by date+customer (Completed wins), including across people in a subtotal.
- Planned = deduplicated plans excluding unplanned. Missed = plan before today and not Completed.
- Expected revenue = sum over unique completed customers in the period.
- Achievement: rounded %, up at >= 100%, down below, dash when base is zero.

**Dashboard**
- [ ] Default last 7 days. Cards: Target, Completed (% of target), Planned completed (% of completed), Unplanned completed (% of completed), Missed planned (% of planned), Total planned (% of target).
- [ ] All cards except Target open a drill-down. Sparklines by date.
- [ ] Completed|Planned vs Target by working date; Completed vs Target by area.
- [ ] Breakdowns with drill-down: Customer type, Visit type, Lead status.
- [ ] "Needs attention" row using existing numbers only (missed visits, overdue and due-today follow-ups).

**Daily Visit Report**
- [ ] Tree: National > Area > Branch > Manager subtotal > Person. Expand/Collapse all.
- [ ] Total, then each working date newest first: Target (or absence reason on a person row), Completed, Achievement %, Expected Revenue. Total covers all dates in range.
- [ ] Sticky header and first column. Word search including active/inactive; shows person rows.
- [ ] Excel export: reuse `dvrStyledWorkbook` / `dvrZip` from the prototype unchanged.

**Team Attendance**
- [ ] Reasons: Leave, Sick leave, Training, Other. No overlapping absences.
- [ ] Non-admins cannot mark themselves or change today/past days. Editing an ongoing absence affects future days only; cancelling it ends it today.

**Done when:** totals reconcile between Dashboard and Daily Visit Report.

## Task 4: Sales Leads and follow-ups

Style: `Sales_Lead_detail_pages.webp`

**List**
- [ ] Cards: Total Leads, Closing This Month, Overdue Follow-Ups, Due Today, Due Tomorrow, Due This Week (Mon–Sun). First two show Expected PKR. Click applies the filter. Archived excluded.
- [ ] Tabs: Active, Unassigned, Archived. Views: Follow-Up Agenda, Monthly Closing Targets, All Leads.
- [ ] Due chips: All Due, Overdue, Today, Tomorrow, This Week, Missing.
- [ ] Filters: Area, Branch, Person, Product, Stage, Month, Follow-Up From/Through, search.
- [ ] Table | Board (by stage, current page). Sort by follow-up date, missing last.

**Detail**
- [ ] Stepper: New, Contacted, Qualified, Proposal Submitted, Negotiation, On Hold, Won, Lost.
- [ ] Actions: Edit, Update Stage, Mark Won, + Correspondence, Update Follow-Up, Attach Evidence, Assign/Reassign, Archive, Plan Visit, each under the prototype's conditions.
- [ ] Tabs: Overview, Products, History, Accounts, Visits, Evidence.

**Permissions**
- Read owned lead: allowed owner, or archived with inactive owner in my branch. Unassigned: Admin/National/Manager (Manager: own team's branches).
- Write: can read, not archived, and (Admin/National/Manager or owner).
- Archived is read-only; eligible users get "Create New Lead With Reference".

**Rules**
- Company, contact, and phone or email required. Valid email. Active owner.
- Products: Domestic, Bank, Cod, International, Express Cargo, Print & Distribution, Warehousing & Transportation. Expected <= Total.
- Qualified, Proposal Submitted, Negotiation: target close date and an assessed relevant product.
- Stage change needs a reason. Only Admin/National/Manager reopen Won/Lost. Lost needs a reason. On Hold needs a reason and review date.
- Changing close date or a pending follow-up needs a reason. New follow-up dates >= today.
- Similar company name (prototype algorithm, 0.6 threshold) needs a "separate lead" reason.
- Accounts: `AAA-BBB-101` format, unique, never on two leads.
- Won: at least one account. First win freezes product potential. Only Admin backdates.
- Unlink: Admin only with reason; a Won lead keeps at least one account.
- Reassign: Admin anytime; National/Manager only if current owner is not active. Reason mandatory. Archive reason mandatory.
- Follow-up: Complete or Reschedule. Reschedule needs date and reason; a next date needs an action.
- Correspondence: Call, Email, WhatsApp, Physical Visit. Never future dated; subject and remarks required; never changes visit status or stage.
- Evidence: max 2 MB, prototype's extensions, title and type per file.
- Every change writes a history entry.

**Done when:** each rule above has a passing test.

## Task 5: Lead and revenue reports

Style: `Main_Dashboard1.png`, `Detail_page.webp`

**Acquisition Revenue**
- [ ] Filters: Winning Month, Product, Area, Branch, Person.
- [ ] Leads won in that month, shown across 6 months.
- [ ] Baseline = frozen expected potential. Actual = sum over linked accounts and products; "Not Available" if no data; achievement 1 decimal; "Partial Month" as in prototype.
- [ ] Drill-down: account x product by month, plus frozen baseline.
- [ ] CSV export: two rows per lead, with formula-injection guard.
- [ ] Admin revenue import: Month, Account Number, Product, Revenue; all validations; matching values replaced.

**Revenue and Sales Movement**
- [ ] Revenue = all scoped customers. Sales Movement = only those with a completed physical visit in range.
- [ ] October/November 2026; current = November, baseline = October.
- [ ] Movement order: Data unavailable, Periods not comparable, Activated / resumed business, No change, Growth, Decline.

**Done when:** columns and formulas match the prototype.

## Task 6: Setup pages

- [ ] User Hierarchy: unique ID and email, no reporting cycle, active/inactive date rules.
- [ ] Customers: unique account; master customers have locked owner and account; warn when expected exceeds potential.
- [ ] Strike Leads and STRIKE Activities: only Admin/Coordinator classify contact mode.
- [ ] Imports & Issues: same CSV templates, preview counts, one-time folder scan.
- [ ] Settings: stages, products, sources, document types (names and order fixed), operating rules, purpose mapping, one-time STRIKE migration preview.
- [ ] Guide and My account (STRIKE aliases).

**Done when:** fields, locks and messages match the prototype.

## Task 7: Parity check and polish

Add no features. Test with fresh data, range 09-Dec-26 to 15-Dec-26.

| Role | Target | Completed | Planned | Missed | Visit revenue |
|---|---|---|---|---|---|
| Admin / National / Coordinator | 30 | 16 | 25 | 5 | 155,000 |
| Manager | 25 | 14 | 21 | 4 | 115,000 |
| Salesperson | 10 | 6 | 10 | 3 | 25,000 |

| Role | Leads / PKR | Closing / PKR | Overdue | Today | Tomorrow | Week |
|---|---|---|---|---|---|---|
| Admin / National | 11 / 195,000 | 3 / 25,000 | 1 | 1 | 1 | 6 |
| Manager | 10 / 180,000 | 3 / 25,000 | 1 | 1 | 1 | 5 |
| Salesperson | 4 / 42,500 | 2 / 12,500 | 1 | 1 | 1 | 3 |
| Coordinator | 10 / 170,000 | 3 / 25,000 | 1 | 1 | 1 | 6 |

- [ ] If a test fails, fix the code, never the expected number.
- [ ] Test every role on every page, 390px width, keyboard use and contrast.
- [ ] Report: rules ported, tests passing, anything you could not match, suspected prototype bugs.
