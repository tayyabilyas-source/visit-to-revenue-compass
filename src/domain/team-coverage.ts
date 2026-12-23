import type { Database, Person } from "./model";
import { metrics } from "./rules";

export interface CoverageNode {
  id: string;
  label: string;
  kind: "Region" | "Zone" | "Person";
  target: number;
  completed: number;
  percentage: number | null;
  children: CoverageNode[];
}

export function coverageTree(db: Database, people: Person[], dates: string[]): CoverageNode[] {
  const node = (
    id: string,
    label: string,
    kind: CoverageNode["kind"],
    members: Person[],
    children: CoverageNode[] = [],
  ): CoverageNode => {
    const m = metrics(db, members, dates);
    return {
      id,
      label,
      kind,
      target: m.target,
      completed: m.done.length,
      percentage: m.target ? (m.done.length * 100) / m.target : null,
      children,
    };
  };
  const group = (members: Person[], key: (p: Person) => string) => {
    const groups = new Map<string, Person[]>();
    for (const p of members) groups.set(key(p), [...(groups.get(key(p)) || []), p]);
    return [...groups];
  };
  return group(people, (p) =>
    p.region?.trim() ? "region:" + p.region.trim() : "area:" + (p.area || "Unassigned"),
  ).map(([key, rows]) => {
    const id = "coverage/" + key,
      configured = key.startsWith("region:"),
      label = key.slice(key.indexOf(":") + 1);
    const children = group(rows, (p) => p.area || "Unassigned zone").map(([zone, members]) =>
      node(
        id + "/zone/" + zone,
        zone,
        "Zone",
        members,
        members.map((p) => node(id + "/zone/" + zone + "/person/" + p.id, p.name, "Person", [p])),
      ),
    );
    return node(id, label + (configured ? "" : " · Area"), "Region", rows, children);
  });
}

export function sortCoverage(nodes: CoverageNode[], highest = false): CoverageNode[] {
  return [...nodes].sort((a, b) => {
    if (a.percentage === null) return b.percentage === null ? a.label.localeCompare(b.label) : 1;
    if (b.percentage === null) return -1;
    return (highest ? -1 : 1) * (a.percentage - b.percentage) || a.label.localeCompare(b.label);
  });
}
