"use client";

import { useEffect, useState } from "react";

// Haelt den Handybildschirm wach, damit beim Buzzern niemand erst entsperren
// muss. Gibt true zurueck, wenn das auf diesem Geraet nicht klappt.
export function useWakeLock(active: boolean) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!active) return;

    let lock: WakeLockSentinel | null = null;
    let requesting = false;
    let stopped = false;

    async function request() {
      if (requesting || (lock && !lock.released)) return;
      if (document.visibilityState !== "visible") return;

      requesting = true;
      try {
        lock = await navigator.wakeLock.request("screen");
        if (stopped) await lock.release();
        else setFailed(false);
      } catch {
        // Nicht unterstuetzt oder vom Stromsparmodus abgelehnt.
        if (!stopped) setFailed(true);
      }
      requesting = false;
    }

    // Beim Wechsel der App gibt der Browser die Sperre frei.
    document.addEventListener("visibilitychange", request);
    window.addEventListener("pointerdown", request);
    request();

    return () => {
      stopped = true;
      document.removeEventListener("visibilitychange", request);
      window.removeEventListener("pointerdown", request);
      lock?.release().catch(() => {});
    };
  }, [active]);

  return failed;
}
