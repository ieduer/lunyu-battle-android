import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, Eye } from "lucide-react";
import { analectById, cleanTranslation, quoteLabel, stripNoteMarks } from "../../engine";
import { useGame } from "../../state/GameProvider";

export function VictoryBanner() {
  const { state, actions } = useGame();
  const [dismissedId, setDismissedId] = useState<number | null>(null);

  const analect = analectById.get(state.duel.analectId);
  const show =
    state.duel.status === "won" &&
    !state.duel.challenge &&
    analect !== undefined &&
    state.justWonId === state.duel.analectId &&
    dismissedId !== state.duel.analectId;

  useEffect(() => {
    if (state.duel.status !== "won") setDismissedId(null);
  }, [state.duel.analectId, state.duel.status]);

  useEffect(() => {
    if (!show) return;
    const timer = window.setTimeout(() => actions.next(), 3200);
    return () => window.clearTimeout(timer);
  }, [actions, show]);

  return (
    <AnimatePresence>
      {show && analect && (
        <motion.div
          className="overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={() => setDismissedId(state.duel.analectId)}
        >
          <motion.section
            className="victory"
            initial={{ opacity: 0, y: 22, scale: 0.92 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, scale: 0.96 }}
            transition={{ type: "spring", stiffness: 200, damping: 20 }}
            onClick={(event) => event.stopPropagation()}
          >
            <span className="vic-seal" aria-hidden>
              破
            </span>
            <h2>本則已掌握</h2>
            <p className="vic-label">{quoteLabel(analect)} · 四門皆破</p>
            <blockquote className="vic-quote">{stripNoteMarks(analect.text)}</blockquote>
            <p className="vic-trans">{cleanTranslation(analect.translation)}</p>
            <div className="vic-actions">
              <button className="vic-stay" onClick={() => setDismissedId(state.duel.analectId)}>
                <Eye size={15} />
                留看本則
              </button>
              <button className="vic-next" onClick={() => actions.next()}>
                下一則（自動）
                <ArrowRight size={16} />
              </button>
            </div>
          </motion.section>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
