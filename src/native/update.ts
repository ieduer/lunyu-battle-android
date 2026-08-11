import { App } from "@capacitor/app";
import { registerPlugin } from "@capacitor/core";
import { Preferences } from "@capacitor/preferences";
import { isNative, onAppStateChange } from "./platform";

export const UPDATE_MANIFEST_URL = "https://img.bdfz.net/apps/lunyu-battle/latest.json";
export const CURRENT_VERSION = "1.1.3";
export const CURRENT_VERSION_CODE = 5;

const APP_ID = "net.bdfz.lunyu";
const LAST_CHECK_KEY = "lunyu-update-last-check";
const CHECK_INTERVAL_MS = 6 * 60 * 60 * 1000;
const TIMEOUT_MS = 8_000;
const MAX_MANIFEST_BYTES = 16_384;

interface VerifiedApkUpdaterPlugin {
  install(options: {
    appId: string;
    version: string;
    versionCode: number;
    apkUrl: string;
    sha256: string;
    size: number;
  }): Promise<{
    status: "permission_required" | "installer_opened";
    replacement: true;
  }>;
}

const VerifiedApkUpdater = registerPlugin<VerifiedApkUpdaterPlugin>("VerifiedApkUpdater");

export interface UpdateManifest {
  schema: "bdfz-android-update-v1";
  appId: typeof APP_ID;
  version: string;
  versionCode: number;
  minAndroidApi: number;
  apkUrl: string;
  sha256: string;
  size: number;
  publishedAt: string;
  releaseNotes: string[];
  mandatory: boolean;
}

export type UpdatePhase =
  | "idle"
  | "checking"
  | "preparing"
  | "current"
  | "available"
  | "offline"
  | "error";

export interface UpdateState {
  phase: UpdatePhase;
  installedVersion: string;
  installedVersionCode: number;
  checkedAt?: number;
  manifest?: UpdateManifest;
  message?: string;
}

let updateState: UpdateState = {
  phase: "idle",
  installedVersion: CURRENT_VERSION,
  installedVersionCode: CURRENT_VERSION_CODE,
};
let inFlight: Promise<UpdateState> | null = null;
const listeners = new Set<(state: UpdateState) => void>();

function publish(next: UpdateState): UpdateState {
  updateState = next;
  for (const listener of listeners) listener(next);
  return next;
}

export function getUpdateState(): UpdateState {
  return updateState;
}

export function subscribeToUpdates(listener: (state: UpdateState) => void): () => void {
  listeners.add(listener);
  listener(updateState);
  return () => {
    listeners.delete(listener);
  };
}

function validateManifest(value: unknown): UpdateManifest {
  const item = value as Partial<UpdateManifest> | null;
  if (!item || item.schema !== "bdfz-android-update-v1" || item.appId !== APP_ID) {
    throw new Error("更新資料格式不符");
  }
  if (!/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(String(item.version || ""))) {
    throw new Error("更新版本格式不符");
  }
  if (!Number.isSafeInteger(item.versionCode) || Number(item.versionCode) < 1) {
    throw new Error("更新版本代碼不符");
  }
  if (!Number.isSafeInteger(item.minAndroidApi) || Number(item.minAndroidApi) < 23) {
    throw new Error("Android 最低版本不符");
  }
  if (!Number.isSafeInteger(item.size) || Number(item.size) < 1) {
    throw new Error("APK 大小不符");
  }
  if (!/^[a-f0-9]{64}$/.test(String(item.sha256 || ""))) {
    throw new Error("APK 校驗值不符");
  }
  const apk = new URL(String(item.apkUrl || ""));
  if (
    apk.protocol !== "https:"
    || apk.hostname !== "img.bdfz.net"
    || !apk.pathname.startsWith("/apps/lunyu-battle/")
    || !apk.pathname.endsWith(".apk")
  ) {
    throw new Error("APK 下載地址不受信任");
  }
  if (!item.publishedAt || Number.isNaN(Date.parse(item.publishedAt))) {
    throw new Error("更新發布時間不符");
  }
  if (
    !Array.isArray(item.releaseNotes)
    || item.releaseNotes.length > 8
    || item.releaseNotes.some((note) => typeof note !== "string" || note.length > 120)
  ) {
    throw new Error("更新說明格式不符");
  }
  if (typeof item.mandatory !== "boolean") {
    throw new Error("更新策略格式不符");
  }
  return item as UpdateManifest;
}

async function installedBuild(): Promise<{ version: string; code: number }> {
  if (!isNative) return { version: CURRENT_VERSION, code: CURRENT_VERSION_CODE };
  try {
    const info = await App.getInfo();
    const code = Number(info.build);
    return {
      version: info.version || CURRENT_VERSION,
      code: Number.isSafeInteger(code) && code > 0 ? code : CURRENT_VERSION_CODE,
    };
  } catch {
    return { version: CURRENT_VERSION, code: CURRENT_VERSION_CODE };
  }
}

