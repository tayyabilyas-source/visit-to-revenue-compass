import { randomUUID } from "node:crypto";
import type postgres from "postgres";
import { freshDatabase } from "../src/data/repository";
import { mergeShared, validateWire, type WireDatabase } from "../src/data/shared-wire";

const seed = () => JSON.parse(JSON.stringify(freshDatabase())) as WireDatabase;
export class DemoStore {
  private initialized: Promise<void> | undefined;
  constructor(
    private readonly sql: ReturnType<typeof postgres>,
    readonly workspace = "shared-demo",
  ) {}
  initialize() {
    return (this.initialized ??= this.create().catch((error) => {
      this.initialized = undefined;
      throw error;
    }));
  }
  private async create() {
    await this.sql.begin(async (tx) => {
      await tx`select pg_advisory_xact_lock(183062026)`;
      await tx`create schema if not exists strike_demo`;
      await tx`create table if not exists strike_demo.workspaces (workspace text primary key, data jsonb not null, version bigint not null default 1, next_id bigint not null default 100, updated_at timestamptz not null default now())`;
      await tx`create table if not exists strike_demo.files (workspace text not null references strike_demo.workspaces(workspace) on delete cascade, id uuid not null, name text not null, mime text not null, last_modified bigint not null, content bytea not null, primary key(workspace, id))`;
    });
    await this
      .sql`insert into strike_demo.workspaces(workspace, data, next_id) values (${this.workspace}, ${this.sql.json(seed())}, 100) on conflict (workspace) do nothing`;
  }
  async read() {
    await this.initialize();
    const rows = await this
      .sql`select data, version from strike_demo.workspaces where workspace=${this.workspace}`;
    return { database: rows[0]!["data"] as WireDatabase, version: Number(rows[0]!["version"]) };
  }
  async connect() {
    await this.initialize();
    const rows = await this
      .sql`update strike_demo.workspaces set next_id=next_id+10000 where workspace=${this.workspace} returning data, version, next_id`;
    const end = Number(rows[0]!["next_id"]);
    return {
      database: rows[0]!["data"] as WireDatabase,
      version: Number(rows[0]!["version"]),
      idStart: end - 10000,
      idEnd: end,
    };
  }
  async save(base: WireDatabase, next: WireDatabase) {
    validateWire(base);
    validateWire(next);
    await this.initialize();
    return this.sql.begin(async (tx) => {
      const rows =
        await tx`select data from strike_demo.workspaces where workspace=${this.workspace} for update`;
      const merged = mergeShared(base, next, rows[0]!["data"] as WireDatabase) as WireDatabase;
      validateWire(merged);
      const updated =
        await tx`update strike_demo.workspaces set data=${tx.json(merged)}, version=version+1, updated_at=now() where workspace=${this.workspace} returning version`;
      return { database: merged, version: Number(updated[0]!["version"]) };
    });
  }
  async upload(name: string, mime: string, lastModified: number, content: Uint8Array) {
    await this.initialize();
    if (
      !name ||
      name.length > 240 ||
      [...name].some((character) => character.charCodeAt(0) < 32) ||
      !content.length ||
      content.length > 2097152
    )
      throw new Error("Invalid file upload");
    const id = randomUUID(),
      type = /^[\w.+-]+\/[\w.+-]+$/.test(mime) ? mime : "application/octet-stream";
    await this
      .sql`insert into strike_demo.files(workspace,id,name,mime,last_modified,content) values (${this.workspace},${id},${name},${type},${lastModified},${Buffer.from(content)})`;
    return { __strikeFile: id, name, type, lastModified };
  }
  async file(id: string) {
    await this.initialize();
    const rows = await this
      .sql`select name,mime,content from strike_demo.files where workspace=${this.workspace} and id=${id}::uuid`;
    return rows[0];
  }
}
