import type { CapacitorConfig } from "@capacitor/cli";

/**
 * The whole app — 512 passages, 楊伯峻's translation and notes, and the
 * authored question bank — is compiled into the bundle, so the app opens and
 * plays with no network at all. The network is used only for the optional
 * User Center login, progress sync and leaderboard.
 */
const config: CapacitorConfig = {
  appId: "net.bdfz.lunyu",
  appName: "義戰論語",
  webDir: "dist",
  android: {
    // The arena artwork is dark; a light background flashes on cold start.
    backgroundColor: "#080c0c",
    allowMixedContent: false,
    captureInput: true,
    webContentsDebuggingEnabled: false,
  },
  server: {
    // Keep the bundled app on the canonical first-party origin. User Center
    // accepts this return URL and its HttpOnly .bdfz.net session cookie can
    // then be used by the existing CORS-protected sync APIs.
    hostname: "ly.bdfz.net",
    androidScheme: "https",
    // Authentication is the sole remote page allowed inside the app WebView.
    // Every other external link continues to leave the app.
    allowNavigation: ["my.bdfz.net"],
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 600,
      launchAutoHide: true,
      backgroundColor: "#080c0c",
      androidScaleType: "CENTER_CROP",
      showSpinner: false,
      splashFullScreen: true,
      splashImmersive: false,
    },
    StatusBar: {
      style: "DARK",
      backgroundColor: "#080c0c",
      overlaysWebView: false,
    },
  },
};

export default config;
