import { fraysia } from "../../ALC/tokens/fraysia.ts";
import { springleaf } from "../../ALC/tokens/springleaf.ts";
import { proveBrewPotion } from "../../../testing/brew-potion.ts";
import { describe } from "vitest";
import { explosiveConcoction } from "./explosive-concoction.ts";

/** @covers yorsltrnu3-a1 */
describe("Explosive Concoction Brew", () => {
  proveBrewPotion({
    card: explosiveConcoction,
    reserveCost: 7,
    ingredients: [springleaf, fraysia],
    wrongIngredients: [fraysia, fraysia],
  });
});

import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
} from "../../../testing/class-bonus-test-champion.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";

/** @covers yorsltrnu3-a2 */
for (const actor of ["p1", "p2"])
  it(`${actor}: enters rested and wakes on its controller's next turn`, () => {
    const champion = enableAllTestElements(
      createClassBonusTestChampion(explosiveConcoction, false, "activation-discount"),
    );
    const deck = Array.from({ length: 8 }, () => woodlandSquirrels);
    const owner = {
      champion,
      zones: {
        hand: [explosiveConcoction, ...Array.from({ length: 7 }, () => woodlandSquirrels)],
        "main-deck": deck,
      },
    };
    const foe = { champion, zones: { "main-deck": deck } };
    const game = GrandArchiveTestEngine.startFixture({
      firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
      playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
      playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
    });
    const p = game.player(actor),
      source = p.card(explosiveConcoction);
    p.activate(source, {
      reservePayment: p
        .cards(woodlandSquirrels, { zone: "hand" })
        .map((c) => ({ kind: "card", cardId: c.objectId })),
    });
    passEffectsStack(game);
    expect(game.state.objects[source.objectId]!.zone).toBe("field");
    expect(game.state.objects[source.objectId]!.states.has("rested")).toBe(true);
    const before = structuredClone(game.state);
    expect(() =>
      p.activateAbility(source, "yorsltrnu3-a3", {
        targets: { "target-1": [p.card(champion).objectId] },
      }),
    ).toThrow();
    expect(game.state).toEqual(before);
    advanceToMain(game, actor, game.state.turn.number);
    expect(game.state.objects[source.objectId]!.states.has("rested")).toBe(false);
  });

/** @covers yorsltrnu3-a3 */
for (const actor of ["p1", "p2"])
  for (const own of [false, true])
    for (const deckSize of [0, 1, 2])
      it(`${actor}: damage ${own ? "own" : "opposing"} champion and draw from ${deckSize} cards`, () => {
        const champion = enableAllTestElements(
          createClassBonusTestChampion(explosiveConcoction, false, "activation-discount"),
        );
        const owner = {
          champion,
          zones: {
            field: [explosiveConcoction, giantTortoise],
            "main-deck": Array.from({ length: deckSize }, () => woodlandSquirrels),
          },
        };
        const foe = {
          champion,
          zones: { field: [giantTortoise], "main-deck": [woodlandSquirrels] },
        };
        let game = GrandArchiveTestEngine.startFixture({
          firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
          playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
          playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
        });
        let p = game.player(actor),
          q = game.player(actor === "p1" ? "p2" : "p1"),
          source = p.card(explosiveConcoction),
          target = (own ? p : q).card(champion),
          other = (own ? q : p).card(champion),
          top = p.zone("main-deck")[0];
        const before = structuredClone(game.state);
        for (const ids of [
          [],
          [p.card(giantTortoise).objectId],
          [target.objectId, other.objectId],
        ]) {
          expect(() =>
            p.activateAbility(source, "yorsltrnu3-a3", { targets: { "target-1": ids } }),
          ).toThrow();
          expect(game.state).toEqual(before);
        }
        p.activateAbility(source, "yorsltrnu3-a3", { targets: { "target-1": [target.objectId] } });
        expect(game.state.objects[source.objectId]!.zone).toBe("graveyard");
        expect(game.markedDamage(target.objectId)).toBe(0);
        game = restoreImbuedEntry(game);
        p = game.player(actor);
        q = game.player(q.id);
        passEffectsStack(game);
        expect(game.markedDamage(target.objectId)).toBe(4);
        expect(game.markedDamage(other.objectId)).toBe(0);
        expect(game.state.players[p.id]!.lost).toBe(deckSize === 0);
        if (top) expect(game.state.objects[top.objectId]!.zone).toBe("hand");
      });
