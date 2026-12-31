import { expect, it } from "vitest";
import { createRiftboundExpert } from "./bot.ts";
import { applyAction } from "./reducer.ts";
import { replayGame } from "./replay.ts";
import { definition, units, board } from "./queries.ts";
import { decideRiftboundExpert as shallow } from "../tools/reference/bot-v1.ts";
import {
  ireliaOpening,
  yiOpening,
  reviewYiLoss,
} from "../tools/reference/integrated-v4-findings.ts";
const review = { reviewSafety: true, maxNodes: 768, depth: 6, beamWidth: 3, candidatesPerNode: 24 };
it("funds Alpha Strike including target costs and wins the recorded review position", () => {
  let state = replayGame(reviewYiLoss.config, reviewYiLoss.actions.slice(0, 270));
  const bots = { p1: createRiftboundExpert(review), p2: createRiftboundExpert(review) };
  let alpha = false;
  for (let i = 0; i < 60 && !state.winner; i++) {
    const seat = state.prompt?.player ?? state.priority;
    const d = bots[seat](state);
    expect(d.nodes).toBeLessThanOrEqual(768);
    if (d.action.type === "play" && definition(state.cards[d.action.card]).name === "Alpha Strike")
      alpha = true;
    const r = applyAction(state, seat, d.action);
    expect(r.ok).toBe(true);
    if (!r.ok) throw Error(r.error);
    state = r.state;
  }
  expect(alpha).toBe(true);
  expect(state.winner).toBe("p2");
}, 30000);
for (const [name, fixture, prefix] of [
  ["Irelia", ireliaOpening, 35],
  ["Yi", yiOpening, 22],
] as const) {
  it(`develops units through the recorded ${name} opening turn`, () => {
    let state = replayGame(fixture.config, fixture.actions.slice(0, prefix));
    const turn = state.turn;
    const decide = createRiftboundExpert();
    let pumps = 0;
    for (let i = 0; i < 80 && state.turn === turn && !state.winner; i++) {
      const seat = state.prompt?.player ?? state.priority;
      const d =
        seat === "p2" ? decide(state) : shallow(state, { maxNodes: 48, depth: 1, beamWidth: 1 });
      expect(d.nodes).toBeLessThanOrEqual(2048);
      if (
        seat === "p2" &&
        d.action.type === "play" &&
        ["En Garde", "Discipline"].includes(definition(state.cards[d.action.card]).name)
      )
        pumps++;
      const r = applyAction(state, seat, d.action);
      expect(r.ok).toBe(true);
      if (!r.ok) throw Error(r.error);
      state = r.state;
    }
    expect(state.turn).toBeGreaterThan(turn);
    expect(units(state, "p2").length).toBeGreaterThanOrEqual(2);
    expect(
      board(state, "p2").filter((c) => definition(c).kind === "rune").length,
    ).toBeGreaterThanOrEqual(5);
    if (name === "Irelia") expect(pumps).toBe(0);
  }, 30000);
}
