import { describe } from "vitest";
import { bandersnatchFrumiousFoe } from "./bandersnatch-frumious-foe.ts";

import { proveClassTaunt } from "../../../testing/class-taunt.ts";
/** @covers 4yqL9xtzVi-a1 */
describe("bandersnatchFrumiousFoe — class Taunt", () => {
  proveClassTaunt(bandersnatchFrumiousFoe);
});

import { expect, it } from "vitest";
import {
  GrandArchiveTestEngine,
  grandArchiveObjectActiveKeywords,
} from "@tcg/grand-archive-engine/testing";
import { deriveGrandArchiveNumericProperty } from "@tcg/grand-archive-engine/runtime";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
} from "../../../testing/class-bonus-test-champion.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { powercell } from "../../MRC/tokens/powercell.ts";

/** @covers 4yqL9xtzVi-a3 */
for (const actor of ["p1", "p2"])
  it(`${actor}: sacrifice other allies to gain power and cleave until end of turn`, () => {
    const champion = enableAllTestElements(
      createClassBonusTestChampion(bandersnatchFrumiousFoe, false, "activation-discount"),
    );
    const deck = Array.from({ length: 8 }, () => woodlandSquirrels);
    const owner = {
      champion,
      zones: {
        field: [bandersnatchFrumiousFoe, woodlandSquirrels, woodlandSquirrels, powercell],
        hand: Array.from({ length: 4 }, () => woodlandSquirrels),
        "main-deck": deck,
      },
    };
    const foe = {
      champion,
      zones: { field: [giantTortoise, woodlandSquirrels], "main-deck": deck },
    };
    let game = GrandArchiveTestEngine.startFixture({
      firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
      playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
      playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
    });
    let p = game.player(actor),
      q = game.player(actor === "p1" ? "p2" : "p1"),
      source = p.card(bandersnatchFrumiousFoe),
      allies = p.cards(woodlandSquirrels, { zone: "field" }),
      hero = q.card(champion),
      tortoise = q.card(giantTortoise);
    const pay = (n: number) =>
      game
        .player(actor)
        .cards(woodlandSquirrels, { zone: "hand" })
        .slice(0, n)
        .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
    const power = () =>
      deriveGrandArchiveNumericProperty(game.state.objects[source.objectId]!, "power", {
        program: game.program,
        state: game.state,
        controllerId: game.player(actor).id,
        bindings: {},
      });
    const cleave = () =>
      grandArchiveObjectActiveKeywords(
        game.program,
        game.state,
        game.state.objects[source.objectId]!,
      ).some((k) => k.name === "cleave");
    const before = structuredClone(game.state);
    for (const ids of [
      [],
      [source.objectId],
      [p.card(powercell).objectId],
      [q.card(woodlandSquirrels, { zone: "field" }).objectId],
    ]) {
      expect(() =>
        p.activateAbility(source, "4yqL9xtzVi-a3", {
          reservePayment: pay(2),
          costSelections: [ids],
        }),
      ).toThrow();
      expect(game.state).toEqual(before);
    }
    expect(() =>
      p.activateAbility(source, "4yqL9xtzVi-a3", {
        reservePayment: pay(1),
        costSelections: [[allies[0]!.objectId]],
      }),
    ).toThrow();
    expect(game.state).toEqual(before);
    for (let n = 1; n <= 2; n++) {
      p.activateAbility(source, "4yqL9xtzVi-a3", {
        reservePayment: pay(2),
        costSelections: [[allies[n - 1]!.objectId]],
      });
      expect(game.state.objects[allies[n - 1]!.objectId]!.zone).toBe("graveyard");
      expect(power()).toBe(2 + 2 * (n - 1));
      game = restoreImbuedEntry(game);
      p = game.player(actor);
      q = game.player(q.id);
      passEffectsStack(game);
      expect(power()).toBe(2 + 2 * n);
      expect(cleave()).toBe(true);
    }
    p.execute({
      move: "declare-attack",
      attackerId: source.objectId,
      targetIds: [],
      cleavePlayerId: q.id,
    });
    game.resolveCombatWithoutRetaliation();
    expect(game.markedDamage(hero.objectId)).toBe(6);
    expect(game.state.objects[tortoise.objectId]!.zone).toBe("graveyard");
    advanceToMain(game, actor, game.state.turn.number);
    expect(power()).toBe(2);
    expect(cleave()).toBe(false);
  });

import { sparkAlight } from "../../DOA/actions/spark-alight.ts";

/** @covers 4yqL9xtzVi-a2 */
for (const actor of ["p1", "p2"])
  it(`${actor}: damage to Bandersnatch triggers recovery for its controller`, () => {
    const champion = enableAllTestElements(
      createClassBonusTestChampion(bandersnatchFrumiousFoe, false, "activation-discount"),
    );
    const owner = {
      champion,
      zones: {
        field: [bandersnatchFrumiousFoe],
        hand: [
          sparkAlight,
          sparkAlight,
          sparkAlight,
          ...Array.from({ length: 6 }, () => woodlandSquirrels),
        ],
      },
    };
    const foe = { champion };
    let game = GrandArchiveTestEngine.startFixture({
      firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
      playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
      playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
    });
    let p = game.player(actor),
      q = game.player(actor === "p1" ? "p2" : "p1"),
      source = p.card(bandersnatchFrumiousFoe),
      hero = p.card(champion),
      enemy = q.card(champion);
    const hit = (target: typeof hero.objectId) =>
      p.activate(p.cards(sparkAlight, { zone: "hand" })[0]!, {
        reservePayment: p
          .cards(woodlandSquirrels, { zone: "hand" })
          .slice(0, 2)
          .map((c) => ({ kind: "card", cardId: c.objectId })),
        targets: { "target-1": [target] },
      });
    hit(hero.objectId);
    passEffectsStack(game);
    expect(game.markedDamage(hero.objectId)).toBe(2);
    hit(source.objectId);
    p.pass();
    q.pass();
    expect(game.markedDamage(source.objectId)).toBe(2);
    expect(game.markedDamage(hero.objectId)).toBe(2);
    expect(
      game.state.stack.some(
        (item) => item.kind === "triggered-ability" && item.ability.id === "4yqL9xtzVi-a2",
      ),
    ).toBe(true);
    game = restoreImbuedEntry(game);
    p = game.player(actor);
    q = game.player(q.id);
    passEffectsStack(game);
    expect(game.markedDamage(hero.objectId)).toBe(0);
    expect(game.markedDamage(enemy.objectId)).toBe(0);
    hit(source.objectId);
    passEffectsStack(game);
    expect(game.markedDamage(source.objectId)).toBe(4);
    expect(game.markedDamage(hero.objectId)).toBe(0);
  });
