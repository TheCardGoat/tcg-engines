import { describe, expect, it } from "vitest";
import {
  currentsCardFixture,
  currentsPayment,
  chooseCurrents,
  currentsNegateTrigger,
} from "../../../testing/currents-card-fixture.ts";
import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { usurpTheWinds } from "./usurp-the-winds.ts";

/** @covers ulzrh3pmxq-a2 */
describe("Usurp the Winds — reflexive direction reward", () => {
  for (const actor of ["p1", "p2"])
    for (const from of ["north", "west"] as const)
      for (const to of ["south", "east"] as const) {
        it(`${actor}: ${from} to ${to} creates a draw trigger only for West to South`, () => {
          const { game, p } = currentsCardFixture(actor);
          if (from !== "north") chooseCurrents(game, actor, from);
          const before = p.zone("hand").length;
          chooseCurrents(game, actor, to);
          expect(p.zone("hand")).toHaveLength(before - 2);
          const qualifying = from === "west" && to === "south";
          expect(game.state.stack.filter((item) => item.kind === "triggered-ability")).toHaveLength(
            qualifying ? 1 : 0,
          );
          const copy = restoreImbuedEntry(game);
          for (const current of [game, copy]) {
            passEffectsStack(current);
            expect(current.player(actor).zone("hand")).toHaveLength(
              before - 2 + (qualifying ? 1 : 0),
            );
            expect(current.state.players[p.id]?.states["shifting-currents"]).toBe(to);
          }
        });
      }
  it("declining the direction change creates no trigger", () => {
    const { game, p } = currentsCardFixture();
    chooseCurrents(game, "p1", "west");
    const source = p.cards(usurpTheWinds, { zone: "hand" })[0]!,
      hand = p.zone("hand").length;
    p.activate(source, {
      reservePayment: currentsPayment(game, "p1", 1),
      targets: { "target-1": [] },
    });
    passEffectsStack(game);
    answerDecision(game, "resolve-optional-effect", false);
    expect(game.state.players[p.id]?.states["shifting-currents"]).toBe("west");
    expect(game.state.stack).toHaveLength(0);
    expect(p.zone("hand")).toHaveLength(hand - 2);
  });
});

import { deriveGrandArchiveNumericProperty } from "@tcg/grand-archive-engine/runtime";
import { advanceToMain } from "../../../testing/shifting-currents.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
/** @covers ulzrh3pmxq-a1 */
for (const actor of ["p1", "p2"])
  for (const own of [false, true])
    it(`${actor}: buffs an ${own ? "own" : "opposing"} ally without requiring Kongming, until end of turn`, () => {
      const { game, p, q, champion } = currentsCardFixture(
        actor,
        { field: [woodlandSquirrels] },
        false,
      );
      const target = (own ? p : q).card(woodlandSquirrels, { zone: "field" }),
        source = p.cards(usurpTheWinds, { zone: "hand" })[0]!;
      const stat = (property: "power" | "life") =>
        deriveGrandArchiveNumericProperty(game.state.objects[target.objectId]!, property, {
          program: game.program,
          state: game.state,
          controllerId: p.id,
          bindings: {},
        });
      const before = structuredClone(game.state);
      for (const ids of [
        [p.card(champion).objectId],
        [
          p.card(woodlandSquirrels, { zone: "field" }).objectId,
          q.card(woodlandSquirrels, { zone: "field" }).objectId,
        ],
      ]) {
        expect(() =>
          p.activate(source, {
            reservePayment: currentsPayment(game, actor, 1),
            targets: { "target-1": ids },
          }),
        ).toThrow();
        expect(game.state).toEqual(before);
      }
      p.activate(source, {
        reservePayment: currentsPayment(game, actor, 1),
        targets: { "target-1": [target.objectId] },
      });
      expect(stat("power")).toBe(1);
      passEffectsStack(game);
      expect(game.state.decision).toBeNull();
      expect(stat("power")).toBe(2);
      expect(stat("life")).toBe(2);
      advanceToMain(game, q.id);
      expect(stat("power")).toBe(1);
      expect(stat("life")).toBe(1);
    });
for (const actor of ["p1", "p2"])
  it(`${actor}: the pending draw trigger can be negated after restoration`, () => {
    const { game, p, q } = currentsCardFixture(actor, { hand: [currentsNegateTrigger] });
    chooseCurrents(game, actor, "west");
    const before = p.zone("hand").length;
    chooseCurrents(game, actor, "south");
    const trigger = game.state.stack.at(-1)!;
    expect(trigger.kind).toBe("triggered-ability");
    const copy = restoreImbuedEntry(game);
    for (const current of [game, copy]) {
      current.player(actor).pass();
      current.player(q.id).activate(currentsNegateTrigger, { targets: { trigger: [trigger.id] } });
      passEffectsStack(current);
      expect(current.player(actor).zone("hand")).toHaveLength(before - 2);
      expect(current.state.players[p.id]?.states["shifting-currents"]).toBe("south");
    }
  });

for (const actor of ["p1", "p2"])
  it(`${actor}: an earlier qualifying change does not reward a later nonqualifying activation`, () => {
    const { game, p } = currentsCardFixture(actor);
    chooseCurrents(game, actor, "west");
    chooseCurrents(game, actor, "south");
    passEffectsStack(game);
    const hand = p.zone("hand").length;
    chooseCurrents(game, actor, "east");
    expect(game.state.stack).toHaveLength(0);
    expect(p.zone("hand")).toHaveLength(hand - 2);
  });
