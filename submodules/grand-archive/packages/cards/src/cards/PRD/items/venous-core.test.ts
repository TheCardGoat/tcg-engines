import { describe, expect, it } from "vitest";
import { deriveGrandArchiveNumericProperty } from "@tcg/grand-archive-engine/runtime";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { copies } from "../../../testing/card-scenario.ts";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
} from "../../../testing/class-bonus-test-champion.ts";
import { damageScenario } from "../../../testing/damage-scenario.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { proveElysianAura } from "../../../testing/elysian-aura.ts";
import { materializeWithPublicSelection } from "../../../testing/materialization-payment.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { flickeringCinder } from "../../DTR/actions/flickering-cinder.ts";
import { astralSeal } from "../../P26/actions/astral-seal.ts";
import { breakApart } from "../../P26/actions/break-apart.ts";
import { aeneanScorchingComet } from "../actions/aenean-scorching-comet.ts";
import { elysianOrphan } from "../allies/elysian-orphan.ts";
import { venousCore } from "./venous-core.ts";

/** @covers YTO70fFsBY-a1
 * @covers YTO70fFsBY-a3
 */
describe("Venous Core", () => {
  it("requires its controller's Elysian ally and grants life only while on the field", () => {
    const champion = enableAllTestElements(
      createClassBonusTestChampion(venousCore, true, "floating-memory"),
    );
    const game = GrandArchiveTestEngine.startFixture({
      phase: "materialize",
      playerOne: {
        champion,
        zones: {
          "material-deck": [venousCore],
          memory: [woodlandSquirrels],
          field: [elysianOrphan, woodlandSquirrels],
          hand: [breakApart, ...Array.from({ length: 5 }, () => woodlandSquirrels)],
          "main-deck": [woodlandSquirrels],
        },
      },
      playerTwo: { champion, zones: { field: [elysianOrphan] } },
    });
    const p = game.player("player-one"),
      q = game.player("player-two"),
      source = p.card(venousCore),
      paid = p.card(elysianOrphan);
    const life = (playerId: string) => {
      const player = game.player(playerId),
        hero = player.card(champion);
      return deriveGrandArchiveNumericProperty(game.state.objects[hero.objectId]!, "life", {
        program: game.program,
        state: game.state,
        controllerId: player.id,
        bindings: {},
      });
    };
    expect(life(p.id)).toBe(15);
    for (const selection of [
      [],
      [p.card(woodlandSquirrels, { zone: "field" }).objectId],
      [q.card(elysianOrphan).objectId],
    ]) {
      const before = game.state;
      expect(() => p.materialize(source, { costSelections: [selection] })).toThrow();
      expect(game.state).toEqual(before);
    }
    materializeWithPublicSelection(
      game,
      source.objectId,
      [paid.objectId],
      q.card(elysianOrphan).objectId,
    );
    passEffectsStack(game);
    advanceToMain(game, p.id);
    expect(game.state.objects[paid.objectId]!.zone).toBe("graveyard");
    expect(life(p.id)).toBe(20);
    expect(life(q.id)).toBe(15);
    p.activate(breakApart, {
      reservePayment: p
        .cards(woodlandSquirrels, { zone: "hand" })
        .slice(0, 5)
        .map((ref) => ({ kind: "card", cardId: ref.objectId })),
      targets: { "target-1": [source.objectId] },
    });
    passEffectsStack(game);
    expect(game.state.objects[source.objectId]!.zone).toBe("banishment");
    expect(life(p.id)).toBe(15);
    expect(life(q.id)).toBe(15);
  });
});

/** @covers YTO70fFsBY-a2 */
describe("venous-core — Elysian Aura", () => {
  proveElysianAura(venousCore);
});

/** @covers YTO70fFsBY-a4 */
for (const name of ["Dante", "Other"])
  for (const damage of [24, 25, 26])
    for (const aenean of [true, false])
      it(`protects only Aenean Spells from negation at 25 damage, ${name}, damage=${damage}, Aenean=${aenean}`, () => {
        const card = aenean ? aeneanScorchingComet : flickeringCinder;
        const { p, q, game, object, pay } = damageScenario(venousCore, damage, {
          name,
          reserve: 2,
          zones: { field: [venousCore], hand: [card] },
          opponent: { hand: [astralSeal, ...copies(3)] },
        });
        const spell = p.card(card),
          foe = q.zone("field")[0]!;
        p.activate(spell, {
          reservePayment: pay(aenean ? 2 : 1),
          targets: { "target-1": [foe.objectId] },
        });
        p.pass();
        q.activate(astralSeal, {
          targets: { "target-stack-item": [game.state.stack[0]!.id] },
          reservePayment: q
            .cards(woodlandSquirrels)
            .map((c) => ({ kind: "card" as const, cardId: c.objectId })),
        });
        passEffectsStack(game);
        const safe = aenean && name === "Dante" && damage >= 25;
        expect(object(foe).damage).toBe(safe ? 2 : 0);
        expect(object(spell).zone).toBe(safe ? "graveyard" : "banishment");
      });
