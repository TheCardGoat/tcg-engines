import { boardActionDrafts } from "./automated-board-interactions";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router";
import {
  applyAction,
  paymentActionDrafts,
  RiftboundTestEngine,
  runeBoard,
  type Action,
} from "@tcg/riftbound-engine";
import { buildMountedHref } from "../../routes/router-paths";
import { riftboundMoveInventory, riftboundPromptInventory } from "./interaction-inventory";
import { createDecisionScene, decisionScenes } from "./DecisionScenesFixture.page";
import {
  advanceRecordedAutomatedMatch,
  advanceRecordedAutomatedPayment,
  createRecordedAutomatedMatch,
  type BotMatch,
} from "./bot-match";
import { useAutomatedBoard } from "./use-automated-board";
import { useAutomatedPresentation } from "./use-automated-presentation";
import { riftboundDecider } from "./practice";
import { RiftboundTabletop } from "./RiftboundTabletop";
import classes from "../../components/InteractionCatalogPage.module.css";

const path = "/simulator-ui-fixtures/game-interactions/riftbound";
const scenarios = [
  { value: "priority", label: "Priority: Auto, Full Control and holds" },
  { value: "direct", label: "Card clicks, runes, targets and movement" },
  ...decisionScenes.filter((s) => !["mulligan", "finished"].includes(s.value)),
];

export function RiftboundInteractionInventory({ scenario }: { scenario: string }) {
  const [, setSearch] = useSearchParams();
  const [generation, setGeneration] = useState(0);
  if (scenario !== "inventory")
    return (
      <>
        <nav
          style={{
            position: "fixed",
            zIndex: 1000,
            top: 8,
            left: 60,
            padding: 8,
            background: "#10212ae8",
            color: "#ecdfbf",
            display: "flex",
            gap: 20,
            alignItems: "center",
            borderRadius: 6,
            fontSize: 12,
          }}
        >
          <Link to={buildMountedHref(path)}>Riftbound inventory</Link>
          <label>
            Native scenario{" "}
            <select
              aria-label="Native scenario"
              value={scenario}
              onChange={(e) => setSearch({ scenario: e.target.value })}
            >
              {scenarios.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </label>
          <button onClick={() => setGeneration((value) => value + 1)}>Reset scene</button>
        </nav>
        <NativeInteractionFixture key={`${scenario}:${generation}`} scenario={scenario} />
      </>
    );
  return (
    <main className={classes.page}>
      <h1>Riftbound interaction inventory</h1>
      <p>
        {Object.keys(riftboundMoveInventory).length} native moves and{" "}
        {Object.keys(riftboundPromptInventory).length} prompt types. Complete actions submit on the
        last choice. Variable selections, ordering, allocations and amounts have one finish control.
      </p>
      <p>
        Production controls and motion run on local native states. Scenario setup uses the engine
        harness and public actions. This does not test hosted matches or every card.
      </p>
      <div className={classes.links}>
        {scenarios.map((s) => (
          <Link key={s.value} to={`${buildMountedHref(path)}?scenario=${s.value}`}>
            {s.label}
          </Link>
        ))}
      </div>
      {(
        [
          ["Player moves", riftboundMoveInventory],
          ["Native prompts", riftboundPromptInventory],
        ] as const
      ).map(([heading, entries]) => (
        <section key={heading}>
          <h2>{heading}</h2>
          <table style={{ width: "100%", textAlign: "left", borderCollapse: "collapse" }}>
            <thead>
              <tr>
                {[
                  "Native type",
                  "Player input / existing pattern",
                  "Submission",
                  "Board feedback",
                ].map((h) => (
                  <th key={h} style={{ padding: 10 }}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {Object.entries(entries).map(([type, item]) => (
                <tr key={type} style={{ borderTop: "1px solid #ffffff20" }}>
                  <td style={{ padding: 10 }}>
                    <code>{type}</code>
                  </td>
                  <td style={{ padding: 10 }}>{item.input}</td>
                  <td style={{ padding: 10 }}>{item.finish}</td>
                  <td style={{ padding: 10 }}>{item.feedback}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ))}
    </main>
  );
}

function fixtureMatch(scenario: string): BotMatch {
  // The direct scenario starts before any player action or pending prompt.
  const state =
    scenario === "priority"
      ? new RiftboundTestEngine({ p1: { hand: ["ogn-083-298"], board: runeBoard(4, ["mind"]) } }, [
          "ogn-280-298",
          "ogn-280-298",
        ]).state
      : scenario === "direct"
        ? new RiftboundTestEngine(
            {
              p1: {
                hand: ["ogn-136-298"],
                board: [
                  { cardId: "ogn-219-298" },
                  { cardId: "ogn-017-298" },
                  ...runeBoard(3, ["body"]),
                ],
              },
              p2: { board: [{ cardId: "ogn-219-298", location: "battlefield:0" }] },
            },
            ["ogn-297-298", "ogn-294-298"],
          ).state
        : createDecisionScene(scenario);
  const base = createRecordedAutomatedMatch("human-vs-bot", 17);
  return {
    ...base,
    session: { ...base.session, state },
    frames: [{ state, label: "Native fixture setup", events: state.events }],
  };
}

function NativeInteractionFixture({ scenario }: { scenario: string }) {
  const [match, setMatch] = useState(() => fixtureMatch(scenario));
  const current = useRef(match);
  const [error, setError] = useState<string>();
  const [limit, setLimit] = useState(40);
  const presentation = useAutomatedPresentation(match);
  const state = match.session.state;
  const commit = (actions: Action | readonly Action[], source: "human" | "bot" = "human") => {
    if (presentation.busy || error) return false;
    try {
      const before = current.current;
      const next =
        "type" in actions
          ? advanceRecordedAutomatedMatch(before, source, actions, before.session.revision)
          : advanceRecordedAutomatedPayment(before, source, actions, before.session.revision);
      presentation.begin(next);
      current.current = next;
      setMatch(next);
      setLimit(40);
      return true;
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
      return false;
    }
  };
  // This fixture opponent passes responses; a native prompt uses the first legal answer.
  // It does not impersonate the acting viewer or resolve a pending choice locally.
  useEffect(() => {
    if (
      riftboundDecider(state) !== "p2" ||
      presentation.busy ||
      !presentation.visible ||
      error ||
      state.winner
    )
      return;
    const action = applyAction(state, "p2", { type: "pass" }).ok
      ? { type: "pass" as const }
      : paymentActionDrafts(state, "p2").next().value;
    if (action) commit(action, "bot");
  }, [state, presentation.busy, presentation.visible, error]);
  const choices = useMemo(() => {
    const actions: Action[] = [];
    if (riftboundDecider(state) === "p1" && !state.winner)
      for (const action of boardActionDrafts(state, "p1")) {
        if (actions.length === limit) return { actions, more: true };
        actions.push(action);
      }
    return { actions, more: false };
  }, [state, limit]);
  const board = useAutomatedBoard({
    state,
    priorityDisabled: presentation.busy || !!error,
    disabled: presentation.busy || riftboundDecider(state) !== "p1" || !!error,
    ...choices,
    onMore: () => setLimit((n) => n + 40),
    onAction: (a) => commit(a),
    onPayment: (a) => commit(a),
  });
  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 100 }}>
      <RiftboundTabletop
        state={presentation.board}
        sessionKey={`native-interaction:${scenario}`}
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
    </div>
  );
}
