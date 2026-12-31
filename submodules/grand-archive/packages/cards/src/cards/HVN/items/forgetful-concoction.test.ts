import { manaroot } from "../../ALC/tokens/manaroot.ts";
import { fraysia } from "../../ALC/tokens/fraysia.ts";
import { proveBrewPotion } from "../../../testing/brew-potion.ts";
import { describe } from "vitest";
import { forgetfulConcoction } from "./forgetful-concoction.ts";

/** @covers 7kr1haizu8-a1 */
describe("Forgetful Concoction Brew", () => {
  proveBrewPotion({
    card: forgetfulConcoction,
    reserveCost: 7,
    ingredients: [manaroot, fraysia],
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

/** @covers 7kr1haizu8-a3 */
for (const actor of ["p1", "p2"])
  for (const ownTurn of [false, true])
    for (const count of [0, 1, 2, 4])
      it(`${actor}: target ${count} memory cards on ${ownTurn ? "own" : "opposing"} turn`, () => {
        const champion = enableAllTestElements(
          createClassBonusTestChampion(forgetfulConcoction, false, "activation-discount"),
        );
        const deck = Array.from({ length: 8 }, () => woodlandSquirrels);
        const owner = {
          champion,
          zones: { field: [forgetfulConcoction], memory: [woodlandSquirrels], "main-deck": deck },
        };
        const foe = {
          champion,
          zones: {
            memory: Array.from({ length: count }, () => woodlandSquirrels),
            "main-deck": deck,
          },
        };
        let game = GrandArchiveTestEngine.startFixture({
          firstPlayer: (actor === "p1") === ownTurn ? "playerOne" : "playerTwo",
          playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
          playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
        });
        let p = game.player(actor),
          q = game.player(actor === "p1" ? "p2" : "p1");
        if (!ownTurn) q.pass();
        const source = p.card(forgetfulConcoction),
          memory = q.zone("memory"),
          top = p.zone("main-deck")[0]!,
          before = structuredClone(game.state);
        expect(() =>
          p.activateAbility(source, "7kr1haizu8-a3", { targets: { "target-opponent": [p.id] } }),
        ).toThrow();
        expect(game.state).toEqual(before);
        p.activateAbility(source, "7kr1haizu8-a3", { targets: { "target-opponent": [q.id] } });
        expect(game.state.objects[source.objectId]!.zone).toBe("graveyard");
        expect(q.zone("memory")).toEqual(memory);
        game = restoreImbuedEntry(game);
        p = game.player(actor);
        q = game.player(q.id);
        passEffectsStack(game);
        const removed = memory.filter((c) => game.state.objects[c.objectId]!.zone === "banishment");
        expect(removed).toHaveLength(Math.min(2, count));
        expect(q.zone("memory")).toHaveLength(count - removed.length);
        expect(p.zone("memory")).toHaveLength(1);
        expect(game.state.objects[top.objectId]!.zone).toBe("hand");
        if (ownTurn) advanceToMain(game, q.id, game.state.turn.number);
        for (
          let step = 0;
          step < 40 && !(game.state.turn.playerId === q.id && game.state.turn.phase === "end");
          step++
        ) {
          const wait = game.waitState();
          if (wait.kind !== "opportunity") throw new Error(`Unexpected ${wait.kind}`);
          game.player(wait.playerId).pass();
        }
        expect(game.state.turn.playerId).toBe(q.id);
        expect(game.state.turn.phase).toBe("end");
        game = restoreImbuedEntry(game);
        p = game.player(actor);
        q = game.player(q.id);
        passEffectsStack(game);
        for (const card of removed) {
          expect(game.state.objects[card.objectId]!.zone).toBe("memory");
          expect(q.zone("memory").map((c) => c.objectId)).toContain(card.objectId);
        }
        expect(p.zone("memory")).toHaveLength(1);
      });

import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";

for (const actor of ["p1", "p2"])
  it(`${actor}: does not return a banished card that moved elsewhere`, () => {
    const champion = enableAllTestElements(
      createClassBonusTestChampion(forgetfulConcoction, false, "activation-discount"),
    );
    const move = entryConditionResponse("forgetful-move-banished", {
      kind: "move",
      subject: { kind: "each", collection: { zones: ["banishment"], player: "controller" } },
      from: "banishment",
      destination: { zone: "graveyard" },
    });
    const deck = Array.from({ length: 8 }, () => woodlandSquirrels);
    const owner = { champion, zones: { field: [forgetfulConcoction], "main-deck": deck } };
    const foe = {
      champion,
      zones: { memory: [woodlandSquirrels, woodlandSquirrels], hand: [move], "main-deck": deck },
    };
    let game = GrandArchiveTestEngine.startFixture({
      firstPlayer: actor === "p1" ? "playerTwo" : "playerOne",
      playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
      playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
    });
    let p = game.player(actor),
      q = game.player(actor === "p1" ? "p2" : "p1");
    const memory = q.zone("memory");
    q.pass();
    p.activateAbility(p.card(forgetfulConcoction), "7kr1haizu8-a3", {
      targets: { "target-opponent": [q.id] },
    });
    passEffectsStack(game);
    for (const card of memory) expect(game.state.objects[card.objectId]!.zone).toBe("banishment");
    const wait = game.waitState();
    if (wait.kind !== "opportunity") throw new Error(`Unexpected ${wait.kind}`);
    if (wait.playerId !== q.id) game.player(wait.playerId).pass();
    q.activate(move);
    passEffectsStack(game);
    for (const card of memory) expect(game.state.objects[card.objectId]!.zone).toBe("graveyard");
    for (let step = 0; step < 40 && game.state.turn.phase !== "end"; step++) {
      const current = game.waitState();
      if (current.kind !== "opportunity") throw new Error(`Unexpected ${current.kind}`);
      game.player(current.playerId).pass();
    }
    expect(game.state.turn.phase).toBe("end");
    game = restoreImbuedEntry(game);
    p = game.player(actor);
    q = game.player(q.id);
    passEffectsStack(game);
    for (const card of memory) expect(game.state.objects[card.objectId]!.zone).toBe("graveyard");
  });
