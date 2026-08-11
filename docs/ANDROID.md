# Android edition — design notes

This release line is a bundled Capacitor/WebView client, not a remote URL
wrapper: the learning engine, corpus and question bank ship inside the APK, and
the phone/tablet interaction was designed separately. It does not satisfy the
workspace's native-core standard for a new or materially rebuilt App; that
architectural limitation must remain explicit until a true platform-native
successor is accepted.

---

## 1. The first screen

Android users open an app to *do* something, not to choose where to begin.
今日 answers four questions before any decision is required:

- **Where am I** — 學階 (rank), the gates cleared toward the next rank, chapters
  mastered out of 512, whole-book percentage, day streak.
- **What is there to do** — one primary button, `下一步`, which picks the most
  useful thing right now: overdue reviews first, then the 攻錯 queue of missed
  gates, then the weakest concept, then the next chapter in the route.
- **How am I growing** — the rank bar and the three daily quests.
- **What is next** — the goal card names the chapter or concept and says why.

There is exactly one primary action. 複習 / 攻錯 / 新章 sit below it as
secondary shortcuts, and both are disabled when they would do nothing, so the
student is never offered a button that leads to an empty screen.

## 2. Navigation

A four-item bottom tab bar — 今日 · 學程 · 圖譜 · 我 — keeps the daily task,
route, knowledge map and personal record visible without turning 對戰 into a
second way to enter the same learning flow. Challenges start from 今日 or the
route and replace the tab bar with three explicit controls: 牌組 · 證據 · 返回.

**Hardware back** is handled explicitly, in the order an Android user expects:

1. a challenge is open → close it
2. a drawer is open → close it
3. in the arena → back to 今日
4. on a secondary tab → back to 今日
5. on 今日 → exit the app

Never a dead press, and never an unexpected exit mid-question.
Implementation: `src/native/platform.ts` (`onBack`) and the handler in
`src/App.tsx`.

## 3. Touch

- Answer options are **56dp** tall, above Android's 48dp minimum, because they
  are the most-tapped surface in the app and a mis-tap costs a question.
- Every tab, quick action, chapter cell and concept node is at least 48dp.
- Press states use `scale(0.985)` plus a brightness lift. On touch there is no
  hover, so the press state is the only confirmation that the tap registered.
- Text selection and the long-press callout are disabled app-wide — except on
  the original text, the translation and 楊伯峻's notes, which students copy.
- The tap highlight rectangle is removed; the press state replaces it.

## 4. Haptics

Four events only, because a buzz on every tap stops being information:

| Event | Feedback |
|---|---|
| tab change | light impact |
| correct answer | success notification |
| wrong answer | warning notification |
| chapter mastered | heavy impact |

The answer haptic fires from the locally-computed result rather than waiting on
a state update, so it lands with the tap.

## 5. Offline

The app is offline-first, not offline-tolerant. All 512 chapters, the
translation, the notes and the entire question bank are compiled into the
bundle. Cold start does no network I/O, and every gate in the game is playable
with the radio off.

The network is used only for optional extras:

| Feature | Offline behaviour |
|---|---|
| study, all four gates | fully available |
| progress, streaks, achievements | fully available, stored on device |
| user-centre sign-in | unavailable; the app stays anonymous |
| progress sync / leaderboard | queued as no-ops; local progress is authoritative |

Connectivity is watched through `@capacitor/network` and surfaced as a small
chip rather than a modal, since being offline does not block anything.

## 6. Learning-record persistence

The engine keeps progress in `localStorage`. Inside an Android WebView that is
**not durable**: the system may clear it under storage pressure, and some
devices' "clear cache" takes it with them. Losing a term's study to a low-space
event is not an acceptable failure.

So every write is mirrored into `SharedPreferences` via
`@capacitor/preferences`:

- writes are debounced 1.2s (progress changes on every answer; SharedPreferences
  hits disk),
- the mirror is flushed immediately when the app is backgrounded, because
  Android can kill the process from there without warning,
- on launch, before the first render, the mirror is restored if `localStorage`
  is empty **or** the mirror is strictly newer — which happens when a write
  landed just before a crash.

`localStorage` stays the working copy, so the engine needs no Android-specific
code. See `src/native/persistence.ts`.

`android:allowBackup="true"` additionally lets Android's own backup carry the
record to a new device.

## 7. Tablets

