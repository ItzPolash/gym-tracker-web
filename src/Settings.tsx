import { useEffect, useState } from "react";
import type { useAppUpdates } from "./useAppUpdates";
import { restoreBackup, validateBackup, type BackupData } from "./backup";
import {
  downloadBackup,
  makeBackupFile,
  saveBackupToFiles,
} from "./backupFile";
type Appearance = "system" | "light" | "dark";
export function Settings({
  run,
  busy,
  backupData,
  onRestored,
  updates,
}: {
  run: (fn: () => Promise<unknown>) => Promise<boolean>;
  busy: boolean;
  backupData: BackupData | null;
  onRestored: () => void;
  updates: ReturnType<typeof useAppUpdates>;
}) {
  const [appearance, setAppearance] = useState<Appearance>(() => {
      try {
        return (localStorage.getItem("appearance") as Appearance) || "system";
      } catch {
        return "system";
      }
    }),
    [message, setMessage] = useState(""),
    [fileMessage, setFileMessage] = useState(""),
    [savingFile, setSavingFile] = useState(false),
    [online, setOnline] = useState(navigator.onLine),
    [persistent, setPersistent] = useState(false);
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
          {updates.offlineReady
            ? "Ready for offline use"
            : updates.supported
              ? "Preparing offline app — keep this page open online"
              : "Offline installation unavailable"}
        </p>
        <p className="muted">
          Updates are checked automatically when you open the app online. Return
          to Home to apply a downloaded update.
        </p>
        <button
          disabled={
            !online ||
            !updates.supported ||
            updates.checkingManually ||
            savingFile
          }
          onClick={updates.checkForUpdates}
        >
          {updates.checkingManually ? "Checking…" : "Check for updates"}
        </button>
        {updates.updateReady && (
          <>
            <p className="muted">
              An update is ready. Finish editing and save your work before
              reloading.
            </p>
            <button disabled={busy || savingFile} onClick={updates.applyUpdate}>
              Apply update
            </button>
          </>
        )}
        {updates.status && (
          <p role="status" className="notice">
            {updates.status}
          </p>
        )}
      </article>
      <article className="card">
        <h2>Local backup file</h2>
        <p className="muted">
          Your workouts save automatically on this device. To keep a separate
          copy, choose a file or folder. On iPhone, choose Save to Files in the
          share sheet, then select On My iPhone or another location. Tap Save to
          Files again whenever you want to update that backup.
        </p>
        <div className="button-row">
          <button
            className="primary"
            disabled={busy || savingFile || !backupData}
            onClick={async () => {
              if (!backupData) return;
              setSavingFile(true);
              setFileMessage("");
              try {
                // The file picker and share sheet must open from the tap itself.
                setFileMessage(
                  await saveBackupToFiles(makeBackupFile(backupData)),
                );
              } catch (error) {
                setFileMessage(
                  error instanceof DOMException && error.name === "AbortError"
                    ? "File save cancelled."
                    : "Could not save the file. Try again or use Download backup.",
                );
              } finally {
                setSavingFile(false);
              }
            }}
          >
            {savingFile ? "Saving…" : "Save to Files"}
          </button>
          <button
            disabled={busy || savingFile || !backupData}
            onClick={() => {
              if (!backupData) return;
              downloadBackup(
                makeBackupFile(backupData),
                `gym-track-${new Date().toISOString().slice(0, 10)}.json`,
              );
              setFileMessage("Backup downloaded. Save it in Files.");
            }}
          >
            Download backup
          </button>
        </div>
        {fileMessage && (
          <p role="status" className="notice">
            {fileMessage}
          </p>
        )}
        <label>
          Restore a Gym Track backup file
          <input
            type="file"
            accept=".json,.txt,application/json,text/plain"
            disabled={busy || savingFile}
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