async function previousCheck(): Promise<number> {
  if (!isNative) return 0;
  try {
    const { value } = await Preferences.get({ key: LAST_CHECK_KEY });
    return Number(value) || 0;
  } catch {
    return 0;
  }
}

async function rememberCheck(at: number): Promise<void> {
  if (!isNative) return;
  try {
    await Preferences.set({ key: LAST_CHECK_KEY, value: String(at) });
  } catch {
    /* A failed timestamp write must not block the version check. */
  }
}

export async function checkForUpdate(force = false): Promise<UpdateState> {
  if (inFlight) return inFlight;

  inFlight = (async () => {
    const installed = await installedBuild();
    const now = Date.now();
    const last = await previousCheck();
    if (!force && last > 0 && now - last < CHECK_INTERVAL_MS) {
      return publish({
        ...updateState,
        installedVersion: installed.version,
        installedVersionCode: installed.code,
      });
    }

    publish({
      phase: "checking",
      installedVersion: installed.version,
      installedVersionCode: installed.code,
    });

    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), TIMEOUT_MS);
    try {
      const response = await fetch(UPDATE_MANIFEST_URL, {
        cache: "no-store",
        headers: { Accept: "application/json" },
        signal: controller.signal,
      });
      if (!response.ok) throw new Error(`更新服務回應 ${response.status}`);
      const announced = Number(response.headers.get("content-length") || 0);
      if (announced > MAX_MANIFEST_BYTES) throw new Error("更新資料過大");
      const raw = await response.text();
      if (new TextEncoder().encode(raw).byteLength > MAX_MANIFEST_BYTES) {
        throw new Error("更新資料過大");
      }
      const manifest = validateManifest(JSON.parse(raw));
      await rememberCheck(now);
      return publish({
        phase: manifest.versionCode > installed.code ? "available" : "current",
        installedVersion: installed.version,
        installedVersionCode: installed.code,
        checkedAt: now,
        manifest,
      });
    } catch (error) {
      const offline = typeof navigator !== "undefined" && navigator.onLine === false;
      return publish({
        phase: offline ? "offline" : "error",
        installedVersion: installed.version,
        installedVersionCode: installed.code,
        checkedAt: now,
        message: offline
          ? "目前離線，學習功能不受影響。"
          : error instanceof Error
            ? error.message
            : "暫時無法檢查更新",
      });
    } finally {
      window.clearTimeout(timeout);
    }
  })();

  try {
    return await inFlight;
  } finally {
    inFlight = null;
  }
}

export async function openAvailableUpdate(manifest = updateState.manifest): Promise<void> {
  if (!manifest) return;
  if (!isNative) {
    window.open(manifest.apkUrl, "_blank", "noopener,noreferrer");
    return;
  }

  const installed = await installedBuild();
  if (manifest.versionCode <= installed.code) {
    publish({
      phase: "current",
      installedVersion: installed.version,
      installedVersionCode: installed.code,
      checkedAt: Date.now(),
      manifest,
    });
    return;
  }

  publish({
    phase: "preparing",
    installedVersion: installed.version,
    installedVersionCode: installed.code,
    checkedAt: updateState.checkedAt,
    manifest,
    message: "正在下載並驗證同包名、版本、簽名與校驗值…",
  });

  try {
    const result = await VerifiedApkUpdater.install({
      appId: manifest.appId,
      version: manifest.version,
      versionCode: manifest.versionCode,
      apkUrl: manifest.apkUrl,
      sha256: manifest.sha256,
      size: manifest.size,
    });
    publish({
      phase: "available",
      installedVersion: installed.version,
      installedVersionCode: installed.code,
      checkedAt: updateState.checkedAt,
      manifest,
      message: result.status === "permission_required"
        ? "APK 已驗證為同一應用；允許此 App 安裝後再點一次更新。"
        : "APK 已驗證為同一應用；請在 Android 畫面確認更新。",
    });
  } catch (error) {
    publish({
      phase: "available",
      installedVersion: installed.version,
      installedVersionCode: installed.code,
      checkedAt: updateState.checkedAt,
      manifest,
      message: error instanceof Error ? error.message : "APK 驗證或安裝準備失敗",
    });
  }
}

let automaticChecksStarted = false;

export function startAutomaticUpdateChecks(): void {
  if (!isNative || automaticChecksStarted) return;
  automaticChecksStarted = true;
  void checkForUpdate(false);
  onAppStateChange((active) => {
    if (active) void checkForUpdate(false);
  });
}
