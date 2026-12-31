import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { deriveGrandArchiveNumericProperty } from "@tcg/grand-archive-engine/runtime";
import { bannerSlime } from "./banner-slime.ts";
import { babySlime } from "../tokens/baby-slime.ts";
import { blueSlime } from "../../DOA/allies/blue-slime.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { reclaim } from "../../DOA/actions/reclaim.ts";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
  grantTestChampionLevel,
} from "../../../testing/class-bonus-test-champion.ts";
import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";

/** @covers gz92tQGwCZ-a1 */
for (const actor of ["p1", "p2"])
  for (const bonus of [false, true])
    for (const rested of [false, true])
      for (const timing of ["before", "response", "after"] as const)
        it(`${actor}: class=${bonus}, rested=${rested}, new Slime=${timing}`, () => {
          const champion = enableAllTestElements(
            grantTestChampionLevel(
              createClassBonusTestChampion(bannerSlime, bonus, "activation-discount"),
              4,
            ),
          );
          const summon = entryConditionResponse("banner-summon", {
            kind: "summon",
            object: "Baby Slime",
            controller: "controller",
          });
          const rest = entryConditionResponse("banner-rest", {
            kind: "rest",
            subject: {
              kind: "each",
              collection: {
                zones: ["field"],
                player: "controller",
                filter: { kind: "name", value: "Banner Slime" },
              },
            },
          });
          const owner = {
            champion,
            zones: {
              field: [bannerSlime, bannerSlime, blueSlime, woodlandSquirrels],
              hand: [summon, rest, reclaim, ...Array.from({ length: 5 }, () => woodlandSquirrels)],
              "main-deck": Array.from({ length: 6 }, () => woodlandSquirrels),
            },
          };
          const foe = {
            champion,
            zones: {
              field: [bannerSlime, blueSlime],
              "main-deck": Array.from({ length: 6 }, () => woodlandSquirrels),
            },
          };
          let game = GrandArchiveTestEngine.startFixture({
            definitions: [babySlime],
            firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
            playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
            playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
          });
          const p = game.player(actor),
            q = game.player(actor === "p1" ? "p2" : "p1");
          const [source, other] = p.cards(bannerSlime);
          if (!source || !other) throw Error("Missing Slime fixtures");
          const blue = p.card(blueSlime),
            squirrel = p.card(woodlandSquirrels, { zone: "field" });
          const power = (id: typeof source.objectId) =>
            deriveGrandArchiveNumericProperty(game.state.objects[id]!, "power", {
              program: game.program,
              state: game.state,
              controllerId: p.id,
              bindings: {},
            });
          if (rested) {
            p.activate(rest);
            passEffectsStack(game);
          }
          const before = structuredClone(game.state);
          if (!bonus || rested) {
            expect(() => p.activateAbility(source, "gz92tQGwCZ-a1")).toThrow();
            expect(game.state).toEqual(before);
            return;
          }
          if (timing === "before") {
            p.activate(summon);
            passEffectsStack(game);
          }
          p.activateAbility(source, "gz92tQGwCZ-a1");
          expect(game.state.objects[source.objectId]?.states.has("rested")).toBe(true);
          expect(power(other.objectId)).toBe(1);
          const paid = structuredClone(game.state);
          expect(() => p.activateAbility(source, "gz92tQGwCZ-a1")).toThrow();
          expect(game.state).toEqual(paid);
          if (timing === "response") p.activate(summon);
          game = restoreImbuedEntry(game);
          passEffectsStack(game);
          if (timing === "after") {
            game.player(actor).activate(summon);
            passEffectsStack(game);
          }
          const token = game.player(actor).card(babySlime);
          const check = () => {
            expect(power(source.objectId)).toBe(1);
            expect(power(other.objectId)).toBe(2);
            expect(power(blue.objectId)).toBe(2);
            expect(power(squirrel.objectId)).toBe(1);
            expect(power(token.objectId)).toBe(timing === "after" ? 1 : 2);
            expect(power(q.card(bannerSlime).objectId)).toBe(1);
            expect(power(q.card(blueSlime).objectId)).toBe(1);
          };
          check();
          game = restoreImbuedEntry(game);
          check();
          const pay = () =>
            game
              .player(actor)
              .cards(woodlandSquirrels, { zone: "hand" })
              .slice(0, 2)
              .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
          game.player(actor).activate(reclaim, {
            reservePayment: pay(),
            targets: { "target-1": [source.objectId] },
          });
          passEffectsStack(game);
          expect(power(other.objectId)).toBe(2);
          game.player(actor).activate(game.player(actor).card(bannerSlime, { zone: "hand" }), {
            reservePayment: pay(),
          });
          passEffectsStack(game);
          check();
          advanceToMain(game, p.id, game.state.turn.number);
          game = restoreImbuedEntry(game);
          for (const unit of [source, other, blue, token]) expect(power(unit.objectId)).toBe(1);
          game.player(actor).declareAttack(blue, q.card(champion));
          game.resolveCombatWithoutRetaliation();
          expect(game.markedDamage(q.card(champion).objectId)).toBe(1);
        });
