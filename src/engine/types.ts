export type GateId = "meaning" | "misread" | "context" | "recall";
export type VirtueId = "ren" | "li" | "zhi" | "xin" | "yong";

export interface Analect {
  id: number;
  title: string;
  text: string;
  translation: string;
  annotations: string;
  major: number;
  minor: number;
  chapter: string;
}

/** Per-gate SM-2-lite spaced-repetition record. */
export interface GateSrs {
  reps: number; // consecutive successful reviews (0 = never passed)
  ease: number; // SM-2 easiness factor
  interval: number; // days until next review
  dueAt: number; // timestamp ms; 0 = never studied
  attempts: number;
  correct: number;
}

export interface QuoteProgress {
  gates: Record<GateId, GateSrs>;
  lastWrongGate?: GateId;
  masteredAt?: number; // first time all four gates passed
}

/** Rolling counters for the current day — drive the 今日修業 quests. */
export interface DailyCounters {
  dayKey: string; // local "YYYY-MM-DD"
  correct: number; // correct answers today
  mastered: number; // quotes newly mastered today
  bestCombo: number; // best consecutive-correct streak reached today
  reviews: number; // due gates cleared today
  questsDoneAt?: number; // set once when all of today's quests complete
}

/** One recently missed gate — feeds the 攻錯 (re-attack) queue. */
export interface MissEntry {
  id: number;
  gate: GateId;
  at: number;
}

export interface ProgressState {
  version: number;
  records: Record<string, QuoteProgress>;
  virtues: Record<VirtueId, number>;
  streak: number;
  bestStreak: number;
  focus: number;
  updatedAt: number;
  daily: DailyCounters;
  dayStreak: number; // consecutive days with at least one answer
  bestDayStreak: number;
  lastDayKey: string; // local day of the most recent answer
  misses: MissEntry[]; // newest first, capped
}

export interface Theme {
  id: string;
  label: string;
  virtue: VirtueId;
  scenario: string; // a faithful "use this passage when…" statement
  wrongScenario: string; // a plausible misuse of the passage
}

export interface ThemeVerdict {
  theme: Theme;
  confidence: number; // 0..1 margin between top and runner-up
  ranked: Array<{ theme: Theme; score: number }>;
}

export interface ChallengeOption {
  id: string;
  text: string;
}

export interface Challenge {
  gate: GateId;
  prompt: string; // short banner, e.g. "通文"
  stem: string; // the question
  context?: string; // optional supporting text rendered above the options
  options: ChallengeOption[];
  answerId: string;
  evidence: string; // explanation revealed after answering
  difficulty: number; // 0..1, drives distractor closeness

  /** `bank` = hand-authored item; `gloss`/`generated` = derived from the text. */
  source: "bank" | "gloss" | "generated";
  /**
   * `direct` — the item was written about this passage.
   * `concept` — it was written about a concept this passage carries, so the
   * UI must not present it as being about the passage on screen.
   */
  route?: "direct" | "concept";
  bankId?: string;
  itemType?: string; // QuestionType for authored items
  concepts?: string[];
  figures?: string[];
  cognitive?: string;
  purpose?: string; // 學習目的, shown in the review panel
  /** option id → why it is not the answer. Revealed after answering. */
  optionWhy?: Record<string, string>;
}
