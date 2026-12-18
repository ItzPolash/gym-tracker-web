import { useEffect, useState } from "react";
import { useRegisterSW } from "virtual:pwa-register/react";
import { exportBackup, restoreBackup, validateBackup } from "./backup";
type Appearance = "system" | "light" | "dark";
export function Settings({
  run,
  busy,
  onRestored,
}: {
  run: (fn: () => Promise<unknown>) => Promise<boolean>;
  busy: boolean;
  onRestored: () => void;
}) {
  const [appearance, setAppearance] = useState<Appearance>(() => {
      try {
        return (localStorage.getItem("appearance") as Appearance) || "system";
      } catch {
        return "system";
      }
    }),
    [message, setMessage] = useState(""),
    [online, setOnline] = useState(navigator.onLine),
    [persistent, setPersistent] = useState(false);
  const {
    offlineReady: [offlineReady],
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisterError(e) {
      setMessage(`Offline setup failed: ${e.message}. Reconnect and reload.`);
    },
  });
  useEffect(() => {
    const media = matchMedia("(prefers-color-scheme: light)");
    const apply = () =>
      document.documentElement.classList.toggle(
        "light",
        appearance === "light" || (appearance === "system" && media.matches),
      );
    apply();
    media.addEventListener("change", apply);
    try {
      localStorage.setItem("appearance", appearance);
    } catch {
      /* Appearance still works for this session. */
    }
    return () => media.removeEventListener("change", apply);
  }, [appearance]);
  useEffect(() => {
    const listener = () => setOnline(navigator.onLine);
    window.addEventListener("online", listener);
    window.addEventListener("offline", listener);
    navigator.storage
      ?.persisted?.()
      .then(setPersistent)
      .catch(() => {});
    return () => {
      window.removeEventListener("online", listener);
      window.removeEventListener("offline", listener);
    };
  }, []);
  return (
    <section>
      <p className="eyebrow">MAKE IT YOURS</p>
      <h1>Settings</h1>
      <article className="card">
        <h2>Appearance</h2>
        <label htmlFor="appearance-theme">
          Theme
          <select
            id="appearance-theme"
            aria-label="Theme"
            value={appearance}
            onChange={(e) => setAppearance(e.target.value as Appearance)}
          >
            <option value="system">Follow iPhone appearance</option>
            <option value="dark">Dark</option>
            <option value="light">Light</option>
          </select>
        </label>
      </article>
      <article className="card">
        <h2>Install & use offline</h2>
        <p className="muted">
          In Safari, open Share → Add to Home Screen. Open Gym Track from its
          new icon while online once, and wait for offline setup to finish.
        </p>
        <p role="status" className="notice">
          {online ? "Online" : "Offline"} ·{" "}
          {offlineReady
            ? "Ready for offline use"
            : navigator.serviceWorker?.controller
              ? "Offline app installed"
              : "Preparing offline app — keep this page open online"}
        </p>
        {needRefresh && (
          <>
            <p className="muted">
              An update is ready. Finish editing and save your work before
              reloading.
            </p>
            <button
              disabled={busy}
              onClick={() => {
                if (
                  confirm(
                    "Reload to apply the update? Saved workouts will remain on this device.",
                  )
                )
                  void updateServiceWorker(true);
              }}
            >
              Apply update
            </button>
          </>
        )}
      </article>
      <article className="card">
        <h2>Backup & restore</h2>
        <p className="muted">
          Your workouts stay in this browser on this device. Save JSON backups
          to Files regularly, especially before clearing website data or
          changing phones.
        </p>
        <button
          disabled={busy}
          onClick={() =>
            void run(async () => {
              const backup = await exportBackup();
              const blob = new Blob([JSON.stringify(backup, null, 2)], {
                type: "application/json",
              });
              const url = URL.createObjectURL(blob);
              const a = document.createElement("a");
              a.href = url;
              a.download = `gym-track-${new Date().toISOString().slice(0, 10)}.json`;
              a.click();
              setTimeout(() => URL.revokeObjectURL(url), 30000);
              setMessage("Backup downloaded. Save it in Files.");
            })
          }
        >
          Export backup
        </button>
        <label>
          Restore a Gym Track JSON backup
          <input
            type="file"
            accept=".json,application/json"
            disabled={busy}
            onChange={async (e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (!file) return;
              await run(async () => {
                if (file.size > 25 * 1024 * 1024)
                  throw Error("Backup exceeds the 25 MB import limit.");
                const b = validateBackup(JSON.parse(await file.text()));
                if (
                  !confirm(
                    `Replace ALL current data with ${b.routines.length} routines and ${b.sessions.length} workouts from this backup? Export your current data first. Duplicate IDs within the file are rejected.`,
                  )
                )
                  return;
                await restoreBackup(b);
                setMessage("Backup restored successfully.");
                onRestored();
              });
            }}
          />
        </label>
        <p className="muted">
          Restore replaces the database in one transaction. Invalid files leave
          existing data untouched. Native iOS data needs an export from the
          Swift app first; see the repository’s migration guide.
        </p>
      </article>
      <article className="card">
        <h2>Device storage</h2>
        <p className="muted">
          {persistent
            ? "Persistent storage is enabled."
            : "Request persistent storage to reduce automatic eviction. Backups are still needed; clearing website data deletes your workouts."}
        </p>
        <button
          onClick={() =>
            void run(async () => {
              const result = await navigator.storage?.persist?.();
              setPersistent(!!result);
              setMessage(
                result
                  ? "Persistent storage enabled."
                  : "This browser did not grant persistent storage. Keep regular backups.",
              );
            })
          }
        >
          Request persistent storage
        </button>
      </article>
      {message && (
        <p role="status" className="notice">
          {message}
        </p>
      )}
      <footer>Gym Track · No account needed · No workout data uploaded</footer>
    </section>
  );
}
