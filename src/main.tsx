import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import { GameProvider } from "./state/GameProvider";
import "./styles/index.css";
import "./styles/native.css";
import { initTheme } from "./lib/theme";
import { initNative, isNative, platform, isLargeScreen } from "./native/platform";
import { restoreProgressFromMirror } from "./native/persistence";
import { startAutomaticUpdateChecks } from "./native/update";

initTheme();

// Marks the document so CSS can target the app build without media queries:
// the phone layout must apply on a tablet in portrait too.
document.documentElement.dataset.platform = platform;
if (isNative) document.documentElement.dataset.native = "true";
if (isLargeScreen()) document.documentElement.dataset.large = "true";

window.addEventListener("resize", () => {
  if (isLargeScreen()) document.documentElement.dataset.large = "true";
  else delete document.documentElement.dataset.large;
});

async function mount() {
  const root = document.getElementById("root");
  if (!root) return;

  // If the WebView's localStorage was evicted, restore from SharedPreferences
  // *before* the reducer reads it, so a student never opens the app to find
  // their progress gone.
  await restoreProgressFromMirror();

  createRoot(root).render(
    <StrictMode>
      <GameProvider>
        <App />
      </GameProvider>
    </StrictMode>,
  );

  void initNative().then(startAutomaticUpdateChecks);
}

if (document.readyState === "loading" && !document.getElementById("root")) {
  document.addEventListener("DOMContentLoaded", () => void mount(), { once: true });
} else {
  void mount();
}
