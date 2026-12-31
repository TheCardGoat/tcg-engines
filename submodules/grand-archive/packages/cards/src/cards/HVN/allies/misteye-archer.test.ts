import { describe } from "vitest";
import { misteyeArcher } from "./misteye-archer.ts";
import { proveRangedAlly } from "../../../testing/ranged-ally.ts";

/** @covers m6c8xy4cje-a1 */
describe("Misteye Archer Ranged", () => {
  proveRangedAlly({ card: misteyeArcher, power: 1, ranged: 2, classBonus: true });
});

import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { createClassBonusTestChampion } from "../../../testing/class-bonus-test-champion.ts";
import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { pureCytosynth } from "../../PRD/allies/pure-cytosynth.ts";

/** @covers m6c8xy4cje-a2 */
for (const actor of ["p1", "p2"])
  for (const topKind of ["water", "other", "empty"] as const)
    for (const accept of [false, true])
      it(`${actor}: top=${topKind}, accept=${accept}`, () => {
        const champion = createClassBonusTestChampion(misteyeArcher, false, "activation-discount");
        const ping = entryConditionResponse("misteye-ping", {
          kind: "deal-damage",
          source: { kind: "source" },
          recipient: {
            kind: "each",
            collection: {
              zones: ["field"],
              player: "opponent",
              filter: { kind: "name", value: "Misteye Archer" },
            },
          },
          amount: 1,
        });
        const owner = {
          champion,
          zones: {
            field: [misteyeArcher],
            hand: [woodlandSquirrels, woodlandSquirrels, woodlandSquirrels, woodlandSquirrels],
            "main-deck":
              topKind === "empty" ? [] : [topKind === "water" ? pureCytosynth : woodlandSquirrels],
          },
        };
        const foe = { champion, zones: { hand: [ping, ping], "main-deck": [woodlandSquirrels] } };
        const game = GrandArchiveTestEngine.startFixture({
          firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
          playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
          playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
        });
        const p = game.player(actor),
          q = game.player(actor === "p1" ? "p2" : "p1"),
          source = p.card(misteyeArcher);
        const pay = (n: number) =>
          p
            .cards(woodlandSquirrels, { zone: "hand" })
            .slice(0, n)
            .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
        const before = structuredClone(game.state);
        for (const n of [2, 4]) {
          expect(() =>
            p.activateAbility(source, "m6c8xy4cje-a2", { reservePayment: pay(n) }),
          ).toThrow();
          expect(game.state).toEqual(before);
        }
        const top = p.zone("main-deck")[0];
        p.activateAbility(source, "m6c8xy4cje-a2", { reservePayment: pay(3) });
        expect(game.state.objects[source.objectId]!.states.has("rested")).toBe(true);
        passEffectsStack(game);
        if (topKind === "water") {
          expect(game.state.decision?.kind).toBe("resolve-optional-effect");
          answerDecision(game, "resolve-optional-effect", accept);
          passEffectsStack(game);
        } else expect(game.state.decision).toBeNull();
        const successful = topKind === "water" && accept;
        if (top)
          expect(game.state.objects[top.objectId]!.zone).toBe(
            successful ? "graveyard" : "main-deck",
          );
        expect(game.state.objects[source.objectId]!.states.has("distant")).toBe(successful);
        for (let i = 0; i < 2; i++) {
          const w = game.waitState();
          if (w.kind !== "opportunity") throw new Error(`Unexpected ${w.kind}`);
          if (w.playerId !== q.id) game.player(w.playerId).pass();
          q.activate(q.cards(ping, { zone: "hand" })[0]!);
          passEffectsStack(game);
          expect(game.markedDamage(source.objectId)).toBe(successful ? 0 : i + 1);
        }
      });
