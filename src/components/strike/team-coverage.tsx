import { useState } from "react";
import { AchievementRing } from "./achievement-ring";
import type { Person } from "../../domain/model";
import { coverageTree, sortCoverage, type CoverageNode } from "../../domain/team-coverage";
import { fmt } from "../../domain/rules";
import { useStrike } from "./context";
import { EmptyState } from "./ui";

export function TeamCoverage({ people, dates }: { people: Person[]; dates: string[] }) {
  const { db } = useStrike();
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [order, setOrder] = useState("Lowest first");
  const nodes = coverageTree(db, people, dates);
  const toggle = (id: string) =>
    setExpanded((old) => {
      const next = new Set(old);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const allIds = (rows: CoverageNode[]): string[] =>
    rows.flatMap((n) => (n.children.length ? [n.id, ...allIds(n.children)] : []));
  const expandableIds = allIds(nodes);
  const allExpanded = expandableIds.length > 0 && expandableIds.every((id) => expanded.has(id));
  function rows(items: CoverageNode[]) {
    return (
      <ul className="coverage-nodes">
        {sortCoverage(items, order === "Highest first").map((n) => {
          const open = expanded.has(n.id);
          const body = (
            <>
              <span className="coverage-name">
                <AchievementRing percentage={n.percentage} />
                <span>
                  <strong>{n.label}</strong>
                  <small>
                    {n.kind === "Person"
                      ? "User"
                      : n.kind +
                        " · " +
                        (open ? "Hide" : "View") +
                        (n.kind === "Region" ? " zones" : " users")}
                  </small>
                </span>
              </span>
              <span>{fmt(n.target)}</span>
              <span>{fmt(n.completed)}</span>
            </>
          );
          return (
            <li key={n.id}>
              {n.children.length ? (
                <button
                  className="coverage-row"
                  aria-expanded={open}
                  aria-label={`${open ? "Collapse" : "Expand"} ${n.kind} ${n.label}, target ${n.target}, completed ${n.completed}, ${n.percentage === null ? "no target assigned" : Math.round(n.percentage) + "% achieved"}`}
                  onClick={() => toggle(n.id)}
                >
                  {body}
                </button>
              ) : (
                <div className="coverage-row">{body}</div>
              )}
              {n.children.length > 0 && open && rows(n.children)}
            </li>
          );
        })}
      </ul>
    );
  }
  return (
    <section className="card area-performance coverage-card" aria-label="Team coverage">
      <div className="section-heading">
        <div>
          <span className="eyebrow">TEAM COVERAGE</span>
          <h2>Performance by region</h2>
        </div>
      </div>
      <div className="coverage-controls">
        <select
          aria-label="Sort team achievement"
          value={order}
          onChange={(e) => setOrder(e.target.value)}
        >
          <option>Lowest first</option>
          <option>Highest first</option>
        </select>
        <button
          aria-label={allExpanded ? "Collapse all" : "Expand all"}
          onClick={() => setExpanded(allExpanded ? new Set() : new Set(expandableIds))}
        >
          {allExpanded ? "Collapse" : "Expand"}
        </button>
      </div>
      <div className="coverage-columns">
        <span>Region / zone / user</span>
        <span>Target</span>
        <span>Completed</span>
      </div>
      {nodes.length ? rows(nodes) : <EmptyState title="No matching team members" />}
      <p className="coverage-note">
        Completed / target in each circle.
      </p>
    </section>
  );
}
