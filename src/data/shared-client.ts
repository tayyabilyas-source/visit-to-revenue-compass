import type { Database } from "../domain/model";
import { mergeShared, validateWire, type Json, type WireDatabase } from "./shared-wire";

export interface SharedSnapshot {
  database: WireDatabase;
  version: number;
}
export interface SharedConnection extends SharedSnapshot {
  idStart: number;
  idEnd: number;
}
export interface FileReference {
  __strikeFile: string;
  name: string;
  type: string;
  lastModified: number;
}
export interface SharedTransport {
  connect(): Promise<SharedConnection>;
  load(version: number): Promise<SharedSnapshot | null>;
  save(base: WireDatabase, next: WireDatabase): Promise<SharedSnapshot>;
  upload(file: File): Promise<FileReference>;
  download(ref: FileReference): Promise<File>;
}
export interface SyncStatus {
  enabled: boolean;
  loaded: boolean;
  phase: "loading" | "saved" | "saving" | "error";
  message: string;
}
export const memoryStatus: SyncStatus = {
  enabled: false,
  loaded: true,
  phase: "saved",
  message: "",
};

export class FetchSharedTransport implements SharedTransport {
  constructor(private readonly endpoint = "/api/demo") {}
  private async json<T>(response: Response): Promise<T> {
    if (!response.headers.get("content-type")?.includes("application/json"))
      throw new Error("Shared API unavailable. Deploy the app with Netlify Functions, then retry.");
    const body = await response.json();
    if (!response.ok)
      throw new Error(
        typeof body.error === "string" ? body.error : "Could not save shared demo data.",
      );
    return body as T;
  }
  connect() {
    return fetch(this.endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "connect" }),
      signal: AbortSignal.timeout(25000),
    }).then((r) => this.json<SharedConnection>(r));
  }
  async load(version: number) {
    const r = await fetch(this.endpoint, {
      headers: { "If-None-Match": `"${version}"` },
      cache: "no-store",
      signal: AbortSignal.timeout(20000),
    });
    return r.status === 304 ? null : this.json<SharedSnapshot>(r);
  }
  save(base: WireDatabase, next: WireDatabase) {
    return fetch(this.endpoint, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ base, next }),
      signal: AbortSignal.timeout(30000),
    }).then((r) => this.json<SharedSnapshot>(r));
  }
  upload(file: File) {
    const query = new URLSearchParams({
      action: "upload",
      name: file.name,
      modified: String(file.lastModified),
    });
    return fetch(this.endpoint + "?" + query, {
      method: "POST",
      headers: { "Content-Type": file.type || "application/octet-stream" },
      body: file,
      signal: AbortSignal.timeout(30000),
    }).then((r) => this.json<FileReference>(r));
  }
  async download(ref: FileReference) {
    const response = await fetch(this.endpoint + "?file=" + encodeURIComponent(ref.__strikeFile), {
      signal: AbortSignal.timeout(30000),
    });
    if (!response.ok)
      throw new Error("Could not load an evidence file. Retry the shared connection.");
    return new File([await response.blob()], ref.name, {
      type: ref.type,
      lastModified: ref.lastModified,
    });
  }
}

export class SharedCodec {
  private refs = new WeakMap<File, FileReference>();
  private uploads = new WeakMap<File, Promise<FileReference>>();
  private files = new Map<string, Promise<File>>();
  constructor(private readonly transport: SharedTransport) {}
  private async encode(value: unknown): Promise<Json> {
    if (typeof File !== "undefined" && value instanceof File) {
      let ref = this.refs.get(value);
      if (!ref) {
        let pending = this.uploads.get(value);
        if (!pending) {
          pending = this.transport.upload(value);
          this.uploads.set(value, pending);
        }
        try {
          ref = await pending;
          this.refs.set(value, ref);
          this.files.set(ref.__strikeFile, Promise.resolve(value));
        } catch (error) {
          this.uploads.delete(value);
          throw error;
        }
      }
      return { ...ref };
    }
    if (value === null || typeof value === "string" || typeof value === "boolean") return value;
    if (typeof value === "number" && Number.isFinite(value)) return value;
    if (Array.isArray(value)) return Promise.all(value.map((v) => this.encode(v)));
    if (value && typeof value === "object")
      return Object.fromEntries(
        await Promise.all(
          Object.entries(value)
            .filter(([, v]) => v !== undefined)
            .map(async ([k, v]) => [k, await this.encode(v)]),
        ),
      );
    throw new Error("Shared data contains an unsupported value.");
  }
  private async decode(value: Json): Promise<unknown> {
    if (
      value &&
      typeof value === "object" &&
      !Array.isArray(value) &&
      typeof value["__strikeFile"] === "string"
    ) {
      const ref = value as unknown as FileReference;
      let pending = this.files.get(ref.__strikeFile);
      if (!pending) {
        pending = this.transport.download(ref);
        this.files.set(ref.__strikeFile, pending);
      }
      try {
        const file = await pending;
        this.refs.set(file, ref);
        return file;
      } catch (error) {
        this.files.delete(ref.__strikeFile);
        throw error;
      }
    }
    if (Array.isArray(value)) return Promise.all(value.map((v) => this.decode(v)));
    if (value && typeof value === "object")
      return Object.fromEntries(
        await Promise.all(Object.entries(value).map(async ([k, v]) => [k, await this.decode(v)])),
      );
    return value;
  }
  async serialize(db: Database) {
    const value = await this.encode(db);
    validateWire(value);
    return value;
  }
  async hydrate(db: WireDatabase) {
    validateWire(db);
    return (await this.decode(db)) as Database;
  }
}

