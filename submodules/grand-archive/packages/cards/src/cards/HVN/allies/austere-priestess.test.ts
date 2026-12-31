import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "@tcg/grand-archive-engine/simulator";
import { austerePriestess } from "./austere-priestess.ts";
import {
  spiritOfWater,
  arisannaHerbalistProdigy,
  silvieWildsWhisperer,
  idleThoughts,
  woodlandSquirrels,
} from "../../../index.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
const drawResponse = entryConditionResponse("draw-opponent", {
  kind: "draw",
  player: "opponent",
  amount: 1,
});
const emptyResponse = entryConditionResponse("empty-hand", {
  kind: "draw",
  player: "controller",
  amount: 0,
});
/** @covers dwirzelaqo-a1 */
for (const actor of ["p1", "p2"])
  for (const matching of [false, true])
    for (const scenario of ["empty", "nonempty", "fill", "empty-response"] as const)
      it(`${actor}: class=${matching}, hand=${scenario} at trigger resolution`, () => {
        const other = actor === "p1" ? "p2" : "p1";
        let game = GrandArchiveTestEngine.startFixture({
          playerOne: {
            id: actor,
            champion: spiritOfWater,
            lineage: matching ? [arisannaHerbalistProdigy] : [silvieWildsWhisperer],
            preserveMainDeckOrder: true,
            zones: {
              hand: [
                austerePriestess,
                idleThoughts,
                idleThoughts,
                idleThoughts,
                ...(scenario === "nonempty"
                  ? [woodlandSquirrels]
                  : scenario === "empty-response"
                    ? [emptyResponse]
                    : []),
              ],
              "main-deck": [idleThoughts, woodlandSquirrels, woodlandSquirrels],
            },
          },
          playerTwo: {
            id: other,
            champion: spiritOfWater,
            lineage: [arisannaHerbalistProdigy],
            zones: { hand: [drawResponse], "main-deck": [woodlandSquirrels] },
          },
        });
        const p = game.player(actor),
          q = game.player(other);
        p.activate(austerePriestess, {
          reservePayment: p
            .cards(idleThoughts, { zone: "hand" })
            .map((c) => ({ kind: "card", cardId: c.objectId })),
        });
        p.pass();
        q.pass();
        expect(p.cards(austerePriestess, { zone: "field" })).toHaveLength(1);
        expect(
          game.state.stack.filter(
            (item) => item.kind === "triggered-ability" && item.ability.id === "dwirzelaqo-a1",
          ),
        ).toHaveLength(matching ? 1 : 0);
        const before = p.zone("hand").length;
        expect(before).toBe(scenario === "nonempty" || scenario === "empty-response" ? 1 : 0);
        if (scenario === "fill") {
          p.pass();
          q.activate(drawResponse);
          q.pass();
          p.pass();
        } else if (scenario === "empty-response") {
          p.activate(emptyResponse);
          p.pass();
          q.pass();
        }
        const countAtResolution = game.player(actor).zone("hand").length;
        const deckBefore = game.player(actor).zone("main-deck");
        game = GrandArchiveTestEngine.fromState(
          game.program,
          restoreGrandArchiveMatchSnapshot(
            game.program,
            JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state))),
          ),
        );
        passEffectsStack(game);
        const draws = matching && countAtResolution === 0 ? 1 : 0;
        expect(game.player(actor).zone("hand")).toHaveLength(countAtResolution + draws);
        expect(game.player(actor).zone("main-deck")).toEqual(deckBefore.slice(draws));
        expect(game.player(other).zone("main-deck")).toHaveLength(1);
      });
