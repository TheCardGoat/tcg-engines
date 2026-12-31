import { describe, expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
} from "../../../testing/class-bonus-test-champion.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { sparkAlight } from "../../DOA/actions/spark-alight.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";

import { proveImbueKeyword } from "../../../testing/imbue-keyword.ts";
import { surgingBolt } from "./surging-bolt.ts";

/** @covers 08kkz07nau-a1 */
describe("Surging Bolt — Imbue keyword", () => {
  proveImbueKeyword({
    card: surgingBolt,
    cost: { kind: "reserve", amount: 3 },
    threshold: 3,
    requirement: "source-elements",
  });
});

/** @covers 08kkz07nau-a2 */
for (const actor of ["p1", "p2"])
  for (const own of [false, true])
    for (const [matching, reveal] of [
      [3, true],
      [2, true],
      [3, false],
    ] as const)
      it(`${actor} deals ${matching === 3 && reveal ? 4 : 3} to ${own ? "own" : "opposing"} champion with ${matching} fire and reveal=${reveal}`, () => {
        const champion = enableAllTestElements(
          createClassBonusTestChampion(surgingBolt, false, "activation-discount"),
        );
        const owner = {
          champion,
          zones: {
            hand: [
              surgingBolt,
              ...Array.from({ length: matching }, () => sparkAlight),
              ...Array.from({ length: 3 - matching }, () => woodlandSquirrels),
            ],
            field: [woodlandSquirrels],
          },
        };
        const foe = { champion, zones: { field: [woodlandSquirrels] } };
        let game = GrandArchiveTestEngine.startFixture({
          firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
          playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
          playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
        });
        let p = game.player(actor),
          q = game.player(actor === "p1" ? "p2" : "p1");
        const source = p.card(surgingBolt),
          target = (own ? p : q).card(champion),
          other = (own ? q : p).card(champion);
        const reservePayment = [
          ...p.cards(sparkAlight, { zone: "hand" }),
          ...p.cards(woodlandSquirrels, { zone: "hand" }),
        ].map((c) => ({ kind: "card" as const, cardId: c.objectId }));
        const before = game.state;
        expect(() =>
          p.activate(source, {
            reservePayment,
            revealForImbue: reveal,
            targets: { "target-1": [q.card(woodlandSquirrels, { zone: "field" }).objectId] },
          }),
        ).toThrow();
        expect(game.state).toEqual(before);
        p.activate(source, {
          reservePayment,
          revealForImbue: reveal,
          targets: { "target-1": [target.objectId] },
        });
        expect(game.state.stack.at(-1)?.activationStates.includes("imbued") ?? false).toBe(
          matching === 3 && reveal,
        );
        game = restoreImbuedEntry(game);
        p = game.player(actor);
        q = game.player(q.id);
        passEffectsStack(game);
        expect(game.markedDamage(target.objectId)).toBe(matching === 3 && reveal ? 4 : 3);
        expect(game.markedDamage(other.objectId)).toBe(0);
        expect(game.state.objects[source.objectId]!.zone).toBe("graveyard");
      });
