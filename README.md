# Visit To Revenue Compass

For the current shared Supabase demo and Netlify deployment instructions, see [docs/NETLIFY.md](docs/NETLIFY.md). Local development uses `npm run dev -- --host 0.0.0.0 --port 8080` with the configured, ignored `.env.local`.

Read prototype.html completely before writing code. Then build only the foundation.

1. Design tokens and shared components from Project Knowledge: AppShell, pill top nav, PageHeader,
   StatCard, TickBar, StatusTag, DataTable with pagination (10/25/50/100/200), FilterBar, Modal,
   side DetailPanel, EmptyState, Toast.
2. Copy sample data verbatim: staff, customers, leads, visit seeding, absences, revenue actuals,
   movement data, STRIKE log, config, lists (stages, products, sources, document types, reasons,
   modes, customer type to purpose map).
3. Port domain logic to /src/domain: team, allowed, permissions, read/write/refer lead, visit window,
   cancel/report rules, target start date, visit metrics, lead due rules, similar-name match.
4. Sign-in screen with role picker (Admin, National, Manager, Salesperson, Coordinator), prefilled
   sample email and password.
5. Navigation: Dashboard, Daily Visit Report, Visit Planner, Sales Leads, Acquisition Revenue,
   Revenue, then a Setup menu: Team Attendance, User Hierarchy, Customers, Strike Leads,
   Sales Movement, Imports & Issues, Settings, Guide.

PERMISSIONS (exact)
- Manager sees own reporting team (recursive). Salesperson sees self. Others see all.
- Users and Settings: Admin only. Team Attendance: Admin, National, Manager.
  Imports: Admin, Coordinator.
- Changing role resets filters and redirects if the page is not permitted.
- Header button: Sales Leads shows "+ Add Lead" (hidden for Coordinator). Daily Visit Report and
  Acquisition show none. Other pages show "+ Add Visit Plan".

Stop after this and show me the shell plus passing tests.
Build Sales Leads. Style: Sales_Lead_detail_pages.webp (lead list left, rich detail right).

LIST PAGE
- Cards: Total Leads, Closing This Month, Overdue Follow-Ups, Due Today, Due Tomorrow,
  Due This Week (Mon-Sun of the current week). First two show Expected PKR. Clicking applies the
  matching tab/view/due filter. Cards exclude archived leads.
- Tabs: Active, Unassigned, Archived. Views: Follow-Up Agenda, Monthly Closing Targets, All Leads.
- Due chips: All Due, Overdue, Today, Tomorrow, This Week, Missing.
- Filters: Area, Branch, Person, Product, Stage, Month, Follow-Up From/Through, search.
- Table | Board (by stage, current page). Sort by follow-up date, missing last.