At a smallest-width of 600dp or more the arena switches to **two panes**: the
passage and the card hand on the left, 楊伯峻's evidence permanently on the
right. On a phone the evidence is a drawer students forget to open; on a tablet
there is room for it to simply be there, which changes how the notes get used.

The chapter map moves out of the arena on a tablet — it is reachable from 學程
and 圖譜, and the second pane is worth more than a third rail.

Layout is driven by a `data-large` attribute on `<html>`, refreshed on resize,
rather than by media queries alone, so a tablet held in portrait still gets the
tablet treatment.

## 8. Performance

Two changes make the largest difference on mid-range hardware:

- **`background-attachment: fixed` is disabled.** In an Android WebView it
  forces a full-screen repaint on every scroll frame. It was the single biggest
  scroll cost in the app and buys nothing at phone size.
- **`backdrop-filter` is dropped from the tab bars.** It is expensive on
  mid-range GPUs, and the bars sit on a near-opaque background anyway.

Also: R8 with `shrinkResources` on release builds, and
`prefers-reduced-motion` respected from the system setting rather than a
bespoke in-app toggle.

## 9. Self-update

The native build reads
`https://img.bdfz.net/apps/lunyu-battle/latest.json` at launch, after returning
to the foreground, and on demand. Automatic checks are limited to once every
six hours. The manifest is capped at 16 KiB and must match the
`bdfz-android-update-v1` schema, package id `net.bdfz.lunyu`, a higher numeric
version code, Android API floor, exact byte size, SHA-256 and a fixed
`img.bdfz.net/apps/lunyu-battle/` HTTPS APK path.

From v1.1.3 onward, the App downloads a candidate into its private cache, then
fails closed unless all of these match: exact immutable URL pattern, byte size,
SHA-256, package id, exact higher `versionCode`, and the complete installed
signer set. Only then does it open Android's per-source consent screen and
replacement installer. It never silently installs or backgrounds an install.
Publishing and rollback order is defined in `docs/OPERATIONS.md`.

## 10. Test matrix

Run before every release.

### v1.1.1 results

Tested on a physical OnePlus IN2020 (Android 11 / API 30, 1080×2376, density
450) and a dedicated Pixel Tablet API 35 arm64 AVD (2560×1600, density 320,
SwiftShader). The real-account checks used the canonical environment account
without writing credentials to arguments, output, screenshots or repository
files.

| Test | Result |
|---|---|
| Upgrade from installed v1.1.0 | ✅ `adb install -r`; first-install time unchanged; paper-theme canary retained |
| Signature | ✅ v1 + v2 + v3 schemes verify |
| Launcher name / icon | ✅ 義戰論語, adaptive icon |
| First launch with no account | ✅ reaches 今日, anonymous |
| Black / paper themes | ✅ black `#000` / `rgb(237,237,237)` text; paper `#fff` / `rgb(30,30,30)` text |
| Simplified navigation | ✅ 今日 · 學程 · 圖譜 · 我; challenge has 牌組 · 證據 · 返回 |
| 今日 shows rank, progress, quests, next goal | ✅ |
| Goal button enters the arena on the right passage | ✅ 學而 1.1 |
| Gate presents a question and accepts an answer | ✅ 通文 and 辨惑 both verified |
| Per-option diagnosis on a wrong answer | ✅ all distractors show their `why` |
| Concept-routed items labelled | ✅ `概念題 · 不限本章` renders |
| Auto-advance to the next gate | ✅ |
| Progress survives upgrade + relaunch | ✅ streak 1 and 攻錯 1 retained from v1.0.0 |
| **Progress survives a localStorage wipe** | ✅ see below |
| 學程 / 圖譜 / 我 render and navigate | ✅ |
| Back button order (§2) | ✅ closes challenge, then leaves arena |
| Rotation preserves state | ✅ landscape reflows, same question |
| Airplane mode | ✅ launches, studies, answers; no crash, no dialog |
| Update manifest | ✅ v1.1.1 metadata validates `b186c2a651c1…` / 12,575,703 bytes |
| Airplane-mode cold start | ✅ bundled app, four tabs and daily work render with `navigator.onLine=false` |
| Real login return and sync | ✅ physical API 30 + tablet API 35 acceptance builds; session, writes and server readback pass |
| Cold-restart authenticated persistence | ✅ physical API 30 + tablet API 35; CookieManager is flushed before App return |
| User-centre cancel/back | ✅ signed production APK returns directly to 今日; no remote-history loop |
| App back order | ✅ secondary view → 今日 → launcher |
| Tablet landscape / portrait | ✅ 1280×800 + 800×1280 CSS viewports; `data-large=true`; no horizontal overflow |
| Core-flow crashes / fatal exceptions | ✅ no ANR, input-dispatch timeout or fatal exception in scoped logs |

