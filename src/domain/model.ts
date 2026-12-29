export const roles = ["Admin", "National", "Manager", "Salesperson", "Coordinator"] as const;
export type Role = (typeof roles)[number];
export const roleLabel = (role: string) => (role === "National" ? "HOD" : role);
export const pages = {
  dashboard: "Dashboard",
  daily: "Daily Visit Report",
  planner: "Visit Planner",
  leads: "Sales Leads",
  crf: "Digital CRF",
  "crf-archive": "Archived CRFs",
  acquisition: "Acquisition Revenue",
  revenue: "Revenue",
  attendance: "Team Attendance",
  users: "User Hierarchy",
  customers: "Customers",
  strike: "Strike Leads",
  sales: "Sales Movement",
  imports: "Imports & Issues",
  settings: "Settings",
  guide: "Guide",
  activities: "STRIKE Activities",
} as const;
export type Page = keyof typeof pages;
export interface Person {
  region?: string;
  id: string;
  name: string;
  role: Role;
  manager: string;
  channel: string;
  target: number;
  designation: string;
  email: string;
  branch: string;
  area: string;
  active: string;
  eligible: string;
  start: string;
  end: string;
  aliases: string;
}
export interface ProductAmount {
  product: string;
  relevant: boolean;
  total: number | string;
  expected: number | string;
}
export interface Evidence {
  file: File;
  title: string;
  type: string;
}
export interface Lead {
  leadType?: string | undefined;
  contactRole?: string | undefined;
  additionalContacts?:
    { name: string; role: string; designation: string; phone: string; email: string }[] | undefined;
  region?: string | undefined;
  zone?: string | undefined;
  area?: string | undefined;
  referredBy?: string | undefined;
  parentCode?: string | undefined;
  accountNo?: string | undefined;
  opportunityType?: string | undefined;
  opportunityTimeline?: string | undefined;
  competitor?: string | undefined;
  crossSelling?: string | undefined;
  createdAt?: string | undefined;
  firstResponseAt?: string | undefined;
  lastActivityAt?: string | undefined;
  id: string;
  name: string;
  customer: string;
  owner: string;
  stage: string;
  branch: string;
  contact: string;
  email: string;
  phone: string;
  source: string;
  action: string;
  follow: string;
  close: string;
  amounts: ProductAmount[];
  accounts: string[];
  won: string;
  frozen: ProductAmount[];
  archived: boolean;
  history: { title: string; body: string; at?: string | undefined }[];
  evidence: Evidence[];
  designation?: string | undefined;
  city?: string | undefined;
  address?: string | undefined;
  remarks?: string | undefined;
  previous?: string | undefined;
  done?: boolean | undefined;
}
export interface Customer {
  id: string;
  name: string;
  owner: string;
  account: string;
  type: string;
  potential: string;
  total: number;
  expected: number;
  master: boolean;
  status: string;
  branch?: string | undefined;
}
export interface Visit {
  id: number;
  owner: string;
  date: string;
  time: string;
  mode: string;
  customer: string;
  type: string;
  purpose: string;
  status: string;
  unplanned?: boolean | undefined;
  actual?: string | undefined;
  remarks?: string | undefined;
  outRemarks?: string | undefined;
  reason?: string | undefined;
  cancel?: string | undefined;
  location?:
    | {
        latitude: number;
        longitude: number;
        accuracy: number;
        capturedAt: string;
        source?: "test" | "device";
      }
    | undefined;
}
export interface Absence {
  id: number;
  owner: string;
  from: string;
  to: string;
  reason: string;
  remarks: string;
  cancel?: boolean | undefined;
}
export interface Config {
  cutoff: string;
  workdays: string;
  holidays: string;
  target: number;
  tolerance: number;
}
export interface Filters {
  from: string;
  to: string;
  area?: string | undefined;
  branch?: string | undefined;
  designation?: string | undefined;
  person?: string | undefined;
}
export interface LeadFilters {
  region?: string | undefined;
  year?: string | undefined;
  regionalManager?: string | undefined;
  salesManager?: string | undefined;
  branchManager?: string | undefined;
  tab: string;
  view: string;
  layout: string;
  due: string;
  month: string;
  area?: string | undefined;
  branch?: string | undefined;
  person?: string | undefined;
  product?: string | undefined;
  stage?: string | undefined;
  from?: string | undefined;
  to?: string | undefined;
  query?: string | undefined;
}
export interface Database {
  crfs?: DigitalCrf[];
  staff: Person[];
  customers: Customer[];
  leads: Lead[];
  visits: Visit[];
  absences: Absence[];
  actuals: Record<string, number>;
  movementData: Record<string, (number | null)[]>;
  strikeLog: {
    owner: string;
    name: string;
    type: string;
    mode: string;
    basis: string;
    date: string;
  }[];
  cfg: Config;
  types: Record<string, string[]>;
  reasons: string[];
  modes: string[];
  stages: string[];
  products: string[];
  short: string[];
  sources: string[];
  docs: string[];
  templates: Record<string, string[]>;
  disabledOptions: string[];
  logs: (string | number)[][];
  issues: (string | number)[][];
  scanDone: boolean;
  migrated: boolean;
}
export type FormValues = Record<string, string>;
export interface CrfDocument {
  id: string;
  category: "Undertaking" | "NTN" | "IBAN Details" | "Other" | "Signed CRF";
  name: string;
  file: File;
  addedAt: string;
}
export interface DigitalCrf {
  archivedAt?: string;
  id: string;
  owner: string;
  reference?: string;
  title: string;
  values: Record<string, string>;
  createdAt: string;
  updatedAt: string;
  savedAt?: string;
  generatedPdf?: File;
  documents: CrfDocument[];
}
