import { describe, expect, it } from "vitest";
import { adjudicateMatch, applyMatchAction, projectMatch, RiftboundTestEngine } from "./index.ts";
import type { MatchAdjudication } from "./index.ts";
import { Match, fields } from "./match-test-helpers.ts";
function judge(g: Match, command: MatchAdjudication) {
  const before = structuredClone(g.state),
    r = adjudicateMatch(g.state, command);
  expect(g.state).toEqual(before);
  if (!r.ok) throw Error(r.error);
  g.state = r.state;
}
function end(g: Match) {
  const p = g.state.game!.turnPlayer;
  g.act(p, { type: "gameAction", action: { type: "endTurn" } });
}
function finishMulligans(g: Match) {
  while (g.state.game!.phase === "mulligan")
    g.act(g.state.game!.priority, { type: "gameAction", action: { type: "mulligan", cards: [] } });
}
function assertProgress(
  g: Match,
  total: number,
  remaining: number,
  stage: "finishingTurn" | "additionalTurns" | "complete",
) {
  const additional = Math.min(total - 1, total - remaining);
  for (const p of ["p1", "p2"] as const) {
    const authoritative = structuredClone(g.state),
      view = projectMatch(authoritative, p);
    expect(view.game?.roundEnd).toMatchObject({
      totalTurns: total,
      remainingTurns: remaining,
      stage,
      additionalTurnLimit: total - 1,
      additionalTurn: additional,
    });
    expect(view.game?.turnPlayer).toBe(g.state.game!.turnPlayer);
    view.game!.roundEnd!.totalTurns = 99;
    expect(authoritative.game!.roundEnd!.totalTurns).toBe(total);
  }
}
// Tournament 502.4.b concerns the end-of-match turn procedure in 408, not spell-granted turns.
describe("public end-of-match countdown progress", () => {
  for (const p of ["p1", "p2"] as const)
    for (const mode of ["swiss", "elimination"] as const)
      it(`${p}'s active turn and all three additional ${mode} turns are public to both players`, () => {
        const g = new Match();
        g.start();
        const fixture = new RiftboundTestEngine({ p1: { points: 2 } }, fields.slice(0, 2)).state;
        fixture.turnPlayer = p;
        fixture.priority = p;
        g.state.game = fixture;
        judge(g, { type: "roundTime", mode });
        assertProgress(g, 4, 4, "finishingTurn");
        const command = { type: "gameAction" as const, action: { type: "endTurn" as const } },
          json = applyMatchAction(JSON.parse(JSON.stringify(g.state)), p, command);
        expect(json.ok).toBe(true);
        end(g);
        if (json.ok) expect(json.state).toEqual(g.state);
        assertProgress(g, 4, 3, "additionalTurns");
        end(g);
        assertProgress(g, 4, 2, "additionalTurns");
        end(g);
        assertProgress(g, 4, 1, "additionalTurns");
        end(g);
        assertProgress(g, 4, 0, "complete");
        expect(g.state.phase).toBe("finished");
      });
  for (const first of ["p1", "p2"] as const)
    it(`the new elimination tiebreak game with ${first} starting exposes all five additional turns before sudden death`, () => {
      const g = new Match();
      g.start(undefined, undefined, first);
      g.draw();
      judge(g, { type: "roundTime", mode: "elimination" });
      g.start(undefined, undefined, first);
      finishMulligans(g);
      assertProgress(g, 6, 6, "finishingTurn");
      for (let remaining = 5; remaining >= 1; remaining--) {
        end(g);
        assertProgress(g, 6, remaining, "additionalTurns");
      }
      end(g);
      expect(g.state.phase).toBe("playing");
      for (const p of ["p1", "p2"] as const) {
        const view = projectMatch(g.state, p);
        expect(view.game?.roundEnd).toBeUndefined();
        expect(view.game?.winOnNextPoint).toBe(true);
      }
    });
  it("a restart preserves the current additional-turn number rather than presenting a new active turn", () => {
    const g = new Match();
    g.start();
    g.state.game = new RiftboundTestEngine({}, fields.slice(0, 2)).state;
    judge(g, { type: "roundTime", mode: "swiss" });
    end(g);
    assertProgress(g, 4, 3, "additionalTurns");
    judge(g, { type: "restartGame" });
    expect(g.state.game!.phase).toBe("mulligan");
    assertProgress(g, 4, 3, "additionalTurns");
    finishMulligans(g);
    assertProgress(g, 4, 3, "additionalTurns");
  });
});
