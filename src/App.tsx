import { useEffect, useRef, useState } from "react";
import { db, saveRoutine, deleteRoutine, saveSession, discard } from "./db";
import { type Routine, type Session, start } from "./model";
import { Routines } from "./Routines";
import { Workout } from "./Workout";
import { Home, History, Calendar } from "./Review";
import { Settings } from "./Settings";
import { useAppUpdates } from "./useAppUpdates";
import "./style.css";
export default function App() {
  const [routines, setRoutines] = useState<Routine[]>([]),
    [sessions, setSessions] = useState<Session[]>([]),
    [tab, setTab] = useState("Home"),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(true),
    [storageReady, setStorageReady] = useState(false),
    [busy, setBusy] = useState(false),
    [selected, setSelected] = useState<string | null>(null);
  const queue = useRef(Promise.resolve());
  const pending = useRef(0);
  const updates = useAppUpdates(
    tab === "Home" && !selected && !busy && !loading,
  );
  async function refresh() {
    try {
      const [r, s] = await db.transaction("r", db.routines, db.sessions, () =>
        Promise.all([db.routines.toArray(), db.sessions.toArray()]),
      );
      setRoutines(r.sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
      setSessions(s.sort((a, b) => b.startedAt.localeCompare(a.startedAt)));
      setStorageReady(true);
      setLoading(false);
    } catch (error) {
      setStorageReady(false);
      throw error;
    }
  }
  useEffect(() => {
    refresh().catch((e) => {
      setError(`Could not open local storage: ${e.message}`);
      setLoading(false);
    });
    const listener = () => void refresh().catch((e) => setError(e.message));
    window.addEventListener("focus", listener);
    return () => window.removeEventListener("focus", listener);
  }, []);
  function run(fn: () => Promise<unknown>): Promise<boolean> {
    pending.current++;
    setBusy(true);
    const result = queue.current.then(async () => {
      try {
        await fn();
        await refresh();
        setError("");
        return true;
      } catch (e) {
        setError((e as Error).message);
        return false;
      }
    });
    queue.current = result.then(() => {});
    void queue.current.then(() => {
      pending.current--;
      if (!pending.current) setBusy(false);
    });
    return result;
  }
  const onOpen = (s: Session) => {
    setSelected(s.id);
    window.scrollTo(0, 0);
  };
  const selectedSession = sessions.find((s) => s.id === selected);
  return (
    <>
      <header>
        <a
          className="brand"
          href="#"
          aria-label="Go to Home"
          onClick={(event) => {
            event.preventDefault();
            setTab("Home");
            setSelected(null);
            window.scrollTo(0, 0);
          }}
        >
          ◈
        </a>
      </header>
      <main>
        {updates.updateReady &&
          (selected || (tab !== "Home" && tab !== "Settings")) && (
            <p role="status" className="notice">
              Update ready. Return to Home after saving your work to apply it.
            </p>
          )}
        {error && (
          <div role="alert" className="error">
            {error}
            <button
              onClick={() => void refresh().catch((e) => setError(e.message))}
            >
              Retry
            </button>
          </div>
        )}
        {loading ? (
          <p>Opening your training…</p>
        ) : selectedSession ? (
          <Workout
            session={selectedSession}
            routines={routines}
            sessions={sessions}
            busy={busy}
            onBack={() => setSelected(null)}
            onEdit={(fn) =>
              void run(async () => {
                const s = await db.sessions.get(selectedSession.id);
                if (!s) throw Error("Workout not found.");
                fn(s);
                await saveSession(s);
              })
            }
            onDiscard={() =>
              void run(async () => {
                await discard(selectedSession);
                setSelected(null);
              })
            }
          />
        ) : tab === "Home" ? (
          <Home
            sessions={sessions}
            routines={routines}
            onOpen={onOpen}
            onRoutines={() => setTab("Routines")}
          />
        ) : tab === "History" ? (
          <History sessions={sessions} onOpen={onOpen} />
        ) : tab === "Calendar" ? (
          <Calendar sessions={sessions} onOpen={onOpen} />
        ) : tab === "Settings" ? null : (
          <Routines
            routines={routines}
            busy={busy}
            onSave={(r) => run(() => saveRoutine(r))}
            onDelete={(id) => void run(() => deleteRoutine(id))}
            onStart={(r) =>
              void run(async () => {
                const s = start(r, await db.sessions.toArray());
                await saveSession(s);
                onOpen(s);
              })
            }
          />
        )}
        <div hidden={tab !== "Settings" || !!selected}>
          <Settings
            run={run}
            busy={busy}
            backupData={storageReady ? { routines, sessions } : null}
            onRestored={() => setSelected(null)}
            updates={updates}
          />
        </div>
      </main>
      <nav aria-label="Main navigation">
        {[
          ["Home", "⌂"],
          ["Routines", "▤"],
          ["History", "◷"],
          ["Calendar", "▦"],
          ["Settings", "⚙"],
        ].map(([name, icon]) => (
          <button
            key={name}
            aria-current={tab === name && !selected ? "page" : undefined}
            onClick={() => {
              setTab(name);
              setSelected(null);
              window.scrollTo(0, 0);
            }}
          >
            <span aria-hidden="true">{icon}</span>
            {name}
          </button>
        ))}
      </nav>
    </>
  );
}
