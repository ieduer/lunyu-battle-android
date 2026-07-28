import manifestMeta from "../data/learning-manifest-meta.json";
import { analectById, gateById, getRecord } from "../engine";
import type { GateId } from "../engine";
import type { GameState } from "../state/duelStore";
import { getSession, recordEvent, SITE_KEY, syncProgress } from "./identity";
import type { BdfzSession, SyncProgressPayload, SyncRecordPayload } from "./identity";

export interface LearningUnitCompletion {
  resourceKey: string;
  quoteId: number;
  gate: GateId;
  correct: boolean;
  attemptNumber: number;
  submittedAt: number;
}

export interface EvidencePublication {
  status: "anonymous" | "published";
  resourceKey: string;
  manifestVersion: string;
}

interface PublicationDependencies {
  getSessionImpl?: () => Promise<BdfzSession>;
  syncProgressImpl?: (payload: SyncProgressPayload) => Promise<void>;
  recordEventImpl?: (payload: SyncRecordPayload) => Promise<void>;
  sourceUrl?: string;
}

export const LEARNING_MANIFEST_VERSION = manifestMeta.manifestVersion;
export const LEARNING_MANIFEST_ITEM_COUNT = manifestMeta.itemCount;

export function learningResourceKey(quoteId: number, gate: GateId): string {
  return `ly:q${String(quoteId).padStart(4, "0")}:${gate}`;
}

export function learningUnitCompletionForAnswer(
  state: GameState,
  optionId: string,
  submittedAt = Date.now(),
): LearningUnitCompletion | null {
  const { duel } = state;
  const challenge = duel.challenge;
  if (!challenge || duel.selected || optionId === duel.hintedOut) return null;
  if (!challenge.options.some((option) => option.id === optionId)) return null;

  const quoteId = duel.analectId;
  const gate = challenge.gate;
  const previousGate = getRecord(state.progress, quoteId).gates[gate];
  return {
    resourceKey: learningResourceKey(quoteId, gate),
    quoteId,
    gate,
    correct: optionId === challenge.answerId,
    attemptNumber: previousGate.attempts + 1,
    submittedAt,
  };
}

export async function publishLearningUnitCompletion(
  completion: LearningUnitCompletion,
  dependencies: PublicationDependencies = {},
): Promise<EvidencePublication> {
  const getSessionImpl = dependencies.getSessionImpl ?? getSession;
  const session = await getSessionImpl();
  if (!session.authenticated) {
    return {
      status: "anonymous",
      resourceKey: completion.resourceKey,
      manifestVersion: LEARNING_MANIFEST_VERSION,
    };
  }

  const analect = analectById.get(completion.quoteId);
  if (!analect) throw new Error(`unknown Analects quote: ${completion.quoteId}`);
  const expectedKey = learningResourceKey(completion.quoteId, completion.gate);
  if (completion.resourceKey !== expectedKey) throw new Error("learning resourceKey mismatch");

  const gate = gateById(completion.gate);
  const itemTitle = `${analect.title} · ${gate.label}`;
  const itemGroup = `論語 · ${analect.chapter}`;
  const score = completion.correct ? 100 : 0;
  const sourceUrl = dependencies.sourceUrl
    ?? (typeof window === "undefined" ? "https://ly.bdfz.net/" : `${window.location.origin}${window.location.pathname}`);
  const meta = {
    schemaVersion: 1,
    source: "lunyu-battle",
    manifestVersion: LEARNING_MANIFEST_VERSION,
    resourceKey: completion.resourceKey,
    completionKind: "answer_submitted",
    quoteId: completion.quoteId,
    quoteTitle: analect.title,
    chapter: analect.chapter,
    gate: completion.gate,
    gateLabel: gate.label,
    attemptNumber: completion.attemptNumber,
    submittedAt: completion.submittedAt,
    correctness: completion.correct,
    scorePercent: score,
  };
  const syncProgressImpl = dependencies.syncProgressImpl ?? syncProgress;
  const recordEventImpl = dependencies.recordEventImpl ?? recordEvent;

  await syncProgressImpl({
    siteKey: SITE_KEY,
    itemKey: completion.resourceKey,
    itemTitle,
    itemGroup,
    itemType: "lunyu_gate_challenge",
    state: "completed",
    completed: true,
    score,
    progressPercent: 100,
    meta,
  });
  await recordEventImpl({
    siteKey: SITE_KEY,
    kind: "event",
    recordKey: `answer-submitted:${completion.resourceKey}:${completion.submittedAt}:${completion.attemptNumber}`.slice(0, 180),
    title: `完成 ${itemTitle}`,
    summary: completion.correct ? "已提交作答 · 正確" : "已提交作答 · 待鞏固",
    itemGroup,
    itemType: "lunyu_gate_completion",
    payload: { ...meta, sourceUrl },
  });

  return {
    status: "published",
    resourceKey: completion.resourceKey,
    manifestVersion: LEARNING_MANIFEST_VERSION,
  };
}
