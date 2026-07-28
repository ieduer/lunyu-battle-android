import { useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, Check, Lightbulb, Sparkles, Target, X } from "lucide-react";
import { nextUnbrokenGate, COGNITIVE_LABEL, TYPE_LABEL } from "../../engine";
import type { Cognitive, QuestionType } from "../../engine";
import { CONCEPT_MAP, type ConceptId } from "../../data/concepts";
import { tap } from "../../native/platform";
import {
  learningUnitCompletionForAnswer,
  publishLearningUnitCompletion,
} from "../../lib/learningEvidence";
import { useGame } from "../../state/GameProvider";

const INDEX = ["一", "二", "三", "四", "五", "六"];

export function ChallengeOverlay() {
  const { state, actions } = useGame();
  const { duel } = state;
  const challenge = duel.challenge;

  useEffect(() => {
    if (!challenge) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") actions.close();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [challenge, actions]);

  const decided = Boolean(duel.selected);
  const correct = duel.result === "correct";
  const won = duel.status === "won";
  const primaryLabel = !correct ? "回到牌桌" : won ? "查看戰果" : "繼續攻勢";

  function answer(optionId: string) {
    const completion = learningUnitCompletionForAnswer(state, optionId);
    // Fire the haptic from the local judgement rather than waiting on state:
    // the buzz has to land with the tap to read as feedback.
    void tap(optionId === challenge?.answerId ? "correct" : "wrong");
    actions.answer(optionId);
    if (completion) void publishLearningUnitCompletion(completion).catch(() => {});
  }

  useEffect(() => {
    if (!challenge || duel.result !== "correct" || won) return;
    const timer = window.setTimeout(() => {
      const nextGate = nextUnbrokenGate(duel);
      actions.close();
      window.setTimeout(() => actions.play(nextGate), 120);
    }, 2400);
    return () => window.clearTimeout(timer);
  }, [actions, challenge, duel, duel.result, won]);

  useEffect(() => {
    if (!challenge || duel.result !== "correct" || !won) return;
    const timer = window.setTimeout(() => actions.close(), 1800);
    return () => window.clearTimeout(timer);
  }, [actions, challenge, duel.result, won]);

  return (
    <AnimatePresence>
      {challenge && (
        <motion.div
          className="overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={actions.close}
        >
          <motion.section
            className={`challenge tone-${challenge.gate}${duel.result === "correct" ? " celebrate" : ""}${duel.result === "wrong" ? " stumble" : ""}`}
            initial={{ opacity: 0, y: 18, rotateY: -76, scale: 0.92 }}
            animate={{ opacity: 1, y: 0, rotateY: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, rotateY: 18, scale: 0.96 }}
            transition={{ type: "spring", stiffness: 220, damping: 22 }}
            style={{ transformPerspective: 900, transformStyle: "preserve-3d" }}
            onClick={(event) => event.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label={challenge.prompt}
          >
            <div className="ch-head">
              <span className="ch-prompt">
                <Target size={14} />
                {challenge.prompt}
              </span>
              {!decided && (
                <button
                  className="ch-hint"
                  onClick={actions.hint}
                  disabled={Boolean(duel.hintedOut)}
                  title="花 1 明點，排除一個錯項"
                >
                  <Lightbulb size={13} />
                  {duel.hintedOut ? "已燭照" : "燭照"}
                </button>
              )}
              <button className="ch-close" onClick={actions.close} aria-label="關閉">
                <X size={17} />
              </button>
            </div>

            {(challenge.itemType || challenge.route === "concept") && (
              <div className="ch-tags">
                {challenge.itemType && <span className="tag type">{TYPE_LABEL[challenge.itemType as QuestionType]}</span>}
                {challenge.cognitive && (
                  <span className="tag cog">{COGNITIVE_LABEL[challenge.cognitive as Cognitive]}</span>
                )}
                {challenge.concepts?.slice(0, 2).map((id) => (
                  <span key={id} className="tag concept">
                    {CONCEPT_MAP.get(id as ConceptId)?.label ?? id}
                  </span>
                ))}
                {challenge.route === "concept" && <span className="tag route">概念題 · 不限本章</span>}
              </div>
            )}

            <h2 className="ch-stem">{challenge.stem}</h2>
            {challenge.context && <blockquote className="ch-context">{challenge.context}</blockquote>}

            <div className="ch-options">
              {challenge.options.map((option, index) => {
                const isAnswer = option.id === challenge.answerId;
                const isSelected = option.id === duel.selected;
                const culled = option.id === duel.hintedOut;
                const showAnswer = decided && isAnswer;
                const showWrong = decided && isSelected && !isAnswer;
                const dimmed = (decided && !isAnswer && !isSelected) || (!decided && culled);
                // Every wrong option carries its own diagnosis. Revealing it
                // for the one they picked *and* the rest turns a single
                // question into four small lessons.
                const why = decided && !isAnswer ? challenge.optionWhy?.[option.id] : undefined;
                return (
                  <button
                    key={option.id}
                    className={`opt${showAnswer ? " is-answer" : ""}${showWrong ? " is-wrong" : ""}${
                      dimmed ? " dimmed" : ""
                    }${culled ? " is-culled" : ""}`}
                    disabled={decided || culled}
                    onClick={() => answer(option.id)}
                  >
                    <span className="opt-mark">
                      {showAnswer ? <Check size={15} /> : showWrong || culled ? <X size={15} /> : INDEX[index]}
                    </span>
                    <span className="opt-body">
                      <span>{option.text}</span>
                      {why && (
                        <motion.small
                          className="opt-why"
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: "auto" }}
                          transition={{ duration: 0.22 }}
                        >
                          {why}
                        </motion.small>
                      )}
                    </span>
                  </button>
                );
              })}
            </div>

            <AnimatePresence>
              {duel.result && (
                <motion.div
                  className={`ch-feedback ${duel.result}`}
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  transition={{ duration: 0.25 }}
                >
                  <div className="fb-head">
                    {correct ? <Sparkles size={16} /> : <Target size={16} />}
                    {correct ? (won ? "破關 · 四門皆破" : "命中要義") : "未中 · 再辨"}
                  </div>
                  {correct && !won && <div className="fb-auto">即將進入下一個攻勢</div>}
                  <p className="fb-evidence">{challenge.evidence}</p>
                  {challenge.purpose && <p className="fb-purpose">學習目的 · {challenge.purpose}</p>}
                  <button className="fb-next" onClick={actions.close}>
                    {primaryLabel}
                    <ArrowRight size={15} />
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.section>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
