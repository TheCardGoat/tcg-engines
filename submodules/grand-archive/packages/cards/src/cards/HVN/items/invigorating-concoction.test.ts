import { manaroot } from "../../ALC/tokens/manaroot.ts";
import { fraysia } from "../../ALC/tokens/fraysia.ts";
import { proveBrewPotion } from "../../../testing/brew-potion.ts";
import { describe } from "vitest";
import { invigoratingConcoction } from "./invigorating-concoction.ts";

/** @covers nsjukk5zk4-a1 */
describe("Invigorating Concoction Brew", () => {
  proveBrewPotion({
    card: invigoratingConcoction,
    reserveCost: 7,
    ingredients: [fraysia, manaroot],
    wrongIngredients: [manaroot, manaroot],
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

/** @covers nsjukk5zk4-a2 */
for (const actor of ["p1", "p2"])
  it(`${actor}: enters rested and wakes on its controller's next turn`, () => {
    const champion = enableAllTestElements(
      createClassBonusTestChampion(invigoratingConcoction, false, "activation-discount"),
    );
    const deck = Array.from({ length: 8 }, () => woodlandSquirrels);
    const owner = {
      champion,
      zones: {
        hand: [invigoratingConcoction, ...Array.from({ length: 7 }, () => woodlandSquirrels)],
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
      source = p.card(invigoratingConcoction);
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
      p.activateAbility(source, "nsjukk5zk4-a3", { targets: { "target-1": [] } }),
    ).toThrow();
    expect(game.state).toEqual(before);
    advanceToMain(game, actor, game.state.turn.number);
    expect(game.state.objects[source.objectId]!.states.has("rested")).toBe(false);
  });

/** @covers nsjukk5zk4-a3 */
for (const actor of ["p1", "p2"])
  for (const targetKind of ["none", "own", "opponent"] as const)
    for (const deckSize of [0, 1])
      it(`${actor}: buff target=${targetKind} and draw from ${deckSize} cards`, () => {
        const champion = enableAllTestElements(
          createClassBonusTestChampion(invigoratingConcoction, false, "activation-discount"),
        );
        const owner = {
          champion,
          zones: {
            field: [invigoratingConcoction, giantTortoise],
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
          source = p.card(invigoratingConcoction),
          own = p.card(giantTortoise),
          enemy = q.card(giantTortoise),
          target = targetKind === "none" ? undefined : targetKind === "own" ? own : enemy,
          top = p.zone("main-deck")[0];
        const before = structuredClone(game.state);
        for (const ids of [[p.card(champion).objectId], [own.objectId, enemy.objectId]]) {
          expect(() =>
            p.activateAbility(source, "nsjukk5zk4-a3", { targets: { "target-1": ids } }),
          ).toThrow();
          expect(game.state).toEqual(before);
        }
        p.activateAbility(source, "nsjukk5zk4-a3", {
          targets: { "target-1": target ? [target.objectId] : [] },
        });
        expect(game.state.objects[source.objectId]!.zone).toBe("graveyard");
        expect(game.state.objects[own.objectId]!.counters.buff ?? 0).toBe(0);
        game = restoreImbuedEntry(game);
        p = game.player(actor);
        q = game.player(q.id);
        passEffectsStack(game);
        expect(game.state.objects[own.objectId]!.counters.buff ?? 0).toBe(
          targetKind === "own" ? 2 : 0,
        );
        expect(game.state.objects[enemy.objectId]!.counters.buff ?? 0).toBe(
          targetKind === "opponent" ? 2 : 0,
        );
        expect(game.state.players[p.id]!.lost).toBe(deckSize === 0);
        if (top) expect(game.state.objects[top.objectId]!.zone).toBe("hand");
      });
