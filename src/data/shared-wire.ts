export type Json = null | boolean | number | string | Json[] | { [key: string]: Json };
export type WireDatabase = { [key: string]: Json };
export class SharedConflict extends Error {
  constructor(public readonly path: string) {
    super("Another device changed " + path + ". Reload shared data before retrying.");
  }
}
const missing = Symbol("missing");
type Value = Json | typeof missing;
function equal(a: Value, b: Value): boolean {
  if (a === b) return true;
  if (
    a === missing ||
    b === missing ||
    a === null ||
    b === null ||
    typeof a !== "object" ||
    typeof b !== "object"
  )
    return false;
  if (Array.isArray(a) || Array.isArray(b))
    return (
      Array.isArray(a) &&
      Array.isArray(b) &&
      a.length === b.length &&
      a.every((v, i) => equal(v, b[i]!))
    );
  return (
    Object.keys(a).length === Object.keys(b).length &&
    Object.keys(a).every((key) => Object.hasOwn(b, key) && equal(a[key]!, b[key]!))
  );
}
const object = (v: Value): v is { [key: string]: Json } =>
  v !== null && v !== missing && typeof v === "object" && !Array.isArray(v);

// Three-way merge: preserve unrelated edits made by other devices; refuse conflicting edits.
export function mergeShared(base: Json, local: Json, remote: Json): Json {
  function merge(b: Value, l: Value, r: Value, path: string): Value {
    // Older workspaces have no CRF collection; independent first drafts still merge by ID.
    if (path === "workspace.crfs" && b === missing && Array.isArray(l) && Array.isArray(r)) b = [];
    if (equal(l, b)) return r;
    if (equal(r, b) || equal(l, r)) return l;
    if (object(b) && object(l) && object(r)) {
      const result: { [key: string]: Json } = Object.create(null);
      for (const key of new Set([...Object.keys(b), ...Object.keys(l), ...Object.keys(r)])) {
        if (["__proto__", "prototype", "constructor"].includes(key)) throw new SharedConflict(path);
        const value = merge(
          Object.hasOwn(b, key) ? b[key]! : missing,
          Object.hasOwn(l, key) ? l[key]! : missing,
          Object.hasOwn(r, key) ? r[key]! : missing,
          path + "." + key,
        );
        if (value !== missing) result[key] = value;
      }
      return result;
    }
    if (Array.isArray(b) && Array.isArray(l) && Array.isArray(r)) {
      const all = [...b, ...l, ...r];
      const key = ["id", "product"].find(
        (key) =>
          all.length > 0 &&
          all.every((v) => object(v) && (typeof v[key] === "string" || typeof v[key] === "number")),
      );
      if (key) {
        const map = (a: Json[]) =>
          new Map(a.map((v) => [String((v as Record<string, Json>)[key]), v]));
        const bm = map(b),
          lm = map(l),
          rm = map(r);
        if ([bm.size, lm.size, rm.size].some((n, i) => n !== [b.length, l.length, r.length][i]))
          throw new SharedConflict(path);
        const result: Json[] = [];
        for (const id of new Set([...rm.keys(), ...lm.keys(), ...bm.keys()])) {
          const value = merge(
            bm.get(id) ?? missing,
            lm.get(id) ?? missing,
            rm.get(id) ?? missing,
            path + "[" + id + "]",
          );
          if (value !== missing) result.push(value);
        }
        return result;
      }
      const starts = (a: Json[]) => a.length >= b.length && b.every((v, i) => equal(v, a[i]!));
      const ends = (a: Json[]) =>
        a.length >= b.length && b.every((v, i) => equal(v, a[a.length - b.length + i]!));
      const unique = (a: Json[]) => [...new Map(a.map((v) => [JSON.stringify(v), v])).values()];
      if (starts(l) && starts(r))
        return [...b, ...unique([...r.slice(b.length), ...l.slice(b.length)])];
      if (ends(l) && ends(r))
        return [
          ...unique([...l.slice(0, l.length - b.length), ...r.slice(0, r.length - b.length)]),
          ...b,
        ];
    }
    throw new SharedConflict(path);
  }
  return merge(base, local, remote, "workspace") as Json;
}

export function validateWire(value: unknown): asserts value is WireDatabase {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw new Error("Invalid shared data");
  const data = value as Record<string, unknown>;
  for (const key of [
    "staff",
    "customers",
    "leads",
    "visits",
    "absences",
    "strikeLog",
    "stages",
    "products",
    "short",
    "sources",
    "docs",
    "reasons",
    "modes",
    "disabledOptions",
    "logs",
    "issues",
  ]) {
    if (!Array.isArray(data[key])) throw new Error("Invalid shared data: " + key);
  }
  for (const key of ["cfg", "types", "actuals", "movementData", "templates"]) {
    if (!data[key] || typeof data[key] !== "object" || Array.isArray(data[key]))
      throw new Error("Invalid shared data: " + key);
  }
  for (const key of ["staff", "customers", "leads", "visits", "absences"]) {
    const rows = data[key] as Record<string, unknown>[];
    if (
      rows.some((r) => !r || (typeof r["id"] !== "string" && typeof r["id"] !== "number")) ||
      new Set(rows.map((r) => r["id"])).size !== rows.length
    )
      throw new Error("Invalid or duplicate record identifiers");
  }
}
