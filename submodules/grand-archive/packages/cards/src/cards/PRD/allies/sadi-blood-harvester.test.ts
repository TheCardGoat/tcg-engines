import { expectAgilityThree } from "../../../testing/entry-agility.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { createClassBonusTestChampion } from "../../../testing/class-bonus-test-champion.ts";
import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { sadiBloodHarvester } from "./sadi-blood-harvester.ts";

/** @covers ugly4wiffe-a1 */
for (const actor of ["p1", "p2"])
  for (const borrowed of [false, true])
    for (const removed of [false, true])
      it(`${actor}: borrowed=${borrowed}, removed before resolution=${removed}`, () => {
        const champion = createClassBonusTestChampion(
          sadiBloodHarvester,
          false,
          "activation-discount",
        );
        const sadiIn = (player: "controller" | "opponent") => ({
          kind: "each" as const,
          collection: {
            zones: ["field" as const],
            player,
            filter: { kind: "name" as const, value: "Sadi, Blood Harvester" },
          },
        });
        const borrow = entryConditionResponse("borrow-sadi", {
          kind: "change-control",
          subject: sadiIn("opponent"),
          controller: "controller",
        });
        const remove = entryConditionResponse("remove-sadi", {
          kind: "move",
          subject: sadiIn("controller"),
          from: "field",
          destination: { zone: "banishment" },
        });
        const owner = {
          champion,
          zones: {
            field: borrowed ? [] : [sadiBloodHarvester],
            hand: [borrow, remove, woodlandSquirrels, woodlandSquirrels, woodlandSquirrels],
          },
        };
        const foe = { champion, zones: { field: borrowed ? [sadiBloodHarvester] : [] } };
        const game = GrandArchiveTestEngine.startFixture({
          firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
          playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
          playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
        });
        const p = game.player(actor),
          q = game.player(actor === "p1" ? "p2" : "p1"),
          sadi = (borrowed ? q : p).card(sadiBloodHarvester),
          hero = p.card(champion);
        const pay = (n: number) =>
          p
            .cards(woodlandSquirrels, { zone: "hand" })
            .slice(0, n)
            .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
        if (borrowed) {
          p.activate(borrow);
          passEffectsStack(game);
          expect(game.state.objects[sadi.objectId]!.controllerId).toBe(p.id);
        }
        const wait = game.waitState();
        if (wait.kind !== "opportunity") throw new Error(`Unexpected ${wait.kind}`);
        if (wait.playerId !== actor) game.player(wait.playerId).pass();
        const before = structuredClone(game.state);
        for (const n of [1, 3]) {
          expect(() =>
            p.execute({
              move: "activate-ability",
              sourceId: sadi.objectId,
              abilityId: "ugly4wiffe-a1",
              reservePayment: pay(n),
            }),
          ).toThrow();
          expect(game.state).toEqual(before);
        }
        p.execute({
          move: "activate-ability",
          sourceId: sadi.objectId,
          abilityId: "ugly4wiffe-a1",
          reservePayment: pay(2),
        });
        if (removed) {
          const w = game.waitState();
          if (w.kind !== "opportunity") throw new Error(`Unexpected ${w.kind}`);
          if (w.playerId !== actor) game.player(w.playerId).pass();
          p.activate(remove);
        }
        passEffectsStack(game);
        expect(game.state.objects[sadi.objectId]!.zone).toBe(removed ? "banishment" : "hand");
        expect(
          (borrowed ? q : p).zone(removed ? "banishment" : "hand").map((c) => c.objectId),
        ).toContain(sadi.objectId);
        expect(game.state.objects[hero.objectId]!.counters.preparation ?? 0).toBe(removed ? 0 : 1);
        expect(game.state.objects[q.card(champion).objectId]!.counters.preparation ?? 0).toBe(0);
      });

/** @covers ugly4wiffe-a2 */
for (const matching of [true, false])
  for (const kill of [true, false])
    it(`gains Agility 3 for a kill only with the class bonus, class=${matching}, kill=${kill}`, () => {
      const { game, p, q, object } = cardScenario(sadiBloodHarvester, {
        matching,
        zones: { field: [sadiBloodHarvester], memory: copies(5) },
        opponent: { field: [woodlandSquirrels] },
      });
      const ally = q.card(woodlandSquirrels);
      p.declareAttack(p.card(sadiBloodHarvester), kill ? ally : q.zone("field")[0]!);
      game.resolveCombatWithoutRetaliation();
      passEffectsStack(game);
      expect(object(ally).zone).toBe(kill ? "graveyard" : "field");
      expectAgilityThree(game, matching && kill);
    });
