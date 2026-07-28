import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  type ReactNode,
} from "react";
import { exportProgress, loadProgress, resetProgress, saveProgress } from "../engine";
import type { ChapterFilter, GateId, NextMode } from "../engine";
import { initGame, reducer, type GameState, type ViewId } from "./duelStore";
import { flushMirror, scheduleMirror } from "../native/persistence";
import { onAppStateChange } from "../native/platform";

interface GameActions {
  setView: (view: ViewId) => void;
  start: (opts?: { mode?: NextMode; chapter?: ChapterFilter; id?: number }) => void;
  play: (gate: GateId) => void;
  hint: () => void;
  answer: (optionId: string) => void;
  close: () => void;
  endTurn: () => void;
  restart: () => void;
  next: (mode?: NextMode) => void;
  jumpChapter: (chapter: ChapterFilter) => void;
  setMode: (mode: NextMode) => void;
  toggleLearn: () => void;
  clearFx: () => void;
  exportSave: () => void;
  reset: () => void;
}

interface GameContextValue {
  state: GameState;
  actions: GameActions;
}

const GameContext = createContext<GameContextValue | null>(null);

export function GameProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, undefined, () => initGame(loadProgress()));

  useEffect(() => {
    saveProgress(state.progress);
    // Mirror into SharedPreferences so a WebView storage wipe cannot cost a
    // student their learning record.
    scheduleMirror();
  }, [state.progress]);

  // Flush the mirror the moment the app is backgrounded — Android may kill the
  // process without warning from there.
  useEffect(() => onAppStateChange((active) => {
    if (!active) flushMirror();
  }), []);

  const actions = useMemo<GameActions>(
    () => ({
      setView: (view) => dispatch({ type: "SET_VIEW", view }),
      start: (opts) => dispatch({ type: "START", ...opts }),
      play: (gate) => dispatch({ type: "PLAY_GATE", gate }),
      hint: () => dispatch({ type: "HINT" }),
      answer: (optionId) => dispatch({ type: "ANSWER", optionId }),
      close: () => dispatch({ type: "CLOSE_CHALLENGE" }),
      endTurn: () => dispatch({ type: "END_TURN" }),
      restart: () => dispatch({ type: "RESTART" }),
      next: (mode) => dispatch({ type: "NEXT", mode }),
      jumpChapter: (chapter) => dispatch({ type: "JUMP_CHAPTER", chapter }),
      setMode: (mode) => dispatch({ type: "SET_MODE", mode }),
      toggleLearn: () => dispatch({ type: "TOGGLE_LEARN" }),
      clearFx: () => dispatch({ type: "CLEAR_FX" }),
      exportSave: () => exportProgress(state.progress),
      reset: () => dispatch({ type: "HYDRATE", progress: resetProgress() }),
    }),
    [state.progress],
  );

  const value = useMemo(() => ({ state, actions }), [state, actions]);
  return <GameContext.Provider value={value}>{children}</GameContext.Provider>;
}

export function useGame(): GameContextValue {
  const ctx = useContext(GameContext);
  if (!ctx) throw new Error("useGame must be used within GameProvider");
  return ctx;
}
