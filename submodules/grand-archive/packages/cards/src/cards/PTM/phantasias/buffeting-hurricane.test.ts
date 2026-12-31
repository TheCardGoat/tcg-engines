import { describe } from "vitest";
import { buffetingHurricane } from "./buffeting-hurricane.ts";
import { proveOnEnterDraw } from "../../../testing/on-enter-draw.ts";
/** @covers CjL1WPvWHw-a2 */
describe("buffetingHurricane — Class Bonus entry draw", () => {
  proveOnEnterDraw({
    card: buffetingHurricane,
    abilityId: "CjL1WPvWHw-a2",
    cost: { kind: "reserve", amount: 3 },
    destination: "memory",
    classBonus: true,
  });
});

import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "@tcg/grand-archive-engine/simulator";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
} from "../../../testing/class-bonus-test-champion.ts";
import { advanceToMain, answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { scatteringGusts, woodlandSquirrels, idleThoughts } from "../../../index.ts";
/** @covers CjL1WPvWHw-a3 */
for (const actor of ["p1", "p2"])
  for (const matching of [false, true])
    for (const onField of [false, true])
      for (const count of [0, 1, 2])
        for (const own of [false, true])
          it(`${actor}: suppress ${count}, class=${matching}, field=${onField}, damage own=${own}`, () => {
            const other = actor === "p1" ? "p2" : "p1";
            const champion = enableAllTestElements(
              createClassBonusTestChampion(buffetingHurricane, matching, "activation-discount"),
            );
            let game = GrandArchiveTestEngine.startFixture({
              playerOne: {
                id: actor,
                champion,
                zones: {
                  field: onField ? [buffetingHurricane] : [],
                  graveyard: onField ? [] : [buffetingHurricane],
                  hand: [scatteringGusts, idleThoughts, idleThoughts, idleThoughts, idleThoughts],
                  "main-deck": Array.from({ length: 8 }, () => woodlandSquirrels),
                },
              },
              playerTwo: {
                id: other,
                champion,
                zones: {
                  field: [buffetingHurricane, woodlandSquirrels, woodlandSquirrels],
                  "main-deck": Array.from({ length: 8 }, () => woodlandSquirrels),
                },
              },
            });
            const p = game.player(actor),
              q = game.player(other);
            const hero = p.card(champion).objectId,
              foe = q.card(champion).objectId;
            const targets = q
              .cards(woodlandSquirrels, { zone: "field" })
              .slice(0, count)
              .map((c) => c.objectId);
            p.activate(scatteringGusts, {
              targets: { "target-allies": targets },
              reservePayment: p
                .cards(idleThoughts, { zone: "hand" })
                .map((c) => ({ kind: "card", cardId: c.objectId })),
            });
            let announcements = 0;
            for (let step = 0; step < 20; step++) {
              passEffectsStack(game);
              if (!game.state.decision && !game.state.stack.length) break;
              if (game.state.decision?.kind === "order-triggered-abilities")
                answerDecision(
                  game,
                  "order-triggered-abilities",
                  game.state.decision.pendingTriggerIds,
                );
              else if (game.state.decision?.kind === "announce-triggered-ability") {
                const before = game.state;
                expect(() =>
                  answerDecision(game, "announce-triggered-ability", {
                    targets: { "target-1": [q.card(buffetingHurricane).objectId] },
                  }),
                ).toThrow();
                expect(game.state).toEqual(before);
                game = GrandArchiveTestEngine.fromState(
                  game.program,
                  restoreGrandArchiveMatchSnapshot(
                    game.program,
                    JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state))),
                  ),
                );
                answerDecision(game, "announce-triggered-ability", {
                  targets: { "target-1": [own ? hero : foe] },
                });
                announcements++;
              } else throw new Error(`Unexpected decision ${game.state.decision?.kind}`);
            }
            const hits = matching && onField ? count : 0;
            expect(announcements).toBe(hits);
            expect(game.state.decision).toBeNull();
            expect(game.state.stack).toHaveLength(0);
            expect(game.state.objects[hero]!.damage).toBe(own ? hits * 2 : 0);
            expect(game.state.objects[foe]!.damage).toBe(own ? 0 : hits * 2);
            advanceToMain(game, other, -1, true);
            for (const id of targets) expect(game.state.objects[id]!.zone).toBe("field");
            expect(game.state.objects[hero]!.damage).toBe(own ? hits * 2 : 0);
            expect(game.state.objects[foe]!.damage).toBe(own ? 0 : hits * 2);
          });
