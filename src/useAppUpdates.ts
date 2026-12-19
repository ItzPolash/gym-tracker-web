import { useCallback, useEffect, useRef, useState } from "react";

const supported = import.meta.env.PROD && "serviceWorker" in navigator;
const initialController = supported ? navigator.serviceWorker.controller : null;

export function useAppUpdates(canReload: boolean) {
  const registration = useRef<Promise<ServiceWorkerRegistration> | null>(null);
  const checking = useRef<Promise<ServiceWorkerRegistration> | null>(null);
  const [offlineReady, setOfflineReady] = useState(!!initialController);
  const [updateReady, setUpdateReady] = useState(false);
  const [visible, setVisible] = useState(!document.hidden);
  const [checkingManually, setCheckingManually] = useState(false);
  const [status, setStatus] = useState("");

  const check = useCallback(async (manual = false) => {
    if (manual) {
      setCheckingManually(true);
      setStatus("");
    }
    try {
      if (!supported) {
        if (manual) setStatus("Update checks are unavailable in this browser.");
        return;
      }
      if (!navigator.onLine) {
        if (manual) setStatus("Connect to the internet to check for updates.");
        return;
      }
      if (!registration.current) {
        // Retain the existing scope and check worker scripts without HTTP
        // caching. A failed registration can be retried after reconnecting.
        registration.current = navigator.serviceWorker
          .register(`${import.meta.env.BASE_URL}sw.js`, {
            scope: import.meta.env.BASE_URL,
            updateViaCache: "none",
          })
          .catch((error) => {
            registration.current = null;
            throw error;
          });
      }
      const current = await registration.current;
      if (!checking.current) {
        checking.current = current.update().finally(() => {
          checking.current = null;
        });
      }
      const result = await checking.current;
      if (manual) {
        setStatus(
          result.installing || result.waiting
            ? "Downloading the latest version…"
            : "Update check complete.",
        );
      }
    } catch {
      if (manual)
        setStatus("Could not check for updates. Try again when online.");
      else if (!registration.current && !navigator.serviceWorker.controller)
        setStatus("Offline setup failed. Reconnect and reload.");
    } finally {
      if (manual) setCheckingManually(false);
    }
  }, []);

  useEffect(() => {
    if (!supported) return;
    const workers = navigator.serviceWorker;
    let controller = initialController;
    const controllerChanged = () => {
      const next = workers.controller;
      if (next) setOfflineReady(true);
      if (controller && next && controller !== next) {
        setUpdateReady(true);
      }
      controller = next;
    };
    const checkWhenVisible = () => {
      setVisible(!document.hidden);
      if (!document.hidden) void check();
    };
    workers.addEventListener("controllerchange", controllerChanged);
    controllerChanged();

    checkWhenVisible();
    window.addEventListener("focus", checkWhenVisible);
    window.addEventListener("online", checkWhenVisible);
    window.addEventListener("pageshow", checkWhenVisible);
    document.addEventListener("visibilitychange", checkWhenVisible);
    const interval = window.setInterval(checkWhenVisible, 5 * 60 * 1000);
    return () => {
      workers.removeEventListener("controllerchange", controllerChanged);
      window.removeEventListener("focus", checkWhenVisible);
      window.removeEventListener("online", checkWhenVisible);
      window.removeEventListener("pageshow", checkWhenVisible);
      document.removeEventListener("visibilitychange", checkWhenVisible);
      window.clearInterval(interval);
    };
  }, [check]);

  useEffect(() => {
    if (updateReady && visible && canReload) window.location.reload();
  }, [updateReady, visible, canReload]);

  return {
    offlineReady,
    updateReady,
    checkingManually,
    status,
    supported,
    checkForUpdates: () => void check(true),
    applyUpdate: () => window.location.reload(),
  };
}
