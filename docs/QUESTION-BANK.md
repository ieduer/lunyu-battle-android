# The question bank

The bank is the point of this project. Everything else — the gates, the ranks,
the map — exists to get a student in front of a good question and to bring them
back to it later.

## Why it was rebuilt

The previous generation of questions was procedurally generated from the corpus,
and three of the four gates were answerable without understanding anything:

- **用境** presented the passage, then asked which "use" fitted it. The correct
  option was a verbatim truncation of the translation printed directly above the
  options. It was a string-matching exercise.
- **辨誤** asked which reading departed from the original. The wrong option was
  drawn from a pool of **ten canned sentences** reused across roughly 54
  passages each, so a student learned the ten sentences rather than the
  Analects. Worse, the theme classifier misfired often enough that 雍也 6.10 —
  Confucius at the bedside of the dying 伯牛, on fate and grief — was given a
  question about *study habits*.
- **反召** was the translation-to-original direction of the same matching task.

Only 釋義 had any real content, and it too could be answered by looking for
shared characters between the passage and the options.

## What replaced it

215 hand-authored items, written against 楊伯峻《論語譯注》, in eight types:

| Type | | What it exercises |
|---|---|---|
| `comprehension` | 原文理解 | word- and clause-level readings where the modern guess is wrong |
| `interpretation` | 語境解讀 | why this is said here, to this person, at this moment |
| `concept` | 核心概念 | what 仁/禮/義 mean *across* the book |
| `linkage` | 章句關聯 | what one passage does to another |
| `conflict` | 觀點衝突 | passages that genuinely pull against each other |
| `figure` | 人物弟子 | the same question answered differently because a different person asked |
| `application` | 現實應用 | a situation the student will actually meet |
| `misread` | 誤解識別 | the plausible wrong reading, named and refuted |

Distractors are not invented. They are readings that circulate — in classrooms,
in popular quotation, or in the annotation tradition itself. Where 楊伯峻 names
a reading and rejects it ("一般解釋為『尊敬』，不妥"), that rejected reading is
the distractor, and the item teaches the student why the obvious reading fails.

## Item schema

```ts
interface BankItem {
  id: string;
  type: QuestionType;
  refs: number[];        // passages this item is anchored to
  concepts: ConceptId[];
  figures?: FigureId[];
  difficulty: 1 | 2 | 3;             // 入門 / 進階 / 精研
  cognitive: "understand" | "apply" | "analyze" | "evaluate";
  purpose: string;                   // the one thing this item teaches
  stem: string;
  context?: string;
  options: { id: string; text: string; why?: string }[];
  answerId: string;
  explanation: string;
}
```

`remember` is deliberately absent from `cognitive`: pure recall items are what
the rebuild removed.

`why` is required on every non-answer option. A wrong answer a student cannot
diagnose teaches nothing, so the app reveals all of them after answering — one
question becomes four small lessons.

## How items reach every passage

Items are indexed by **concept as well as by passage**. A 致用 item about 義利
serves any of the 512 passages that turn on 義利, which is how 215 items cover
**86% of all 2,048 (passage × gate) slots**. The challenge builder prefers, in
order:

1. an authored item naming this passage directly,
2. an authored item for one of the passage's concepts (the UI labels these
   `概念題 · 不限本章` so the student is not misled into thinking the question is
   about the passage on screen),
3. a question derived from the text.

Derived questions use two honest sources rather than string matching:

- **楊伯峻's glosses.** 388 passages carry `X——…` notes; these become 訓詁
  questions where the scholarly answer is already in the source.
- **Minimal-pair mutation.** The distractor is the *correct* translation with
  its meaning altered — a negation flipped, a comparison reversed, a
  conditional pair mis-matched, a limited claim universalised. Surface overlap
  is then useless, and the student has to read.

## The quality standard

`src/engine/quality.ts`, run by `npm run check:bank` and enforced in `npm run
build`. Each rule exists because something failed it.

| Rule | Checks |
|---|---|
| `tagging` | refs are real passages; concepts, purpose, difficulty present |
| `answerable` | 3–5 options, exactly one answer, no duplicates |
| `diagnosable` | every distractor has a usable `why` |
| `explanation` | present, and more than a restatement of the answer |
| `lifted` | the answer is not verbatim in the stem, and not identifiable by surface overlap with the context alone |
| `templated` | no option text reused in more than 3 items |
| `shape` | option lengths within 2.4×, and the answer never leads every distractor by 8+ characters |

Bank-level coverage gates: every chapter has an item, every concept has ≥3,
every type has ≥12, every gate is fed by ≥30, ≥50% of items are above plain
comprehension, and the answer leads all distractors by 4+ characters in ≤20% of
items.

That last rule was added after the first draft of the bank failed it badly: the
answer was the longest option in **99%** of items, because correct answers had
been written as full explanations while distractors were terse dismissals. A
student could have scored well by always picking the longest option without
reading. Current figures: **215 items, 0 violations, 89% higher-order, answer
leads in 4%.**

## Adding questions

1. Pick the file in `src/data/bank/` matching the type.
2. Copy an existing item and edit it. Keep option texts within a few characters
   of each other, and write `why` for every distractor.
3. `npm run check:bank`.

The validator prints per-type, per-chapter, per-difficulty and per-cognitive
counts, so gaps are visible as you work. Coverage is currently thin in 鄉黨,
微子 and 堯曰 — contributions there are especially welcome.

## Corrections

The bank follows 楊伯峻 where he takes a position, and says so where the
tradition is divided. If an item misrepresents him, or flattens a genuine
scholarly dispute into a single right answer, that is a bug — please open an
issue quoting the item id.
