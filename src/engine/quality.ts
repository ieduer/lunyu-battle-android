import type { BankItem } from "./bank-types";

/**
 * 題目質量評價標準 — executable, and run as part of `npm run build`.
 *
 * Each rule exists because the previous generation of questions failed it.
 * The two that matter most:
 *
 *  - `lifted` catches the old 用境 gate, whose correct option was a verbatim
 *    truncation of the translation printed directly above the options. It was
 *    answerable by string matching with no understanding of the passage.
 *  - `templated` catches the old 辨誤 gate, which drew its wrong option from a
 *    pool of ten canned sentences reused across ~54 passages each, so the
 *    student learned the ten sentences instead of the Analects.
 */

export interface QualityViolation {
  itemId: string;
  rule: string;
  detail: string;
}

export interface QualityReport {
  total: number;
  violations: QualityViolation[];
  stats: {
    byType: Record<string, number>;
    byChapter: Record<number, number>;
    byConcept: Record<string, number>;
    byDifficulty: Record<number, number>;
    byCognitive: Record<string, number>;
    higherOrderRate: number; // apply/analyze/evaluate share
    answerIsLongestRate: number;
  };
}

const norm = (value: string): string => value.replace(/[\s。，、；：？！「」『』“”‘’（）()·—…\.,;:?!]/g, "");

/** Character-bigram overlap, 0..1 — a cheap "is this a rewording of that". */
function bigramOverlap(a: string, b: string): number {
  const grams = (s: string): Set<string> => {
    const out = new Set<string>();
    for (let i = 0; i + 1 < s.length; i += 1) out.add(s.slice(i, i + 2));
    return out;
  };
  const ga = grams(norm(a));
  const gb = grams(norm(b));
  if (!ga.size || !gb.size) return 0;
  let hit = 0;
  for (const g of ga) if (gb.has(g)) hit += 1;
  return hit / Math.min(ga.size, gb.size);
}

export const MIN_OPTIONS = 3;
export const MAX_OPTIONS = 5;
export const MAX_LIFT_OVERLAP = 0.62;
export const MAX_OPTION_REUSE = 3;
export const MIN_WHY_LENGTH = 8;
export const MIN_EXPLANATION_LENGTH = 20;
export const MIN_HIGHER_ORDER_RATE = 0.5;
/** How many characters the answer must lead by before length becomes a tell. */
export const ANSWER_LEAD_CHARS = 4;

