import { STORAGE_KEY } from "../engine";
import { isNative, mirrorProgress, readMirroredProgress } from "./platform";

/**
 * Learning-record durability on Android.
 *
 * The engine keeps progress in localStorage. Inside an Android WebView that
 * store is not guaranteed: the system can clear it under storage pressure,
 * and "clear cache" in some device settings takes it with it. Losing a term's
 * study because the phone was low on space is not an acceptable failure, so
 * every write is mirrored into SharedPreferences via Capacitor Preferences,
 * and the mirror is restored on launch when localStorage has come back empty.
 */

function parseUpdatedAt(raw: string | null): number {
  if (!raw) return 0;
  try {
    const value = JSON.parse(raw) as { updatedAt?: number };
    return Number(value?.updatedAt) || 0;
  } catch {
    return 0;
  }
}

/** Runs before the first render. */
export async function restoreProgressFromMirror(): Promise<void> {
  if (!isNative) return;
  try {
    const mirrored = await readMirroredProgress();
    if (!mirrored) return;

    const local = localStorage.getItem(STORAGE_KEY);
    // Restore when local is missing, or when the mirror is strictly newer —
    // which happens if a write landed in Preferences just before a crash.
    if (!local || parseUpdatedAt(mirrored) > parseUpdatedAt(local)) {
      localStorage.setItem(STORAGE_KEY, mirrored);
    }
  } catch {
    /* nothing recoverable — start from whatever localStorage holds */
  }
}

let pending: number | null = null;

/** Debounced: progress changes on every answer, SharedPreferences writes hit disk. */
export function scheduleMirror(): void {
  if (!isNative) return;
  if (pending !== null) window.clearTimeout(pending);
  pending = window.setTimeout(() => {
    pending = null;
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) void mirrorProgress(raw);
  }, 1200);
}

/** Flush immediately — used when the app goes to the background. */
export function flushMirror(): void {
  if (!isNative) return;
  if (pending !== null) {
    window.clearTimeout(pending);
    pending = null;
  }
  const raw = localStorage.getItem(STORAGE_KEY);
  if (raw) void mirrorProgress(raw);
}
