import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
  requireSingleFace,
} from "../../../testing/class-bonus-test-champion.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { simpleSlime } from "../../RDO/allies/simple-slime.ts";
import { slimeNexus } from "./slime-nexus.ts";

/** @covers emoydelro8-a1 */
for (const actor of ["p1", "p2"])
  for (const cost of [2, 5])
    it(`${actor}: the next Slime costs three less, clamped at zero, only once (cost ${cost})`, () => {
      const champion = enableAllTestElements(
        createClassBonusTestChampion(slimeNexus, false, "activation-discount"),
      );
      const id = `nexus-test-slime-${cost}`;
      const slime = {
        ...simpleSlime,
        canonicalId: id,
        slug: id,
        layout: {
          kind: "single-faced" as const,
          face: {
            ...requireSingleFace(simpleSlime),
            id: `${id}:face:default` as const,
            catalogId: id,
            cost: { kind: "reserve" as const, amount: cost },
          },
        },
      };
      const owner = {
        champion,
        zones: {
          field: [slimeNexus],
          hand: [slime, slime, ...Array.from({ length: 10 }, () => woodlandSquirrels)],
          "main-deck": Array.from({ length: 8 }, () => woodlandSquirrels),
        },
      };
      const foe = {
        champion,
        zones: { "main-deck": Array.from({ length: 8 }, () => woodlandSquirrels) },
      };
      const game = GrandArchiveTestEngine.startFixture({
        firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
        playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
        playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
      });
      const p = game.player(actor),
        source = p.card(slimeNexus);
      const pay = (n: number) =>
        p
          .cards(woodlandSquirrels, { zone: "hand" })
          .slice(0, n)
          .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
      p.activateAbility(source, "emoydelro8-a1");
      expect(game.state.objects[source.objectId]!.zone).toBe("banishment");
      passEffectsStack(game);
      p.activate(p.cards(woodlandSquirrels, { zone: "hand" })[0]!);
      passEffectsStack(game);
      const first = p.cards(slime, { zone: "hand" })[0]!,
        discounted = Math.max(0, cost - 3),
        before = structuredClone(game.state);
      expect(() => p.activate(first, { reservePayment: pay(discounted + 1) })).toThrow();
      expect(game.state).toEqual(before);
      p.activate(first, { reservePayment: pay(discounted) });
      expect(p.zone("memory")).toHaveLength(discounted);
      passEffectsStack(game);
      const second = p.card(slime, { zone: "hand" }),
        after = structuredClone(game.state);
      expect(() => p.activate(second, { reservePayment: pay(discounted) })).toThrow();
      expect(game.state).toEqual(after);
      p.activate(second, { reservePayment: pay(cost) });
      passEffectsStack(game);
      expect(p.zone("memory")).toHaveLength(discounted + cost);
    });

for (const actor of ["p1", "p2"])
  it(`${actor}: unused discount expires at the end of the turn`, () => {
    const champion = enableAllTestElements(
      createClassBonusTestChampion(slimeNexus, false, "activation-discount"),
    );
    const deck = Array.from({ length: 8 }, () => woodlandSquirrels);
    const owner = {
      champion,
      zones: {
        field: [slimeNexus],
        hand: [simpleSlime, woodlandSquirrels, woodlandSquirrels],
        "main-deck": deck,
      },
    };
    const foe = { champion, zones: { "main-deck": deck } };
    const game = GrandArchiveTestEngine.startFixture({
      firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
      playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
      playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
    });
    const p = game.player(actor);
    p.activateAbility(p.card(slimeNexus), "emoydelro8-a1");
    passEffectsStack(game);
    advanceToMain(game, actor, game.state.turn.number);
    const before = structuredClone(game.state);
    expect(() => p.activate(simpleSlime, { reservePayment: [] })).toThrow();
    expect(game.state).toEqual(before);
    p.activate(simpleSlime, {
      reservePayment: p
        .cards(woodlandSquirrels, { zone: "hand" })
        .slice(0, 2)
        .map((c) => ({ kind: "card" as const, cardId: c.objectId })),
    });
    passEffectsStack(game);
    expect(p.card(simpleSlime, { zone: "field" })).toBeDefined();
  });
