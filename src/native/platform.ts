import { Capacitor } from "@capacitor/core";
import { App } from "@capacitor/app";
import { Haptics, ImpactStyle, NotificationType } from "@capacitor/haptics";
import { Network } from "@capacitor/network";
import { Preferences } from "@capacitor/preferences";
import { SplashScreen } from "@capacitor/splash-screen";
import { StatusBar, Style } from "@capacitor/status-bar";

/**
 * The native seam.
 *
 * Everything here degrades to a no-op on the web, so the same components run
 * in the browser and in the APK without branching at the call site.
 */
export const isNative = Capacitor.isNativePlatform();
export const platform = Capacitor.getPlatform();

/** Tablet-ish: drives the two-pane arena layout. */
export function isLargeScreen(): boolean {
  return Math.min(window.innerWidth, window.innerHeight) >= 600;
}

// ---- haptics ----------------------------------------------------------------

let hapticsEnabled = true;

export function setHaptics(on: boolean): void {
  hapticsEnabled = on;
}

/**
 * Touch feedback for the four events a student actually cares about. Kept
 * deliberately sparse — buzzing on every tap is noise, not feedback.
 */
export async function tap(kind: "select" | "correct" | "wrong" | "win"): Promise<void> {
  if (!isNative || !hapticsEnabled) return;
  try {
    switch (kind) {
      case "select":
        await Haptics.impact({ style: ImpactStyle.Light });
        break;
      case "correct":
        await Haptics.notification({ type: NotificationType.Success });
        break;
      case "wrong":
        await Haptics.notification({ type: NotificationType.Warning });
        break;
      case "win":
        await Haptics.impact({ style: ImpactStyle.Heavy });
        break;
    }
  } catch {
    /* haptics unavailable on this device — not worth surfacing */
  }
}

// ---- hardware back ----------------------------------------------------------

type BackHandler = () => boolean;

const backHandlers: BackHandler[] = [];

/**
 * Register a handler for the Android back button. Handlers run newest-first;
 * the first one to return true consumes the press. If none do, and we are on
 * the home screen, the app exits — which is what Android users expect.
 */
export function onBack(handler: BackHandler): () => void {
  backHandlers.unshift(handler);
  return () => {
    const index = backHandlers.indexOf(handler);
    if (index >= 0) backHandlers.splice(index, 1);
  };
}

export async function initBackButton(): Promise<void> {
  if (!isNative) return;
  await App.addListener("backButton", () => {
    for (const handler of backHandlers) {
      if (handler()) return;
    }
    void App.exitApp();
  });
}

// ---- lifecycle --------------------------------------------------------------

type StateHandler = (active: boolean) => void;
const stateHandlers: StateHandler[] = [];

export function onAppStateChange(handler: StateHandler): () => void {
  stateHandlers.push(handler);
  return () => {
    const index = stateHandlers.indexOf(handler);
    if (index >= 0) stateHandlers.splice(index, 1);
  };
}

// ---- network ----------------------------------------------------------------

let online = true;

export function isOnline(): boolean {
  return online;
}

// ---- durable storage --------------------------------------------------------

/**
 * localStorage in an Android WebView can be cleared by the system when
 * storage runs low. Progress is therefore mirrored into Preferences, which is
 * backed by SharedPreferences and survives. localStorage stays the working
 * copy so the engine needs no changes; this is the belt to its braces.
 */
const MIRROR_KEY = "lunyu-progress-mirror";

export async function mirrorProgress(serialised: string): Promise<void> {
  if (!isNative) return;
  try {
    await Preferences.set({ key: MIRROR_KEY, value: serialised });
  } catch {
    /* out of space — the localStorage copy is still authoritative */
  }
}

export async function readMirroredProgress(): Promise<string | null> {
  if (!isNative) return null;
  try {
    const { value } = await Preferences.get({ key: MIRROR_KEY });
    return value ?? null;
  } catch {
    return null;
  }
}

// ---- boot -------------------------------------------------------------------

export async function initNative(): Promise<void> {
  if (!isNative) return;

  try {
    await StatusBar.setStyle({ style: Style.Dark });
    await StatusBar.setBackgroundColor({ color: "#080c0c" });
  } catch {
    /* older devices without the status bar API */
  }

  try {
    const status = await Network.getStatus();
    online = status.connected;
    await Network.addListener("networkStatusChange", (status) => {
      online = status.connected;
    });
  } catch {
    /* assume online */
  }

  try {
    await App.addListener("appStateChange", ({ isActive }) => {
      for (const handler of stateHandlers) handler(isActive);
    });
  } catch {
    /* ignore */
  }

  await initBackButton();

  try {
    await SplashScreen.hide();
  } catch {
    /* ignore */
  }
}
