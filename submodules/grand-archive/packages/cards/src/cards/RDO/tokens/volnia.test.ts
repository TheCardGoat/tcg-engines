import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
} from "../../../testing/class-bonus-test-champion.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { aethercloakSentinel } from "../../DTR/allies/aethercloak-sentinel.ts";
import { powercell } from "../../MRC/tokens/powercell.ts";
import { volnia } from "./volnia.ts";

/** @covers CjWMdce0Ke-a1 @covers CjWMdce0Ke-a2 */
for (const actor of ["p1", "p2"])
  for (const amount of [1, 4])
    for (const own of [false, true])
      it(`${actor}: sacrifice for ${amount} Spell damage to ${own ? "own ally" : "opposing champion"}`, () => {
        const champion = enableAllTestElements(
          createClassBonusTestChampion(volnia, false, "activation-discount"),
        );
        const owner = {
          champion,
          zones: {
            field: [volnia, giantTortoise],
            hand: Array.from({ length: 5 }, () => woodlandSquirrels),
          },
        };
        const foe = { champion, zones: { field: [aethercloakSentinel, powercell, volnia] } };
        let game = GrandArchiveTestEngine.startFixture({
          firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
          playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
          playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
        });
        let p = game.player(actor),
          q = game.player(actor === "p1" ? "p2" : "p1");
        const source = p.card(volnia),
          target = own ? p.card(giantTortoise) : q.card(champion),
          untouched = own ? q.card(champion) : p.card(giantTortoise),
          id = amount === 1 ? "CjWMdce0Ke-a1" : "CjWMdce0Ke-a2";
        const pay = (n: number) =>
          game
            .player(actor)
            .cards(woodlandSquirrels, { zone: "hand" })
            .slice(0, n)
            .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
        const activate = (idTarget: typeof target.objectId, n: number) =>
          p.activateAbility(source, id, {
            targets: { "target-1": [idTarget] },
            reservePayment: pay(n),
          });
        const before = structuredClone(game.state),
          cost = amount === 1 ? 0 : 4;
        for (const invalid of [q.card(aethercloakSentinel).objectId, q.card(powercell).objectId]) {
          expect(() => activate(invalid, cost)).toThrow();
          expect(game.state).toEqual(before);
        }
        if (cost) {
          expect(() => activate(target.objectId, cost - 1)).toThrow();
          expect(game.state).toEqual(before);
        }
        activate(target.objectId, cost);
        expect(game.state.objects[source.objectId]?.zone).not.toBe("field");
        expect(game.markedDamage(target.objectId)).toBe(0);
        expect(p.zone("memory")).toHaveLength(cost);
        game = restoreImbuedEntry(game);
        p = game.player(actor);
        q = game.player(q.id);
        passEffectsStack(game);
        expect(game.markedDamage(target.objectId)).toBe(amount);
        expect(game.markedDamage(untouched.objectId)).toBe(0);
        expect(q.cards(volnia, { zone: "field" })).toHaveLength(1);
      });
