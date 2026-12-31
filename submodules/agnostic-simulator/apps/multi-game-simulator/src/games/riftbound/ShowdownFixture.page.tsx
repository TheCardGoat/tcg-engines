import { settleFixturePriority } from "./fixtures/fixture-priority";
import { boardActionDrafts } from "./automated-board-interactions";
import { useEffect, useMemo, useRef, useState } from "react";
import { applyAction, suggestedActions, type Action } from "@tcg/riftbound-engine";
import { createShowdownFixture, showdownFixtures } from "./fixtures/showdown-fixtures";
import {
  createRecordedAutomatedMatch,
  advanceRecordedAutomatedMatch,
  advanceRecordedAutomatedPayment,
  type BotMatch,
} from "./bot-match";
import { usePracticeTakeback } from "./use-practice-takeback";
import { useAutomatedBoard } from "./use-automated-board";
import { useAutomatedPresentation } from "./use-automated-presentation";
import { RiftboundTabletop } from "./RiftboundTabletop";
import { riftboundDecider } from "./practice";

function fixture(scene: string): BotMatch {
  const state = settleFixturePriority(createShowdownFixture(scene));
  const match = createRecordedAutomatedMatch("human-vs-bot", 17);
  return {
    ...match,
    session: { ...match.session, state },
    frames: [{ state, events: state.events, label: "Showdown fixture" }],
  };
}

/** Real production board and transition path, with optional manual opponent stepping. */
export function ShowdownFixturePage() {
  const [scene, setScene] = useState(
    () => new URLSearchParams(window.location.search).get("scene") ?? "focus",
  );
  const [match, setMatch] = useState(() => fixture(scene));
  const [generation, setGeneration] = useState(0);
  const [error, setError] = useState<string>();
  const [limit, setLimit] = useState(40);
  const [botEnabled, setBotEnabled] = useState(true);
  const current = useRef(match);
  const presentation = useAutomatedPresentation(match);
  const state = match.session.state;
  const takeback = usePracticeTakeback(match, presentation.busy, (next) => {
    presentation.reset();
    current.current = next;
    setMatch(next);
    setError(undefined);
  });
  const commit = (
    actions: Action | readonly Action[],
    source: "human" | "bot" = "human",
    automatic = false,
  ) => {
    if (presentation.busy) return false;
    try {
      const before = current.current;
      const next =
        "type" in actions
          ? advanceRecordedAutomatedMatch(before, source, actions, before.session.revision)
          : advanceRecordedAutomatedPayment(before, source, actions, before.session.revision);
      takeback.record(before, next, source, automatic);
      presentation.begin(next);
      current.current = next;
      setMatch(next);
      setError(undefined);
      return true;
    } catch (reason) {
      setError(String(reason));
      return false;
    }
  };
  const opponentReady =
    !presentation.busy && !error && !state.winner && riftboundDecider(state) === "p2";
  const advanceOpponent = useRef(() => {});
  advanceOpponent.current = () => {
    if (!opponentReady) return;
    const action = applyAction(state, "p2", { type: "pass" }).ok
      ? { type: "pass" as const }
      : suggestedActions(state, "p2").next().value;
    if (action) commit(action, "bot");
  };
  useEffect(() => {
    if (!botEnabled || !opponentReady || !presentation.visible) return;
    const timer = setTimeout(() => {
      if (current.current === match) advanceOpponent.current();
    }, 500);
    return () => clearTimeout(timer);
  }, [botEnabled, opponentReady, presentation.visible, match]);
  const options = useMemo(() => {
    const actions: Action[] = [];
    if (riftboundDecider(state) === "p1")
      for (const action of boardActionDrafts(state, "p1")) {
        if (actions.length === limit) return { actions, more: true };
        actions.push(action);
      }
    return { actions, more: false };
  }, [state, limit]);
  const board = useAutomatedBoard({
    generation,
    state,
    ...options,
    disabled: presentation.busy || riftboundDecider(state) !== "p1",
    priorityDisabled: presentation.busy,
    autoPassTimer: botEnabled,
    onMore: () => setLimit(limit + 40),
    onAction: (action, options) => commit(action, "human", options?.automatic),
    takeback: takeback.control,
    preserveDamageChoice: takeback.preserveDamageChoice,
    onPayment: (actions) => commit(actions),
  });
  const reset = (value: string) => {
    presentation.reset();
    const next = fixture(value);
    current.current = next;
    setMatch(next);
    setScene(value);
    setError(undefined);
    setGeneration((n) => n + 1);
    const url = new URL(window.location.href);
    url.searchParams.set("scene", value);
    history.replaceState(null, "", url);
  };
  return (
    <>
      <nav className="riftbound-showdown-fixture-tools" aria-label="Showdown fixture">
        <label>
          Scene{" "}
          <select aria-label="Showdown scene" value={scene} onChange={(e) => reset(e.target.value)}>
            {showdownFixtures.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
        <button onClick={() => reset(scene)}>Reset</button>
        <label>
          <input
            type="checkbox"
            checked={botEnabled}
            onChange={(event) => setBotEnabled(event.target.checked)}
          />{" "}
          Bot enabled
        </label>
        <button disabled={botEnabled || !opponentReady} onClick={() => advanceOpponent.current()}>
          Advance opponent
        </button>
        <span>Step {match.session.revision}</span>
      </nav>
      <RiftboundTabletop
        state={board.staging?.board ?? presentation.board}
        sessionKey={`showdown-fixture:${generation}`}
        viewerId="p1"
        readOnly
        animateReadOnly
        boardInteraction={board.interaction}
        gameSettings={board.settings}
        boardControls={
          <>
            {board.controls}
            {error && (
              <p role="alert" className="riftbound-board-error">
                {error}
              </p>
            )}
          </>
        }
        captureTransitionRef={presentation.captureTransitionRef}
        feedbackCues={presentation.cues}
      />
      {presentation.renderOverlay(board.staging)}
    </>
  );
}
