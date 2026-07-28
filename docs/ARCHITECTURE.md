# Architecture

A single TypeScript codebase produces both the web edition at ly.bdfz.net and
this Android app. The engine and the question bank are shared verbatim; the
Android build adds a native seam and a mobile styling layer on top.

```
┌─────────────────────────────────────────────────────────┐
│  components/        views · arena · challenge overlay    │
├─────────────────────────────────────────────────────────┤
│  state/             reducer, GameProvider                │
├─────────────────────────────────────────────────────────┤
│  engine/            gates · challenge selection · SRS ·  │
│                     progression · achievements · quality │
├─────────────────────────────────────────────────────────┤
│  data/              corpus · concepts · figures · bank   │
└─────────────────────────────────────────────────────────┘
          ▲                                    ▲
   native/ (Capacitor seam)          styles/native.css
   back · haptics · storage          touch · tablet · perf
```

## The corpus

`src/data/dialogues.json` holds 541 rows but only **512 distinct passages** —
鄉黨 10.25–10.27 and the whole of 先進 11.1–11.26 appear twice. 512 is also the
canonical chapter count of 楊伯峻《論語譯注》, so the duplicates are an import
artefact rather than a feature of the book.

`engine/analects.ts` collapses them at load. The duplicates are *aliased* rather
than deleted: the later id of each pair still resolves to the surviving passage,
so progress saved against it — and any learning evidence already published to
the user centre under `ly:qNNNN:<gate>` — still points at the right chapter.
`progress.ts` folds alias records into the canonical id on load, keeping the
better of the two per gate.

Before this fix the app claimed "全部 541 章" and counted duplicates toward 100%
mastery.

## Gates

Four gates per passage, all four required for mastery:

| id (storage) | label | fed by |
|---|---|---|
| `meaning` | 通文 | comprehension, interpretation |
| `misread` | 辨惑 | misread, conflict |
| `context` | 致用 | application |
| `recall` | 通貫 | concept, linkage, figure |

The `GateId` strings are unchanged from the previous release **on purpose**:
saved progress, the leaderboard payload and the user centre's learning-evidence
`resourceKey` are all keyed on them. Only the labels and the pedagogy changed.

Each gate carries its own SM-2-lite record (`engine/srs.ts`), so mastery decays
independently and the 複習 queue is per gate rather than per passage.

## Choosing a question

`engine/challenge.ts` → authored item for this passage → authored item for one
of its concepts → derived from 楊伯峻's notes → minimal-pair mutation →
last-resort recognition. Details in [QUESTION-BANK.md](QUESTION-BANK.md).

`variant` (the gate's attempt count) re-seeds selection and option order, so
retrying a gate never re-presents the identical question. Without it a student
could pass by remembering where the right answer sat last time.

## Progression

`engine/mastery.ts` derives everything the framing screens show:

- **concept mastery** — every passage is tagged with up to three of 17 concepts,
  by hand for the key loci and by weighted keyword matching for the rest, with
  an override table for passages the keyword pass gets wrong (伯牛有疾 is about
  fate, not study habits).
- **figure familiarity** — same shape, over 15 people.
- **chapter and stage progress** — 20 chapters grouped into 5 stages.
- **rank** — the ladder is 為政 2.4, keyed on total gates passed.
- **`nextGoal`** — the single most useful thing to do now. Drives 今日's one
  primary button.

`engine/achievements.ts` holds 16 achievements, each with a progress function,
all keyed on reading milestones rather than time spent.

## State

One reducer (`state/duelStore.ts`) holds progress, the current duel, the active
view and the log. `GameProvider` persists progress on every change and — on
Android — mirrors it into SharedPreferences.

`START` is the single entry point into study from every framing screen: it picks
the passage, opens the arena and plays the first open gate, so a student never
lands on a board with nothing happening.

## The native seam

`src/native/platform.ts` wraps Capacitor so every call degrades to a no-op on
the web. Components call `tap("correct")` or `onBack(...)` without branching.

`src/native/persistence.ts` handles learning-record durability — see
[ANDROID.md §6](ANDROID.md).

## Build pipeline

```
npm run build
  ├── check:data              corpus integrity, 512-distinct assertion
  ├── check:bank              the question quality standard
  ├── check:learning-manifest resourceKey manifest matches the corpus
  ├── tsc --noEmit
  └── vite build              → dist/

npx cap sync android          → android/app/src/main/assets/public/
./gradlew assembleRelease     → app-release.apk
```

The manifest at `public/data/learning-manifest.json` is the contract with the
BDFZ user centre: 2,048 resource keys (512 × 4), hashed into a `manifestVersion`.
Changing the corpus or the gate set changes that hash, which is intentional —
the user centre needs to know the resource set moved.

## Known limits

- The bundle is a single ~1 MB JS chunk. Code-splitting the framing screens away
  from the arena would improve cold start; it has not been needed yet.
- Concept tagging for passages outside the authored bank is keyword-driven and
  will be wrong in places. The override table in `engine/conceptTag.ts` is the
  place to fix individual cases.
- Bank coverage is thin in 鄉黨, 微子 and 堯曰.