export function auditBank(
  items: BankItem[],
  validIds: Set<number>,
  chapterOf: (id: number) => number,
): QualityReport {
  const violations: QualityViolation[] = [];
  const add = (itemId: string, rule: string, detail: string) => violations.push({ itemId, rule, detail });

  const seenIds = new Set<string>();
  const optionUse = new Map<string, string[]>();

  const byType: Record<string, number> = {};
  const byChapter: Record<number, number> = {};
  const byConcept: Record<string, number> = {};
  const byDifficulty: Record<number, number> = {};
  const byCognitive: Record<string, number> = {};
  let higherOrder = 0;
  let answerIsLongest = 0;

  for (const item of items) {
    if (seenIds.has(item.id)) add(item.id, "duplicate-id", "item id used more than once");
    seenIds.add(item.id);

    // --- tagging completeness -------------------------------------------
    if (!item.refs.length) add(item.id, "tagging", "refs must name at least one passage");
    for (const ref of item.refs) {
      if (!validIds.has(ref)) add(item.id, "tagging", `refs contains unknown passage ${ref}`);
    }
    if (!item.concepts.length) add(item.id, "tagging", "concepts must not be empty");
    if (!item.purpose || item.purpose.length < 6) add(item.id, "tagging", "purpose must state what the item teaches");
    if (![1, 2, 3].includes(item.difficulty)) add(item.id, "tagging", `bad difficulty ${item.difficulty}`);

    // --- answerability ---------------------------------------------------
    if (item.options.length < MIN_OPTIONS || item.options.length > MAX_OPTIONS) {
      add(item.id, "answerable", `option count ${item.options.length} outside ${MIN_OPTIONS}..${MAX_OPTIONS}`);
    }
    const answers = item.options.filter((option) => option.id === item.answerId);
    if (answers.length !== 1) add(item.id, "answerable", "exactly one option must match answerId");
    const answer = answers[0];

    const normalized = new Set<string>();
    for (const option of item.options) {
      const key = norm(option.text);
      if (!key) add(item.id, "answerable", `option ${option.id} is empty`);
      if (normalized.has(key)) add(item.id, "answerable", `option ${option.id} duplicates another option`);
      normalized.add(key);
      const users = optionUse.get(key) ?? [];
      users.push(item.id);
      optionUse.set(key, users);
    }

    // --- distractors must be diagnosable ---------------------------------
    for (const option of item.options) {
      if (option.id === item.answerId) continue;
      if (!option.why || option.why.length < MIN_WHY_LENGTH) {
        add(item.id, "diagnosable", `distractor ${option.id} has no usable 'why'`);
      }
    }

    // --- explanation must add something ----------------------------------
    if (!item.explanation || item.explanation.length < MIN_EXPLANATION_LENGTH) {
      add(item.id, "explanation", "explanation too short to teach anything");
    } else if (answer && norm(item.explanation) === norm(answer.text)) {
      add(item.id, "explanation", "explanation merely restates the answer");
    }

    // --- the answer must not be liftable from the prompt -------------------
    if (answer) {
      const haystack = `${item.stem}\n${item.context ?? ""}`;
      const answerKey = norm(answer.text);
      if (answerKey.length >= 8 && norm(haystack).includes(answerKey)) {
        add(item.id, "lifted", "answer appears verbatim in the stem/context");
      }
      if (item.context && bigramOverlap(answer.text, item.context) > MAX_LIFT_OVERLAP) {
        const others = item.options
          .filter((option) => option.id !== item.answerId)
          .map((option) => bigramOverlap(option.text, item.context!));
        const best = Math.max(0, ...others);
        // Only a violation when the answer is *distinguishable* by overlap:
        // if every option echoes the context equally, overlap is no tell.
        if (bigramOverlap(answer.text, item.context) - best > 0.2) {
          add(item.id, "lifted", "answer is identifiable by surface overlap with the context alone");
        }
      }

      const lengths = item.options.map((option) => option.text.length);
      const longest = Math.max(...lengths);
      const shortest = Math.min(...lengths);
      const longestDistractor = Math.max(
        ...item.options.filter((option) => option.id !== item.answerId).map((option) => option.text.length),
      );
      /**
       * What matters is not whether the answer happens to be the longest —
       * with four options that is 25% by chance, and a one-character edge is
       * not something a student can act on. What matters is whether the
       * answer *leads* by enough to be picked out without reading. Both the
       * per-item flag and the bank-level rate below use that margin.
       */
      if (answer.text.length - longestDistractor >= ANSWER_LEAD_CHARS) answerIsLongest += 1;
      if (shortest > 0 && longest / shortest > 2.4) {
        add(item.id, "shape", `option lengths ${shortest}..${longest} let the answer be spotted by size`);
      }
      if (answer.text.length - longestDistractor >= ANSWER_LEAD_CHARS * 2) {
        add(
          item.id,
          "shape",
          `answer is ${answer.text.length - longestDistractor} chars longer than any distractor`,
        );
      }
    }

    // --- stats ------------------------------------------------------------
    byType[item.type] = (byType[item.type] ?? 0) + 1;
    for (const chapter of new Set(item.refs.map(chapterOf))) {
      if (chapter > 0) byChapter[chapter] = (byChapter[chapter] ?? 0) + 1;
    }
    byDifficulty[item.difficulty] = (byDifficulty[item.difficulty] ?? 0) + 1;
    byCognitive[item.cognitive] = (byCognitive[item.cognitive] ?? 0) + 1;
    for (const concept of item.concepts) byConcept[concept] = (byConcept[concept] ?? 0) + 1;
    if (item.cognitive !== "understand") higherOrder += 1;
  }

  // --- template reuse across the whole bank ------------------------------
  for (const [text, users] of optionUse) {
    if (users.length > MAX_OPTION_REUSE) {
      add(users[0], "templated", `option text reused in ${users.length} items (${text.slice(0, 18)}…)`);
    }
  }

  return {
    total: items.length,
    violations,
    stats: {
      byType,
      byChapter,
      byConcept,
      byDifficulty,
      byCognitive,
      higherOrderRate: items.length ? higherOrder / items.length : 0,
      answerIsLongestRate: items.length ? answerIsLongest / items.length : 0,
    },
  };
}