export interface SharedRepository {
  snapshot(): Database;
  replaceShared(db: Database): void;
  attachShared(start: number, end: number, changed: () => void): void;
  detachShared(): void;
}
export class SharedSession {
  private codec: SharedCodec;
  private base: WireDatabase | undefined;
  private version = 0;
  private revision = 0;
  private savedRevision = 0;
  private running = false;
  private stopped = false;
  private loaded = false;
  constructor(
    private readonly repo: SharedRepository,
    private readonly transport: SharedTransport,
    private readonly notify: (status: SyncStatus) => void,
  ) {
    this.codec = new SharedCodec(transport);
  }
  get dirty() {
    return this.revision !== this.savedRevision;
  }
  private status(phase: SyncStatus["phase"], message: string) {
    if (!this.stopped) this.notify({ enabled: true, loaded: this.loaded, phase, message });
  }
  private fail(error: unknown) {
    this.status(
      "error",
      error instanceof Error
        ? error.message
        : "Shared data could not be saved. Retry before leaving this page.",
    );
  }
  private async apply(base: WireDatabase, remote: WireDatabase) {
    while (!this.stopped) {
      const revision = this.revision;
      const latest = await this.codec.serialize(this.repo.snapshot());
      const merged = mergeShared(base, latest, remote) as WireDatabase;
      const db = await this.codec.hydrate(merged);
      if (revision !== this.revision) continue;
      if (!this.stopped) this.repo.replaceShared(db);
      return;
    }
  }
  async start() {
    if (this.running || this.stopped) return;
    this.running = true;
    this.status("loading", "Connecting to shared demo data…");
    try {
      const connection = await this.transport.connect();
      const db = await this.codec.hydrate(connection.database);
      if (this.stopped) return;
      if (
        !Number.isSafeInteger(connection.idStart) ||
        !Number.isSafeInteger(connection.idEnd) ||
        connection.idEnd <= connection.idStart
      )
        throw new Error("Invalid shared identifier allocation");
      this.base = connection.database;
      this.version = connection.version;
      this.repo.replaceShared(db);
      this.repo.attachShared(connection.idStart, connection.idEnd, () => this.changed());
      this.loaded = true;
      this.status("saved", "Shared demo · Saved");
    } catch (error) {
      this.fail(error);
    } finally {
      this.running = false;
    }
  }
  private changed() {
    this.revision++;
    this.status("saving", "Saving shared demo changes…");
    queueMicrotask(() => {
      void this.flush();
    });
  }
  async flush() {
    if (this.running || !this.base || this.stopped || !this.dirty) return;
    this.running = true;
    try {
      while (this.dirty && !this.stopped) {
        const revision = this.revision;
        const local = await this.codec.serialize(this.repo.snapshot());
        const saved = await this.transport.save(this.base!, local);
        if (this.stopped) return;
        await this.apply(local, saved.database);
        if (this.stopped) return;
        this.base = saved.database;
        this.version = saved.version;
        this.savedRevision = revision;
      }
      this.status("saved", "Shared demo · Saved");
    } catch (error) {
      this.fail(error);
    } finally {
      this.running = false;
    }
  }
  async poll() {
    if (!this.loaded) {
      await this.start();
      return;
    }
    if (this.running || this.dirty || !this.base || this.stopped) return;
    this.running = true;
    try {
      const remote = await this.transport.load(this.version);
      if (remote && !this.stopped) {
        await this.apply(this.base, remote.database);
        if (this.stopped) return;
        this.base = remote.database;
        this.version = remote.version;
      }
      if (!this.dirty) this.status("saved", "Shared demo · Saved");
    } catch (error) {
      this.fail(error);
    } finally {
      this.running = false;
    }
    if (this.dirty) await this.flush();
  }
  async retry() {
    if (!this.loaded) await this.start();
    else if (this.dirty) await this.flush();
    else await this.poll();
  }
  async reload() {
    if (this.running || this.stopped) return;
    this.running = true;
    try {
      const latest = await this.transport.load(-1);
      if (!latest) throw new Error("Shared data could not be reloaded");
      const db = await this.codec.hydrate(latest.database);
      if (this.stopped) return;
      this.repo.replaceShared(db);
      this.base = latest.database;
      this.version = latest.version;
      this.savedRevision = this.revision;
      this.status("saved", "Shared demo · Saved");
    } catch (error) {
      this.fail(error);
    } finally {
      this.running = false;
    }
  }
  stop() {
    this.stopped = true;
    this.repo.detachShared();
  }
}
