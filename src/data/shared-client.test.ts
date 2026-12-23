import { describe, expect, it, vi } from "vitest";
import { Repository, freshDatabase } from "./repository";
import { mergeShared, SharedConflict, type WireDatabase } from "./shared-wire";
import {
  SharedCodec,
  SharedSession,
  type FileReference,
  type SharedTransport,
  type SyncStatus,
} from "./shared-client";

const wire = () => JSON.parse(JSON.stringify(freshDatabase())) as WireDatabase;
function service() {
  const server = {
    database: wire(),
    version: 1,
    counter: 100,
    files: new Map<string, File>(),
    fail: false,
  };
  const transport: SharedTransport = {
    async connect() {
      const start = server.counter;
      server.counter += 10000;
      return {
        database: structuredClone(server.database),
        version: server.version,
        idStart: start,
        idEnd: server.counter,
      };
    },
    async load(version) {
      return version === server.version
        ? null
        : { database: structuredClone(server.database), version: server.version };
    },
    async save(base, next) {
      if (server.fail) throw new Error("Offline");
      server.database = mergeShared(base, next, server.database) as WireDatabase;
      return { database: structuredClone(server.database), version: ++server.version };
    },
    async upload(file) {
      const id = "file-" + server.files.size;
      server.files.set(id, file);
      return {
        __strikeFile: id,
        name: file.name,
        type: file.type,
        lastModified: file.lastModified,
      };
    },
    async download(ref: FileReference) {
      return server.files.get(ref.__strikeFile)!;
    },
  };
  return { server, transport };
}
describe("Shared demo persistence", () => {
  it("merges independent edits and rejects conflicting fields without losing the stored state", () => {
    const base = {
      staff: [
        { id: "A", target: 2 },
        { id: "B", target: 3 },
      ],
    };
    const local = {
      staff: [
        { id: "A", target: 4 },
        { id: "B", target: 3 },
      ],
    };
    const remote = {
      staff: [
        { target: 2, id: "A" },
        { id: "B", target: 6 },
      ],
    };
    expect(mergeShared(base, local, remote)).toEqual({
      staff: [
        { target: 4, id: "A" },
        { id: "B", target: 6 },
      ],
    });
    expect(() =>
      mergeShared(base, local, {
        staff: [
          { id: "A", target: 8 },
          { id: "B", target: 3 },
        ],
      }),
    ).toThrow(SharedConflict);
    expect(mergeShared({ log: ["old"] }, { log: ["a", "old"] }, { log: ["b", "old"] })).toEqual({
      log: ["a", "b", "old"],
    });
  });
  it("two devices save different records, see each other's updates, and receive disjoint ID blocks", async () => {
    const { server, transport } = service(),
      a = new Repository(),
      b = new Repository();
    const sa = new SharedSession(a, transport, vi.fn()),
      sb = new SharedSession(b, transport, vi.fn());
    await sa.start();
    await sb.start();
    a.saveVisitTargets("Admin", { owner: "S01", target: "4" });
    b.saveVisitTargets("Admin", { owner: "S02", target: "6" });
    await vi.waitFor(() => {
      expect(sa.dirty).toBe(false);
      expect(sb.dirty).toBe(false);
    });
    await sa.poll();
    await sb.poll();
    for (const repo of [a, b])
      expect(
        repo
          .snapshot()
          .staff.filter((p) => ["S01", "S02"].includes(p.id))
          .map((p) => p.target),
      ).toEqual([4, 6]);
    const lead = (repo: Repository, name: string) =>
      repo.saveLead(
        "Salesperson",
        {
          name,
          contact: "Contact",
          email: "demo@example.invalid",
          owner: "S01",
          branch: "Sample Central",
          stage: "New",
        },
        [],
      );
    const idA = lead(a, "Alpha Bakery"),
      idB = lead(b, "Zeta Hardware");
    expect(idA).not.toBe(idB);
    await vi.waitFor(() => {
      expect(sa.dirty).toBe(false);
      expect(sb.dirty).toBe(false);
    });
    expect((server.database["leads"] as { id: string }[]).map((l) => l.id)).toContain(idA);
    expect((server.database["leads"] as { id: string }[]).map((l) => l.id)).toContain(idB);
    sa.stop();
    sb.stop();
  });
  it("leaves failed writes pending and successfully retries after the connection returns", async () => {
    const { server, transport } = service(),
      repo = new Repository(),
      states: SyncStatus[] = [];
    const sync = new SharedSession(repo, transport, (s) => states.push(s));
    await sync.start();
    server.fail = true;
    repo.saveVisitTargets("Admin", { owner: "S01", target: "8" });
    await vi.waitFor(() => expect(states.at(-1)?.phase).toBe("error"));
    expect(sync.dirty).toBe(true);
    expect(
      (server.database["staff"] as { id: string; target: number }[]).find((p) => p.id === "S01")!
        .target,
    ).toBe(2);
    server.fail = false;
    await sync.retry();
    expect(sync.dirty).toBe(false);
    expect(states.at(-1)?.phase).toBe("saved");
    sync.stop();
  });
  it("keeps conflicts visible and reloads confirmed data only on explicit reload", async () => {
    const { server, transport } = service(),
      repo = new Repository(),
      states: SyncStatus[] = [];
    const sync = new SharedSession(repo, transport, (s) => states.push(s));
    await sync.start();
    (server.database["staff"] as { id: string; target: number }[]).find(
      (p) => p.id === "S01",
    )!.target = 7;
    server.version++;
    repo.saveVisitTargets("Admin", { owner: "S01", target: "9" });
    await vi.waitFor(() => expect(states.at(-1)?.phase).toBe("error"));
    expect(sync.dirty).toBe(true);
    expect(repo.snapshot().staff.find((p) => p.id === "S01")!.target).toBe(9);
    await sync.reload();
    expect(repo.snapshot().staff.find((p) => p.id === "S01")!.target).toBe(7);
    expect(sync.dirty).toBe(false);
    sync.stop();
  });
  it("persists real evidence files as references and restores downloadable File objects", async () => {
    const { server, transport } = service(),
      db = freshDatabase();
    db.leads[0]!.evidence = [
      {
        file: new File(["evidence"], "visit.txt", { type: "text/plain" }),
        title: "Visit",
        type: "Other",
      },
    ];
    const codec = new SharedCodec(transport),
      encoded = await codec.serialize(db);
    await codec.serialize(db);
    expect(server.files.size).toBe(1);
    const restored = await new SharedCodec(transport).hydrate(encoded);
    expect(restored.leads[0]!.evidence[0]!.file).toBeInstanceOf(File);
    expect(restored.leads[0]!.evidence[0]!.file.name).toBe("visit.txt");
    expect(restored.leads[0]!.evidence[0]!.file.size).toBe(8);
  });
});
