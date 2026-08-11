# Changelog

## 1.1.3 — acceptance candidate

### Android update integrity

- Downloads update candidates into private app storage and verifies immutable
  URL, byte size, SHA-256, package id, exact higher `versionCode` and signer
  continuity before opening Android's replacement installer.
- Rejects redirects, untrusted hosts, non-APK responses, truncated or oversized
  files, different packages, reused/downgraded version codes and signer drift.
- Preserves a single installed identity (`net.bdfz.lunyu`) instead of creating
  a second App.

### Lifecycle stability

- Moves WebView-origin validation onto the Android UI thread, closing the
  updater-triggered fatal exception found during device acceptance.
- Accepts only finite integral JavaScript bridge numbers, closing the
  manifest-to-native rejection found in the next acceptance pass.
- Retains the v1.1.1 login-return and Android Back/ANR repair.

The immutable APK and private acceptance manifest are staged, but the public
update pointer remains on v1.1.1 until one selected registered physical phone
passes the exact final candidate plus a reversible same-phone expanded-layout
run, with every changed device setting restored and read back.

## 1.0.0 — 2026-07-28

First Android release, alongside a rebuild of the learning system shared with
the web edition at [ly.bdfz.net](https://ly.bdfz.net).

### Question quality — rebuilt

- **215 hand-authored items** across eight types (原文理解, 語境解讀, 核心概念,
  章句關聯, 觀點衝突, 人物弟子, 現實應用, 誤解識別), each tagged with chapter,
  concept, difficulty, cognitive level and learning purpose.
- **Every wrong option now carries its own diagnosis**, revealed after
  answering. One question becomes four small lessons.
- Authored items cover **86% of all 2,048 (chapter × gate) slots**, reaching
  chapters they were not written for by being indexed on concepts.
- **Removed the mechanical question types.** The old 用境 gate's correct answer
  was a verbatim truncation of the translation printed directly above the
  options — answerable by string matching. The old 辨誤 gate drew its wrong
  option from ten canned sentences reused across ~54 chapters each, and
  misfired badly enough that 雍也 6.10 (Confucius at the bedside of the dying
  伯牛) was asked about *study habits*.
- Remaining generated questions now come from **楊伯峻's own glosses** (388
  chapters carry them) or from **minimal-pair mutation** of the correct
  translation, so surface overlap cannot identify the answer.
- **An executable question-quality standard** (`npm run check:bank`) now gates
  the build: no liftable answers, no reused distractors, a diagnosis on every
  wrong option, no length tell, ≥50% above plain comprehension.

### Correctness

- **Fixed a chapter-count bug.** The corpus carries 541 rows but only **512
  distinct passages** — 鄉黨 10.25–10.27 and all of 先進 appear twice, and 512
  is 楊伯峻's canonical count. The app previously claimed "全部 541 章" and
  counted duplicates toward 100% mastery. Duplicates are now aliased, not
  deleted, so progress saved against them is preserved.

### Learning progression

- The four gates are redefined as **通文 · 辨惑 · 致用 · 通貫** — read it right,
  don't be misled, use it, connect it. Storage keys are unchanged, so existing
  progress carries over.
- **知識圖譜**: 17 core concepts and 15 figures, each filling as you master the
  passages that carry them.
- **學程**: the twenty chapters as a five-stage route.
- **學階**: the rank ladder is 為政 2.4 — 童蒙 → 志學 → 而立 → 不惑 → 知天命 →
  耳順 → 從心.
- **16 achievements**, all earned by reading milestones.
- A **next-goal engine** that picks the most useful thing to do right now.

### Interface

- Restructured into five screens — 今日 · 學程 · 對戰 · 圖譜 · 我 — with a
  bottom tab bar.
- 今日 leads with one primary action, so starting to study is never a choice.
- Progress visualisation throughout: rank bar, stage bars, chapter fills,
  concept nodes, achievement bars.

### Android

- Offline-first: all 512 chapters, the translation, the notes and the whole
  question bank are compiled in. No network needed to study.
- Hardware back button handled in the expected order.
- Haptics on four events only.
- **Learning records mirrored into SharedPreferences**, so a WebView storage
  eviction cannot cost a student their work. Verified by wiping localStorage
  and confirming recovery.
- 56dp answer targets, press states, safe-area insets.
- Tablet two-pane arena at ≥600dp.
- `background-attachment: fixed` and `backdrop-filter` disabled on device —
  both were expensive per-frame costs in an Android WebView.
- Signed with v1 + v2 + v3 schemes; R8 with resource shrinking.
