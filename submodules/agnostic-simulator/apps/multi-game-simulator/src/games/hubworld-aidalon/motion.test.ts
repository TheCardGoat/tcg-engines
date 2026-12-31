import { expect, it } from "vite-plus/test";
import {
  applyMove,
  chooseBotMove,
  createGame,
  getLegalMoves,
  projectGame,
  starterDecks,
  type GameState,
} from "@tcg/hubworld-aidalon-engine";
import { planMove, planAutomaticMove } from "./motion";

function opening() {
  return createGame({ seed: 42, decks: ["PRC-001", "PRC-003"], firstPlayer: 0 });
}
function main() {
  let state = opening();
  while (state.phase !== "action") {
    const move = getLegalMoves(state, state.actor).find((m) =>
      ["mulliganConfirm", "pass", "passReaction"].includes(m.kind),
    )!;
    state = applyMove(state, state.actor, move.id);
  }
  return state;
}
function perform(state: GameState, kind: string) {
  const move = getLegalMoves(state, state.actor).find((m) => m.kind === kind)!;
  const next = applyMove(state, state.actor, move.id);
  return {
    own: planMove(state, next, move, 0),
    rival: planMove(state, next, move, 1),
    shared: planMove(state, next, move, null),
  };
}

it("draws from the correct Network and only turns up the owner's card", () => {
  const { own, rival, shared } = perform(main(), "draw");
  expect(own.paths).toMatchObject([
    {
      from: "0:network",
      to: "0:council:5",
      cue: "card.draw",
      sourceImage: undefined,
      destinationImage: expect.any(String),
    },
  ]);
  for (const plan of [rival, shared]) {
    expect(plan.paths).toMatchObject([
      { from: "0:network", to: "0:council", sourceImage: undefined, destinationImage: undefined },
    ]);
  }
});
it("keeps a staged card anonymous on the other side and during handoff", () => {
  const { own, rival, shared } = perform(main(), "stage");
  expect(own.paths[0].sourceImage).toBeTruthy();
  expect(own.highlights.map((h) => h.anchor)).not.toContain(own.paths[0].from);
  for (const plan of [rival, shared]) {
    expect(plan.paths).toMatchObject([
      {
        from: "0:council",
        to: "0:grid:0",
        sourceImage: undefined,
        destinationImage: undefined,
        cue: "card.play",
      },
    ]);
    expect(plan.label).toContain("Council → Front archives");
  }
});
it("shows replacement in both directions without exposing private opening choices", () => {
  const state = opening();
  const toggle = getLegalMoves(state, 0).find((m) => m.kind === "mulliganToggle")!;
  const selected = applyMove(state, 0, toggle.id);
  expect(planAutomaticMove(state, selected, toggle)).toBeNull();
  expect(planMove(state, selected, toggle, 1).cue).toBeUndefined();
  expect(planMove(state, selected, toggle, 0).cue).toBe("choice.confirm");
  const { own, rival } = perform(selected, "mulliganConfirm");
  expect(own.paths.map((p) => p.to).sort()).toEqual(["0:council:4", "0:network"]);
  expect(rival.paths).toEqual([]);
  expect(rival.cue).toBe(perform(state, "mulliganConfirm").rival.cue);
  expect(own.cue).toBe("deck.shuffle");
});
it("covers all practice decisions and keeps hidden opening picks silent", () => {
  const seen = new Set<string>();
  for (const seed of [1, 4]) {
    let state = createGame({
      seed,
      decks: [starterDecks[seed % 4].id, starterDecks[(seed + 1) % 4].id],
      firstPlayer: 0,
    });
    for (let i = 0; i < 900 && state.winner === null; i++) {
      const view = projectGame(state, state.actor);
      // Exercise legal alternatives too, even when the bot always passes or avoids them.
      for (const option of view.moves) {
        if (seen.has(option.kind)) continue;
        const outcome = applyMove(state, state.actor, option.id);
        const plan = planMove(state, outcome, option, state.actor);
        expect(plan.cue ?? plan.paths[0]?.cue, option.kind).toBeTruthy();
        expect(plan.label, option.kind).not.toContain(" · Confirm");
        expect(plan.highlights.length + plan.paths.length).toBeGreaterThan(0);
        if (option.kind === "archive")
          expect(
            plan.paths.some((path) => path.to.endsWith(":archives") && path.cue === "card.discard"),
          ).toBe(true);
        if (option.kind === "shift")
          expect(
            plan.paths.some(
              (path) =>
                path.from.endsWith(":grid:" + option.from) &&
                path.to.endsWith(":grid:" + option.slot),
            ),
          ).toBe(true);
        if (option.kind === "forge") expect(plan.paths.some((path) => path.flip)).toBe(true);
        seen.add(option.kind);
      }
      const move = chooseBotMove(view)!;
      const next = applyMove(state, state.actor, move.id);
      const plan = planMove(state, next, move, 0);
      expect(plan.label, move.kind).not.toContain("undefined");
      if (move.kind === "mulliganToggle" && state.actor !== 0) {
        expect(plan.cue).toBeUndefined();
        expect(plan.paths).toEqual([]);
      } else expect(plan.cue ?? plan.paths[0]?.cue, move.kind).toBeTruthy();
      expect(plan.highlights.length + plan.paths.length).toBeGreaterThan(0);
      state = next;
    }
    expect(state.winner).not.toBeNull();
  }
  expect([...seen].sort()).toEqual(
    [
      "mulliganToggle",
      "mulliganConfirm",
      "pass",
      "collect",
      "gain",
      "draw",
      "stage",
      "passReaction",
      "forge",
      "ability",
      "shift",
      "delve",
      "avoid",
      "discover",
      "trigger",
      "skipTrigger",
      "take",
      "leave",
      "continue",
      "retreat",
      "heat",
      "skipHeat",
      "confront",
      "effect",
      "payBarrier",
      "archive",
      "rush",
    ].sort(),
  );
}, 15000);

it("plays one cue on an accepted drop or click without waiting for the drag overlay", () => {
  const before = main();
  const move = getLegalMoves(before, before.actor).find((m) => m.kind === "stage")!;
  const after = applyMove(before, before.actor, move.id);
  for (const dragged of [false, true]) {
    const plan = planMove(before, after, move, before.actor, dragged);
    expect([plan.cue, ...plan.paths.map((path) => path.cue)].filter(Boolean)).toEqual([
      "card.play",
    ]);
    expect(plan.label).toContain("Council → Front archives");
    expect(plan.paths).toHaveLength(dragged ? 0 : 1);
  }
});
