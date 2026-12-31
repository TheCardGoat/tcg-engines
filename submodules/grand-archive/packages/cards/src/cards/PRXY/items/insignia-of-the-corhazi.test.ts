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
import { fishingAccident } from "../../DOA/actions/fishing-accident.ts";
import { elucidatePlans } from "../../RDO/actions/elucidate-plans.ts";
import { insigniaOfTheCorhazi } from "./insignia-of-the-corhazi.ts";

/** @covers 52u81v4c0z-a1 */
for (const actor of ["p1", "p2"])
  it(`${actor}: pays and rests to add one preparation counter to its champion`, () => {
    const champion = enableAllTestElements(
      createClassBonusTestChampion(insigniaOfTheCorhazi, false, "activation-discount"),
    );
    const deck = Array.from({ length: 8 }, () => woodlandSquirrels);
    const owner = {
      champion,
      zones: {
        field: [insigniaOfTheCorhazi],
        hand: Array.from({ length: 6 }, () => woodlandSquirrels),
        "main-deck": deck,
      },
    };
    const foe = { champion, zones: { "main-deck": deck } };
    let game = GrandArchiveTestEngine.startFixture({
      firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
      playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
      playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
    });
    let p = game.player(actor),
      q = game.player(actor === "p1" ? "p2" : "p1");
    const source = p.card(insigniaOfTheCorhazi),
      hero = p.card(champion),
      enemy = q.card(champion);
    const pay = (n: number) =>
      game
        .player(actor)
        .cards(woodlandSquirrels, { zone: "hand" })
        .slice(0, n)
        .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
    const before = structuredClone(game.state);
    expect(() => p.activateAbility(source, "52u81v4c0z-a1", { reservePayment: pay(2) })).toThrow();
    expect(game.state).toEqual(before);
    p.activateAbility(source, "52u81v4c0z-a1", { reservePayment: pay(3) });
    expect(game.state.objects[source.objectId]!.states.has("rested")).toBe(true);
    expect(game.state.objects[hero.objectId]!.counters.preparation ?? 0).toBe(0);
    game = restoreImbuedEntry(game);
    p = game.player(actor);
    q = game.player(q.id);
    passEffectsStack(game);
    expect(game.state.objects[hero.objectId]!.counters.preparation).toBe(1);
    expect(game.state.objects[enemy.objectId]!.counters.preparation ?? 0).toBe(0);
    const rested = structuredClone(game.state);
    expect(() => p.activateAbility(source, "52u81v4c0z-a1", { reservePayment: pay(3) })).toThrow();
    expect(game.state).toEqual(rested);
    advanceToMain(game, actor, game.state.turn.number);
    p.activateAbility(source, "52u81v4c0z-a1", { reservePayment: pay(3) });
    passEffectsStack(game);
    expect(game.state.objects[hero.objectId]!.counters.preparation).toBe(2);
  });

/** @covers 52u81v4c0z-a2 */
for (const actor of ["p1", "p2"])
  for (const bonus of [false, true])
    for (const prepared of [false, true])
      for (const influence of [5, 6, 7])
        it(`${actor}: Class Bonus=${bonus}, prepared=${prepared}, influence=${influence}`, () => {
          const champion = enableAllTestElements(
            createClassBonusTestChampion(insigniaOfTheCorhazi, bonus, "activation-discount"),
          );
          const owner = {
            champion,
            zones: {
              field: [insigniaOfTheCorhazi],
              hand: [
                elucidatePlans,
                fishingAccident,
                ...Array.from({ length: influence }, () => woodlandSquirrels),
              ],
              "main-deck": [giantTortoise, giantTortoise],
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
            q = game.player(actor === "p1" ? "p2" : "p1");
          const pay = (n: number) =>
            game
              .player(actor)
              .cards(woodlandSquirrels, { zone: "hand" })
              .slice(0, n)
              .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
          p.activate(elucidatePlans, { reservePayment: pay(2) });
          passEffectsStack(game);
          const top = p.zone("main-deck")[0]!,
            memoryBefore = p.zone("memory").length;
          p.activate(fishingAccident, {
            reservePayment: pay(1),
            targets: { "target-1": [q.card(giantTortoise).objectId] },
            ...(prepared ? { prepareAbilityIndexes: [0] } : {}),
          });
          const triggered = bonus && prepared && influence <= 6;
          expect(
            game.state.stack.some(
              (item) => item.kind === "triggered-ability" && item.ability.id === "52u81v4c0z-a2",
            ),
          ).toBe(triggered);
          game = restoreImbuedEntry(game);
          p = game.player(actor);
          q = game.player(q.id);
          passEffectsStack(game);
          expect(p.zone("memory")).toHaveLength(memoryBefore + 1 + Number(triggered));
          expect(game.state.objects[top.objectId]!.zone).toBe(triggered ? "memory" : "main-deck");
        });
