import { useEffect, useState } from "react";
import { Download, RefreshCw, ShieldCheck } from "lucide-react";
import {
  checkForUpdate,
  getUpdateState,
  openAvailableUpdate,
  subscribeToUpdates,
  type UpdateState,
} from "../../native/update";

function statusText(state: UpdateState): string {
  switch (state.phase) {
    case "checking":
      return "正在檢查…";
    case "preparing":
      return state.message || "正在下載並驗證 APK…";
    case "available":
      return state.message || `有新版 v${state.manifest?.version}`;
    case "current":
      return "已是最新版";
    case "offline":
    case "error":
      return state.message || "暫時無法檢查";
    default:
      return "啟動與回到前台時自動檢查";
  }
}

function useUpdateState(): UpdateState {
  const [state, setState] = useState(getUpdateState());
  useEffect(() => subscribeToUpdates(setState), []);
  return state;
}

export function AppUpdatePanel() {
  const state = useUpdateState();
  return (
    <section className="panel update-panel">
      <div className="panel-title">
        <ShieldCheck size={15} />
        應用更新
        <strong>v{state.installedVersion}</strong>
      </div>
      <p>{statusText(state)}</p>
      <div className="update-actions">
        <button
          type="button"
          onClick={() => void checkForUpdate(true)}
          disabled={state.phase === "checking" || state.phase === "preparing"}
        >
          <RefreshCw size={14} />
          立即檢查
        </button>
        {state.phase === "available" && (
          <button type="button" className="primary" onClick={() => void openAvailableUpdate()}>
            <Download size={14} />
            下載 v{state.manifest?.version}
          </button>
        )}
      </div>
      {state.manifest?.sha256 && (
        <small title={state.manifest.sha256}>
          校驗 {state.manifest.sha256.slice(0, 12)}… · {(state.manifest.size / 1024 / 1024).toFixed(1)} MB
        </small>
      )}
    </section>
  );
}

export function AppUpdateBanner() {
  const state = useUpdateState();
  const [dismissedVersion, setDismissedVersion] = useState("");
  if (state.phase !== "available" || !state.manifest || dismissedVersion === state.manifest.version) return null;

  return (
    <aside className="update-banner" role="status" aria-label="有新版義戰論語">
      <span>
        <strong>新版 v{state.manifest.version}</strong>
        <small>已通過 R2 版本與校驗資料自檢</small>
      </span>
      <button type="button" onClick={() => void openAvailableUpdate(state.manifest)}>
        下載
      </button>
      <button type="button" className="dismiss" onClick={() => setDismissedVersion(state.manifest!.version)}>
        稍後
      </button>
    </aside>
  );
}
