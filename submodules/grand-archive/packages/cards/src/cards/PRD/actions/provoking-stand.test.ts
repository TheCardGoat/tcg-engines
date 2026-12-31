import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
} from "../../../testing/class-bonus-test-champion.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { arthurYoungHeir } from "../../DOA/allies/arthur-young-heir.ts";
import { provokingStand } from "./provoking-stand.ts";

/** @covers 0ij18cl001-a1 */
for (const actor of ["p1", "p2"])
  for (const own of [false, true])
    for (const unique of [false, true])
      it(`${actor} gives ${own ? "own" : "opposing"} ${unique ? "unique" : "ordinary"} ally taunt until next turn`, () => {
        const champion = enableAllTestElements(
          createClassBonusTestChampion(provokingStand, false, "activation-discount"),
        );
        const owner = {
          champion,
          zones: {
            field: [woodlandSquirrels, arthurYoungHeir],
            hand: [provokingStand, woodlandSquirrels],
            "main-deck": Array.from({ length: 8 }, () => woodlandSquirrels),
          },
        };
        const foe = {
          champion,
          zones: {
            field: [woodlandSquirrels, arthurYoungHeir],
            "main-deck": Array.from({ length: 8 }, () => woodlandSquirrels),
          },
        };
        let game = GrandArchiveTestEngine.startFixture({
          firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
          playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
          playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
        });
        let p = game.player(actor),
          q = game.player(actor === "p1" ? "p2" : "p1"),
          targetOwner = own ? p : q;
        const target = targetOwner.card(unique ? arthurYoungHeir : woodlandSquirrels, {
            zone: "field",
          }),
          source = p.card(provokingStand),
          donor = p.card(woodlandSquirrels, { zone: "hand" }),
          deck = p.zone("main-deck").map((c) => c.objectId);
        const pay = [{ kind: "card" as const, cardId: donor.objectId }];
        const before = game.state;
        expect(() =>
          p.activate(source, {
            reservePayment: pay,
            targets: { "target-1": [q.card(champion).objectId] },
          }),
        ).toThrow();
        expect(game.state).toEqual(before);
        p.activate(source, { reservePayment: pay, targets: { "target-1": [target.objectId] } });
        game = restoreImbuedEntry(game);
        p = game.player(actor);
        q = game.player(q.id);
        targetOwner = own ? p : q;
        passEffectsStack(game);
        expect(p.zone("memory")).toHaveLength(unique ? 2 : 1);
        expect(p.zone("main-deck").map((c) => c.objectId)).toEqual(unique ? deck.slice(1) : deck);
        if (unique) expect(p.zone("memory").map((c) => c.objectId)).toContain(deck[0]);
        if (own) advanceToMain(game, q.id);
        const attacker = own ? q : p,
          victim = own ? p : q;
        const attackerUnit = attacker.card(woodlandSquirrels, { zone: "field" }),
          victimHero = victim.card(champion);
        const beforeAttack = game.state;
        expect(() => attacker.declareAttack(attackerUnit, victimHero)).toThrow();
        expect(game.state).toEqual(beforeAttack);
        advanceToMain(game, p.id, game.state.turn.number);
        if (own) advanceToMain(game, q.id, game.state.turn.number);
        attacker.declareAttack(attackerUnit, victimHero);
        expect(game.state.combat?.targetIds).toContain(victimHero.objectId);
      });