**Persistence recovery**, run as a controlled experiment because it is the one
failure that would cost a student real work:

1. fresh install → 連續修業 **0** (baseline)
2. answer one gate → `CapacitorStorage.xml` contains
   `"dayStreak":1, "updatedAt":1785225727295`
3. force-stop, then delete `app_webview/Default/Local Storage` — confirmed gone
4. relaunch → 連續修業 **1**

The record was restored from SharedPreferences, which is exactly what §6 is for.

### Remaining device coverage

- The historical phone gate used one real phone and the tablet result used a
  dedicated Pixel Tablet AVD. For the current release, select and record one
  registered physical phone (OnePlus LE2120 or OnePlus IN2020) by hardware
  serial and run the exact signed artifact matrix there.
- The same selected phone must run a reversible expanded-layout gate with
  App-observed maxWidth at least 840dp, 200% font, portrait, landscape and
  multi-window. Capture and restore size/density/rotation/font/global and
  per-network proxy/keep-awake. The second phone and emulators are supplemental.
- If the selected phone is unavailable or any required state fails, the release
  remains blocked.
- API 23, 28 and 33 remain future compatibility-matrix checks. The release
  exercised the ANR fix on physical API 30 and tablet API 35.
- The real-account flow ran on the v1.1.1 debug acceptance build so the WebView
  could be inspected without exposing credentials. The signed production build
  from the same v1.1.1 source separately passed upgrade, launch and User Center
  cancellation/back checks with WebView debugging disabled.

### Checklist for future releases

**Install**
- [ ] APK installs on a clean device
- [ ] launcher icon and name (義戰論語) correct
- [ ] first launch reaches 今日 with no network
- [ ] upgrade over a previous version preserves progress
- [ ] select and record OnePlus LE2120 or IN2020 by hardware serial; the exact
      signed APK passes on that phone
- [ ] the same phone passes reversible maxWidth ≥840dp, 200% font,
      portrait/landscape/multi-window and complete device-setting restoration
- [ ] the selected device has exactly `net.bdfz.lunyu` and no `.debug` or legacy variant

**Core learning flow**
- [ ] 今日 shows rank, progress, quests and a next goal
- [ ] the goal button enters the arena on the right passage
- [ ] all four gates present a question and accept an answer
- [ ] wrong answers show the per-option diagnosis
- [ ] mastering a chapter increments 已通章數 and fires the win feedback
- [ ] 學程 / 圖譜 / 我 all render and navigate

**Login**
- [ ] anonymous play works with no account
- [ ] sign-in opens the user centre
- [ ] Android back cancels User Center without ANR on API 23, 28, 33 and 35
- [ ] real authenticated return lands back in the app
- [ ] signing out leaves local progress intact

**Data sync**
- [ ] answers published while signed in reach the user centre
- [ ] answering offline does not lose the answer locally
- [ ] leaderboard degrades quietly with no network

**Persistence**
- [ ] progress survives force-stop and relaunch
- [ ] progress survives clearing the WebView's localStorage (mirror restore)
- [ ] backgrounding mid-question flushes the record

**Performance**
- [ ] cold start to interactive under 2s on mid-range hardware
- [ ] scrolling 學程 and 圖譜 stays smooth
- [ ] no jank entering the arena

**Error handling**
- [ ] airplane mode: no crash, no blocking dialog, study continues
- [ ] back button follows the order in §2
- [ ] rotation preserves state
- [ ] corrupted save file falls back to a fresh profile instead of crashing

**Update**
- [ ] `npm run verify:release` matches APK bytes and immutable R2 URL
- [ ] current build reports 已是最新版
- [ ] a higher test manifest offers a download and a lower/equal code does not
- [ ] the selected physical phone starts from a prior production version and
      completes the in-App update with first-install time, account session and
      data intact
- [ ] Android describes the action as **Update**, not a new installation
- [ ] the installed base APK on the selected phone is byte-identical to the public R2 object
- [ ] foreground check respects the six-hour interval
- [ ] offline update failure is non-blocking
