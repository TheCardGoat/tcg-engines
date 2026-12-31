import { describe } from "vitest";
import { unitysGale } from "./unitys-gale.ts";
import { proveTargetedAllyStat } from "../../../testing/targeted-ally-stat.ts";
/** @covers uUWsgLmyTk-a1 */

describe("unitysGale — temporary ally bonus", () => {
  proveTargetedAllyStat({
    card: unitysGale,
    property: "life",
    bonus: 3,
    targets: "one",
    human: false,
    extraCost: 0,
  });
});

import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "@tcg/grand-archive-engine/simulator";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { fireball } from "../../DOA/actions/fireball.ts";
import { ordainedCharisma } from "../../RDO/actions/ordained-charisma.ts";
import { reclaim } from "../../DOA/actions/reclaim.ts";
import { lineageTestChampion } from "../../../testing/champion-lineage.ts";
import { enableAllTestElements } from "../../../testing/class-bonus-test-champion.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";

/** @covers uUWsgLmyTk-a2 */
describe("Unity's Gale — next end phase reward", () => {
  for (const actor of ["p1", "p2"])
    for (const own of [false, true])
      for (const damage of ["none", "before", "after", "bounce", "control"] as const)
        it(`${actor}: own=${own}, damage=${damage}`, () => {
          const other = actor === "p1" ? "p2" : "p1";
          // Local two-player fixture isolates the delayed condition; this is not Pantheon lobby acceptance.
          const champion = enableAllTestElements(lineageTestChampion("Other", 0));
          const zones = {
            field: [giantTortoise],
            hand: [
              unitysGale,
              fireball,
              reclaim,
              ordainedCharisma,
              ...Array.from({ length: 10 }, () => woodlandSquirrels),
            ],
            "main-deck": Array.from({ length: 10 }, () => woodlandSquirrels),
          };
          let game = GrandArchiveTestEngine.startFixture({
            firstPlayer: damage === "control" && own ? "playerTwo" : "playerOne",
            playerOne: { id: actor, champion, zones },
            playerTwo: { id: other, champion, zones },
          });
          const owner = own ? actor : other;
          const target = game.player(owner).card(giantTortoise).objectId;
          const opportunity = (id: string) => {
            const wait = game.waitState();
            if (wait.kind !== "opportunity") throw new Error(`Unexpected ${wait.kind}`);
            if (wait.playerId !== id) game.player(wait.playerId).pass();
          };
          const pay = (id: string, count: number) =>
            game
              .player(id)
              .cards(woodlandSquirrels, { zone: "hand" })
              .slice(0, count)
              .map((ref) => ({ kind: "card" as const, cardId: ref.objectId }));
          const injure = () => {
            opportunity(actor);
            game.player(actor).activate(fireball, {
              reservePayment: pay(actor, 4),
              targets: { "target-1": [target] },
            });
            passEffectsStack(game);
            expect(game.markedDamage(target)).toBe(1);
          };
          if (damage === "before" || damage === "bounce" || damage === "control") injure();
          opportunity(actor);
          game.player(actor).activate(unitysGale, {
            reservePayment: pay(actor, 2),
            targets: { "target-1": [target] },
          });
          passEffectsStack(game);
          expect(game.state.delayedTriggers).toHaveLength(1);
          if (damage === "after") injure();
          if (damage === "bounce") {
            opportunity(owner);
            game.player(owner).activate(reclaim, {
              reservePayment: pay(owner, 2),
              targets: { "target-1": [target] },
            });
            passEffectsStack(game);
            expect(game.player(owner).card(giantTortoise, { zone: "hand" }).objectId).toBe(target);
          }
          if (damage === "control") {
            const recipient = own ? other : actor;
            opportunity(recipient);
            game.player(recipient).activate(ordainedCharisma, {
              reservePayment: pay(recipient, 3),
              targets: { "target-1": [target] },
            });
            passEffectsStack(game);
            expect(game.state.objects[target]!.controllerId).toBe(recipient);
          }
          const favor = (id: string) =>
            game.state.players[game.player(id).id]!.states["crowds-favor"] ?? false;
          expect(favor(actor)).toBe(false);
          for (let step = 0; game.state.turn.phase !== "end" && step < 32; step++) {
            const wait = game.waitState();
            if (wait.kind !== "opportunity")
              throw new Error(`Unexpected end-phase wait ${wait.kind}`);
            game.player(wait.playerId).pass();
          }
          expect(game.state.turn.phase).toBe("end");
          expect(favor(actor)).toBe(false);
          expect(game.state.stack).toHaveLength(1);
          game = GrandArchiveTestEngine.fromState(
            game.program,
            restoreGrandArchiveMatchSnapshot(
              game.program,
              JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state))),
            ),
          );
          passEffectsStack(game);
          expect(favor(actor)).toBe(
            damage === "control" ? own : !own && (damage === "before" || damage === "after"),
          );
          expect(favor(other)).toBe(false);
          expect(game.state.delayedTriggers).toHaveLength(0);
        });
});
