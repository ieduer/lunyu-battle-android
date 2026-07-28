# Contributing

The most valuable contributions to this project are **questions and
corrections**, not features.

## Reporting a bad question

Open an issue with the item id (shown in the app's review panel, e.g.
`cm-4-18`) and say what is wrong. The kinds worth reporting:

- **It misrepresents 楊伯峻.** The bank follows his readings; if an item
  attributes a position to him he does not hold, that is a bug.
- **It flattens a real dispute.** Where the tradition is genuinely divided,
  the item should say so rather than pick a winner. If one is presenting a
  contested reading as settled, say which commentators disagree.
- **A distractor is actually defensible.** If a "wrong" option is a reading a
  serious commentator holds, the item needs rewriting.
- **The answer is guessable without reading.** Length, tone, grammatical shape,
  or the odd-one-out effect. The validator catches the mechanical cases; report
  the ones it misses.

## Proposing a question

1. Pick the file in `src/data/bank/` matching the type (see
   [QUESTION-BANK.md](QUESTION-BANK.md) for the eight types).
2. Copy an adjacent item and edit it.
3. Run `npm run check:bank` — it must pass with no violations.
4. Open a PR quoting the passage and, where relevant, the note you relied on.

Things the validator will not catch but a reviewer will:

- **Every distractor must be a reading someone actually holds.** Filler
  options ("此章與農事有關") waste the student's attention. The best
  distractors come from 楊伯峻's own rejected readings, from common classroom
  errors, or from the modern sense of a character that has drifted.
- **`why` has to diagnose, not scold.** "這是錯的" teaches nothing; "「習」帶賓語
  「之」，指演練所學，不是養成習慣" teaches the grammar that settles it.
- **`purpose` is one specific thing.** "理解本章" is not a purpose; "分辨「習」是
  實習演練而非溫習記誦" is.
- **Keep option lengths close.** Move explanation into `explanation`, not into
  the correct option.

## Corrections to the corpus

The text and 楊伯峻's translation and notes are transcribed from 中華書局's
edition. Typographical errors are worth reporting; the 29 duplicated rows are
known and handled (see [ARCHITECTURE.md](ARCHITECTURE.md)).

## Code

```bash
npm install
npm run dev            # web, at 127.0.0.1:5173
npm run build          # all checks + production build
npm run android:debug  # debug APK
```

Please keep the engine free of Android-specific code — the `src/native/`
seam exists so components can call `tap()` and `onBack()` unconditionally and
have them be no-ops in the browser.

## Conduct

Be accurate, be specific, and quote your sources. This is a project about a
book that says 「知之為知之，不知為不知，是知也」; the same standard applies to
the issue tracker.
