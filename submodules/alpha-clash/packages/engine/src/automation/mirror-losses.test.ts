import { describe, expect, it } from "vite-plus/test";
import { applyCommand } from "../commands.ts";
import { createInitialState } from "../state.ts";
import { createAlphaClashExpert } from "./expert-oracle.ts";
import { alphaClashSearchActor } from "./search-state.ts";
import { mirrorLossCases } from "./fixtures/mirror-losses.ts";

/** Start at setup and replay native actions; no pending effects are seeded. */
function position(index: number) {
  const sample = mirrorLossCases[index];
  let state = createInitialState(sample.options);
  for (const command of sample.commands) {
    const result = applyCommand(state, command);
    expect(result.success, JSON.stringify(command)).toBe(true);
    state = result.state;
  }
  return { state, seat: sample.seat };
}

describe("Season 3 mirror loss regressions", () => {
  it("wins with War's ready army instead of ending the turn before combat resolves", () => {
    let { state, seat } = position(0);
    const turn = state.turnNumber;
    const expert = createAlphaClashExpert();
    // Many targets for Strife must not crowd other attackers out of reply search.
    const firstDecision = expert.decide(state, seat);
    expect(firstDecision.command?.type).toBe("initiateClash");
    for (let n = 0; n < 100 && state.phase.name !== "complete" && state.turnNumber === turn; n++) {
      const actor = alphaClashSearchActor(state);
      if (!actor) throw Error("Missing actor");
      // Execute the already-inspected opening decision rather than searching
      // the identical 768-node position a second time.
      const decision = n === 0 ? firstDecision : expert.decide(state, actor);
      expect(decision.diagnostics.nodesEvaluated).toBeLessThanOrEqual(768);
      if (!decision.command) throw Error("Missing command");
      const result = applyCommand(state, decision.command);
      expect(result.success).toBe(true);
      state = result.state;
    }
    expect(state.phase).toMatchObject({ name: "complete", winner: seat });
    expect(state.turnNumber).toBe(turn);
    // This whole-turn regression performs many bounded decisions. Its wall
    // time includes contention with the full catalog suite; it is not a
    // per-decision responsiveness benchmark (the browser worker has that bound).
  }, 90_000);

  it("develops Valen's third resource while holding cards above its current curve", () => {
    const { state, seat } = position(1);
    expect(state.phase).toEqual({ name: "expansion", step: "resource" });
    const decision = createAlphaClashExpert().decide(state, seat);
    expect(decision.command?.type).toBe("deployResource");
    if (!decision.command) throw Error("Missing command");
    const result = applyCommand(state, decision.command);
    expect(result.success).toBe(true);
    expect(
      Object.values(result.state.cards).filter(
        (c) => c.controller === seat && c.zone === "resource",
      ),
    ).toHaveLength(3);
  });

  it("plays Valen's available threat before spending resources on Portal toggles", () => {
    const { state, seat } = position(2);
    const portalOpen = state.portalOpen;
    const expert = createAlphaClashExpert();
    const decision = expert.decide(state, seat);
    expect(decision.diagnostics.nodesEvaluated).toBeLessThanOrEqual(768);
    expect(decision.command).toMatchObject({ type: "playCard", cardId: "player-two-81" });
    if (!decision.command || decision.command.type !== "playCard") throw Error("Missing play");
    const cardId = decision.command.cardId;
    let result = applyCommand(state, decision.command);
    expect(result.success).toBe(true);
    for (let n = 0; n < 20 && result.state.cards[cardId].zone === "standby"; n++) {
      const actor = alphaClashSearchActor(result.state);
      if (!actor) throw Error("Missing actor");
      const reply = expert.decide(result.state, actor);
      expect(reply.diagnostics.nodesEvaluated).toBeLessThanOrEqual(768);
      const next = reply.command;
      if (!next) throw Error("Missing command");
      result = applyCommand(result.state, next);
      expect(result.success).toBe(true);
    }
    expect(result.state.definitions[result.state.cards[cardId].definitionId].name).toBe(
      "LINN, Adaptable Fighter",
    );
    expect(result.state.cards[cardId].zone).toBe("clash");
    expect(result.state.portalOpen).toBe(portalOpen);
    // Includes the initial search and all responses that settle the play.
  }, 30_000);
});
