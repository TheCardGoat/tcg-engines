import { describe } from "vitest";

import { proveOnEnterDraw } from "../../../testing/on-enter-draw.ts";
import { fanOfSevenDebts } from "./fan-of-seven-debts.ts";

/** @covers k9zhw0gbov-a1 */
describe("Fan of Seven Debts — entry draw", () => {
  proveOnEnterDraw({
    card: fanOfSevenDebts,
    abilityId: "k9zhw0gbov-a1",
    cost: { kind: "memory", amount: 1 },
  });
});

import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "@tcg/grand-archive-engine/simulator";
import { currentsCardFixture, chooseCurrents } from "../../../testing/currents-card-fixture.ts";
import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";

/** @covers k9zhw0gbov-a2 */
for (const actor of ["p1", "p2"])
  for (const from of ["north", "east", "south", "west"] as const)
    for (const to of ["north", "east", "south", "west"] as const) {
      if (from === to) continue;
      it(`${actor}: changes ${from} to ${to} after source banishment`, () => {
        const fixture = currentsCardFixture(actor, { field: [fanOfSevenDebts] });
        let game = fixture.game;
        const { p, q } = fixture;
        if (from !== "north") {
          chooseCurrents(game, actor, from);
          passEffectsStack(game);
        }
        const source = p.card(fanOfSevenDebts).objectId;
        const opposingSource = q.card(fanOfSevenDebts).objectId;
        p.activateAbility(fanOfSevenDebts, "k9zhw0gbov-a2");
        expect(game.state.objects[source]?.zone).toBe("banishment");
        expect(game.state.players[p.id]?.states["shifting-currents"]).toBe(from);
        passEffectsStack(game);
        expect(game.state.decision?.kind).toBe("resolve-direction-choice");
        game = GrandArchiveTestEngine.fromState(
          game.program,
          restoreGrandArchiveMatchSnapshot(
            game.program,
            serializeGrandArchiveMatchSnapshot(game.state),
          ),
        );
        const before = structuredClone(game.state);
        expect(() => answerDecision(game, "resolve-direction-choice", from)).toThrow();
        expect(game.state).toEqual(before);
        answerDecision(game, "resolve-direction-choice", to);
        passEffectsStack(game);
        expect(game.state.players[p.id]?.states["shifting-currents"]).toBe(to);
        expect(game.state.players[q.id]?.states["shifting-currents"]).toBe("north");
        expect(game.state.objects[source]?.zone).toBe("banishment");
        expect(game.state.objects[opposingSource]?.zone).toBe("field");
        const resolved = structuredClone(game.state);
        expect(() =>
          game.player(actor).activateAbility(fanOfSevenDebts, "k9zhw0gbov-a2"),
        ).toThrow();
        expect(game.state).toEqual(resolved);
        expect(game.state.stack).toHaveLength(0);
        expect(game.state.decision).toBeNull();
      });
    }
for (const actor of ["p1", "p2"])
  it(`${actor}: rejects non-Kongming even with Shifting Currents`, () => {
    const { game, p } = currentsCardFixture(actor, { field: [fanOfSevenDebts] }, false);
    const before = structuredClone(game.state);
    expect(() => p.activateAbility(fanOfSevenDebts, "k9zhw0gbov-a2")).toThrow();
    expect(game.state).toEqual(before);
  });