PERMISSIONS
- read: owned lead -> allowed owner (or archived, inactive owner, my branch); unassigned ->
  Admin/National/Manager (Manager: own team's branches).
- write: read, not archived, and (Admin/National/Manager or owner).
- Archived leads are read-only; eligible users get "Create New Lead With Reference".

DETAIL
- Stage stepper: New, Contacted, Qualified, Proposal Submitted, Negotiation, On Hold, Won, Lost.
- Actions: Edit, Update Stage, Mark Won, + Correspondence, Update Follow-Up, Attach Evidence,
  Assign/Reassign, Archive, Plan Visit. Show each only under the prototype's conditions.
- Tabs: Overview, Products, History, Accounts, Visits, Evidence.

RULES (exact)
- Company, contact, and phone or email required. Valid email. Active owner.
- Products: Domestic, Bank, Cod, International, Express Cargo, Print & Distribution,
  Warehousing & Transportation. Expected <= Total.
- Qualified, Proposal Submitted, Negotiation: target close date + assessed relevant product.
- Stage change needs a reason. Only Admin/National/Manager reopen Won/Lost. Lost needs reason.
  On Hold needs reason + review date.
- Changing close date or a pending follow-up needs a reason. New follow-up dates >= today.
- Similar company name (prototype algorithm, 0.6 threshold) needs a "separate lead" reason.
- Accounts: AAA-BBB-101 format, unique, never attributed to two leads.
- Won: at least one account. First win freezes product potential; only Admin backdates.
- Unlink account: Admin only, reason; a Won lead keeps at least one.
- Reassign: Admin/National/Manager, and non-admin only if current owner is not active.
  Reason mandatory. Archive reason mandatory.
- Follow-up: Complete or Reschedule; reschedule needs date + reason; a next date needs an action.
- Correspondence: Call, Email, WhatsApp, Physical Visit; never future dated; subject and remarks
  required; never changes visit status or stage.
- Evidence: max 2 MB, prototype's extension list, title and type per file.
- Every change writes a history entry. Messages verbatim from prototype.html.Build Acquisition Revenue, Revenue and Sales Movement. Style: Main_Dashboard1.png and
Detail_page.webp.

ACQUISITION (six months)
- Filters: Winning Month, Product, Area, Branch, Person.
- Leads whose won date is in that month; show 6 months from it.
- Baseline = frozen expected potential. Actual = sum over linked accounts and products;
  "Not Available" if no data; achievement % with 1 decimal; "Partial Month" label as prototype.
- Drill-down: account x product by month, and the frozen baseline.
- CSV export: two rows per lead (Actual Revenue, Achievement), with formula-injection guard.
- Admin: Import Monthly Product Revenue (Month, Account Number, Product, Revenue) with all
  prototype validations; matching values are replaced.

REVENUE and SALES MOVEMENT
- Revenue = all scoped customers. Sales Movement = only those with a completed physical visit
  in the date range.
- Periods October 2026 / November 2026; defaults current = November, baseline = October.
- Movement order: Data unavailable; Periods not comparable; Activated / resumed business
  (baseline 0, current > 0); No change (within tolerance); Growth; Decline.
- Columns and the achievement formula exactly as prototype.
Build User Hierarchy, Customers, Strike Leads, STRIKE Activities, Imports & Issues, Settings,
Guide and My account (STRIKE aliases), matching the same design system.

Port fields, validations, locks and messages exactly from prototype.html:
- Users: unique ID and email, no reporting cycle, active/inactive date rules.
- Customers: unique account; master customers have locked owner and account; warn when expected
  revenue exceeds potential.
- STRIKE Activities: only Admin/Coordinator classify contact mode.
- Imports: the same CSV templates, preview counts, one-time folder scan.
- Settings: stages, products, lead sources, document types (names and order fixed), operating
  rules, purpose mapping, one-time STRIKE migration preview.Do not add features. Verify logic parity with prototype.html and fix differences.

Add tests for these values (fresh data, range 09-Dec-26 to 15-Dec-26):

Role        | Target | Completed | Planned | Missed | Visit revenue
Admin       | 30     | 16        | 25      | 5      | 155,000
Manager     | 25     | 14        | 21      | 4      | 115,000
Salesperson | 10     | 6         | 10      | 3      | 25,000

Role        | Leads / PKR  | Closing / PKR | Overdue | Today | Tomorrow | Week
Admin       | 11 / 195,000 | 3 / 25,000    | 1       | 1     | 1        | 6
Manager     | 10 / 180,000 | 3 / 25,000    | 1       | 1     | 1        | 5
Salesperson | 4 / 42,500   | 2 / 12,500    | 1       | 1     | 1        | 3
Coordinator | 10 / 170,000 | 3 / 25,000    | 1       | 1     | 1        | 6

National visit and lead figures equal Admin. Coordinator visit figures equal Admin.
If a test fails, fix the code, never the expected number.

Then test every role on every page, check 390px width, keyboard use and contrast.
Report: rules ported, tests passing, anything you could not match.

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/ff1962cd-2803-4a6f-a441-e2a45035ec31).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
