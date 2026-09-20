# 義戰論語 · Lunyu Battle (Android)

A game-based learning app for **《論語》— the Analects of Confucius**, built on
楊伯峻《論語譯注》. All 512 chapters, his translation and his textual notes, plus
a hand-authored question bank that asks whether you *understand* the passage —
not whether you can recognise which paraphrase belongs to it.

The web edition runs at **[ly.bdfz.net](https://ly.bdfz.net)**. This repository
is the Android app: the same learning engine with a dedicated mobile interface,
native integration, and full offline operation.

---

## What it is

Most classical-Chinese drill apps test recall: match the sentence to its
translation, fill in the missing character. That measures familiarity with
strings, not comprehension. This app is built around a different question —
*can you use this passage?*

Four gates must be broken to master a chapter:

| Gate | | What it asks |
|---|---|---|
| **通文** | read it right | 字義、句意、說話的場合 — including the word-level readings 楊伯峻 adopts and the ones he rejects |
| **辨惑** | don't be misled | Recognise the plausible wrong reading and say where it breaks |
| **致用** | use it | A situation you will actually meet; which course of action follows |
| **通貫** | connect it | Tie the chapter to a concept, a person, or another chapter |

A chapter is *mastered* only when all four are passed, and each gate is on an
SM-2-style spaced-repetition schedule, so mastery decays unless it is renewed.

## The question bank

215 hand-authored items across eight types — 原文理解, 語境解讀, 核心概念,
章句關聯, 觀點衝突, 人物弟子, 現實應用, 誤解識別 — every one tagged with
chapter, concept, difficulty, cognitive level and learning purpose, and every
one carrying **a rationale for each wrong option**, so a wrong answer teaches
something instead of just costing a life.

Authored items cover **86% of all 2,048 (chapter × gate) slots**. They reach
chapters nobody wrote a specific question for by being indexed on concepts as
well as chapters: a 致用 item about 義利 serves any passage that turns on 義利.
The remainder is generated from 楊伯峻's own annotations — 388 chapters carry
his word-level glosses, and where a note names a reading he rejects, that
rejected reading becomes an honest 誤解識別 distractor.

Question quality is not a matter of taste here: it is enforced by an executable
standard (`src/engine/quality.ts`) that the build refuses to pass. It checks,
among other things, that

- the answer is never liftable from the stem or the passage by surface overlap,
- no distractor text is reused across more than three items,
- every distractor carries a usable diagnosis,
- the answer never leads every distractor by enough characters to be picked by
  length alone,
- at least half of all items sit above mere comprehension on Bloom's scale.

Run it with `npm run check:bank`.

## Progression

- **學程** — the twenty chapters as a five-stage route. The order is a
  recommendation; nothing is locked.
- **知識圖譜** — 17 core concepts and 15 figures, each filling as you master
  the passages that carry them. This is the growth visualisation: the shape of
  what you understand, and the holes in it.
- **學階** — the rank ladder is 為政 2.4: 童蒙 → 志學 → 而立 → 不惑 → 知天命 →
  耳順 → 從心.
- **成就** — 16 achievements, all earned by reading milestones; none can be got
  by playing quickly.
- 今日修業 daily quests, 連續修業 day streak, 攻錯 queue of missed gates, and a
  record of every chapter you have read through.

---

## Install

Download `lunyu-battle-v1.1.1.apk` from the
[R2 release channel](https://img.bdfz.net/apps/lunyu-battle/releases/v1.1.1/b186c2a651c1/lunyu-battle-v1.1.1.apk)
or the [GitHub Releases](https://github.com/ieduer/lunyu-battle-android/releases) page and open it on the device.

Android will warn that the app comes from outside the Play Store. To proceed:

1. Tap the downloaded APK.
2. When prompted, allow installation from this source (Settings → Apps →
   Special access → Install unknown apps → your browser or file manager).
3. Tap **Install**.

**Requirements:** Android 6.0 (API 23) or newer, arm64 or armeabi-v7a, ~25 MB.
Phones and tablets are both supported.

**Verifying the download** — the release notes list the APK's SHA-256. Check it
before installing:

```bash
shasum -a 256 lunyu-battle-v1.1.1.apk
```

Expected SHA-256:
`b186c2a651c1a930808e7c5feca41c60794f8258ce987819859a67b061517e22`.

The signing certificate's SHA-256 fingerprint is
`AF:5D:C4:CE:99:3B:86:58:19:53:F2:6C:B5:D1:DD:39:5A:74:D8:91:C0:2E:D7:B9:9D:DF:F8:AC:63:9E:81:A2`.

Version 1.1.1 checks for updates at launch, when returning to the foreground,
and on demand under **我 → 應用更新**. Version 1.1.3 additionally downloads the
APK into private app storage and verifies its byte size, SHA-256, package id,
exact higher version code and signing-certificate continuity before handing it
to Android's replacement installer. Installation is always user-initiated and
never silent.

## Using it offline

Everything needed to study — all 512 chapters, the translation, the notes, the
whole question bank — is compiled into the APK. The app opens and plays with no
network at all, and your progress is stored on the device.

The network is used only for optional extras: signing in to the BDFZ user
centre, syncing progress across devices, and the leaderboard. With no
connection the app tells you so and carries on.

---

## Building from source

**Prerequisites:** Node 20+, JDK 21, Android SDK with platform 35 and
build-tools 35, and `ANDROID_HOME` pointing at your SDK.

```bash
npm install
npm run build          # data checks, question-bank quality gate, typecheck, Vite build
npx cap sync android   # copy the web build into the Android project
```

Debug APK:

```bash
npm run android:debug
# android/app/build/outputs/apk/debug/app-debug.apk
```

Release APK — create `android/keystore.properties` (git-ignored):

```properties
storeFile=/absolute/path/to/your.keystore
storePassword=…
keyAlias=…
keyPassword=…
```

then:

```bash
npm run android:release
# android/app/build/outputs/apk/release/app-release.apk
```

Environment variables `LUNYU_KEYSTORE`, `LUNYU_KEYSTORE_PASSWORD`,
`LUNYU_KEY_ALIAS` and `LUNYU_KEY_PASSWORD` work instead of the properties file.
Without either, the release build still succeeds and produces an unsigned APK.

To open the project in Android Studio: `npm run android:open`.

---

## Documentation

- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) — how the engine, the question
  bank and the native layer fit together
- [`docs/QUESTION-BANK.md`](docs/QUESTION-BANK.md) — the item schema, the eight
  types, the quality standard, and how to add questions
- [`docs/ANDROID.md`](docs/ANDROID.md) — mobile-specific design decisions,
  offline behaviour, persistence, and the test matrix
- [`docs/OPERATIONS.md`](docs/OPERATIONS.md) — build, signing, R2 publication,
  self-update verification, rollback, and release ownership
- [`docs/CONTRIBUTING.md`](docs/CONTRIBUTING.md) — how to propose questions or
  corrections

## Project layout

```
src/
  data/            corpus, concept and figure taxonomies, the authored bank
    bank/          215 items in eight files, one per question type
  engine/          gates, challenge selection, SRS, progression, quality standard
  components/      views (今日/學程/圖譜/我), the arena, the challenge overlay
  native/          the Capacitor seam: back button, haptics, durable storage
  styles/          shared styling + native.css for the Android layer
android/           the Capacitor Android project
scripts/           data integrity, question-bank audit, learning manifest
```

## Licence and sources

App source: MIT (see [`LICENSE`](LICENSE)).

The text of the Analects is a classical Chinese work in the public domain. The
modern translation and the textual notes are 楊伯峻《論語譯注》(中華書局); they
are used here for non-commercial classroom study at 北京大學附屬中學 and remain
the rights of their publisher. The authored question bank, the taxonomies and
all explanatory writing are original to this project and are covered by the
MIT licence above.
