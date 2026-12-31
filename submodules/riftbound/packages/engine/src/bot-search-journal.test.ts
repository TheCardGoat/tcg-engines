import { expect, it } from "vitest";
import { decideRiftboundExpert } from "./bot.ts";
import { applyAction } from "./reducer.ts";
import { RiftboundTestEngine } from "./test-engine.ts";

it("search does not alter the authoritative journal and commits through the full native state", () => {
  const game = new RiftboundTestEngine({
    p1: { board: [{ cardId: "ogn-219-298" }] },
    p2: { board: [{ cardId: "ogn-219-298" }] },
  });
  game.playerOne.endTurn();
  const state = game.state;
  expect(state.events.length).toBeGreaterThan(0);
  const before = structuredClone(state);
  const decision = decideRiftboundExpert(state, { maxNodes: 128 });
  expect(state).toEqual(before);
  expect(decision).toEqual(decideRiftboundExpert({ ...state, events: [] }, { maxNodes: 128 }));
  const result = applyAction(state, state.prompt?.player ?? state.priority, decision.action);
  expect(result.ok).toBe(true);
  expect(result.state.events.slice(0, before.events.length)).toEqual(before.events);
  expect(state).toEqual(before);
});
