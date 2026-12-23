import { useEffect, useRef, useState, type ReactNode } from "react";
import { Cloud, CloudOff, LoaderCircle } from "lucide-react";
import type { Repository } from "../../data/repository";
import {
  FetchSharedTransport,
  SharedSession,
  memoryStatus,
  type SyncStatus,
} from "../../data/shared-client";

export function useSharedDemo(repo: Repository) {
  const enabled = import.meta.env.MODE !== "test" && import.meta.env["VITE_SHARED_DEMO"] === "true";
  const [status, setStatus] = useState<SyncStatus>(
    enabled
      ? {
          enabled: true,
          loaded: false,
          phase: "loading",
          message: "Connecting to shared demo data…",
        }
      : memoryStatus,
  );
  const session = useRef<SharedSession | null>(null);
  useEffect(() => {
    if (!enabled) return;
    const sync = new SharedSession(repo, new FetchSharedTransport(), setStatus);
    session.current = sync;
    void sync.start();
    const timer = window.setInterval(() => {
      void sync.poll();
    }, 8000);
    const leaving = (event: BeforeUnloadEvent) => {
      if (sync.dirty) {
        event.preventDefault();
        event.returnValue = "";
      }
    };
    const focus = () => {
      void sync.poll();
    };
    window.addEventListener("beforeunload", leaving);
    window.addEventListener("focus", focus);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("beforeunload", leaving);
      window.removeEventListener("focus", focus);
      sync.stop();
      session.current = null;
    };
  }, [enabled, repo]);
  return {
    status,
    retry: () => {
      void session.current?.retry();
    },
    reload: () => {
      if (
        !session.current?.dirty ||
        window.confirm("Discard unsaved local changes and reload the shared demo data?")
      )
        void session.current?.reload();
    },
  };
}
export function SharedDemoGate({
  status,
  retry,
  reload,
  children,
}: {
  status: SyncStatus;
  retry: () => void;
  reload: () => void;
  children: ReactNode;
}) {
  if (!status.enabled) return children;
  const error = status.phase === "error";
  if (!status.loaded)
    return (
      <main className="shared-data-loading">
        <section className="card">
          <h1>{error ? "Shared data unavailable" : "Opening your shared demo"}</h1>
          <p role={error ? "alert" : "status"}>{status.message}</p>
          {error && (
            <button className="primary" onClick={retry}>
              Retry connection
            </button>
          )}
        </section>
      </main>
    );
  return (
    <>
      {children}
      <aside
        className={"shared-data-status " + (error ? "error" : "")}
        role={error ? "alert" : "status"}
      >
        {error ? (
          <CloudOff size={15} />
        ) : status.phase === "saving" ? (
          <LoaderCircle size={15} />
        ) : (
          <Cloud size={15} />
        )}
        <span>
          {status.message}
          {error && <small>Local changes are not yet saved to the shared database.</small>}
        </span>
        {error && (
          <>
            <button onClick={retry}>Retry save</button>
            <button onClick={reload}>Reload shared data</button>
          </>
        )}
      </aside>
    </>
  );
}
