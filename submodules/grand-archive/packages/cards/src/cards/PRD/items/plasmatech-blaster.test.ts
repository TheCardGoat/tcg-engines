import { describe } from "vitest";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { potionOfHealing } from "../../ALC/items/potion-of-healing.ts";

import { proveIntrinsicLink } from "../../../testing/intrinsic-link.ts";
import { plasmatechBlaster } from "./plasmatech-blaster.ts";

/** @covers PAymR7JsNp-a1 */
describe("PlasmaTech Blaster — Link", () => {
  proveIntrinsicLink({
    card: plasmatechBlaster,
    host: woodlandSquirrels,
    invalidHost: potionOfHealing,
  });
});

import { expect, it } from "vitest";
import {
  GrandArchiveTestEngine,
  grandArchiveObjectActiveKeywords,
} from "@tcg/grand-archive-engine/testing";
import { createClassBonusTestChampion } from "../../../testing/class-bonus-test-champion.ts";
import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { misteyeArcher } from "../../HVN/allies/misteye-archer.ts";

/** @covers PAymR7JsNp-a2 @covers PAymR7JsNp-a3 */
for (const actor of ["p1", "p2"])
  for (const ranger of [false, true])
    for (const opposing of [false, true])
      it(`${actor}: Ranger=${ranger}, opposing host=${opposing}`, () => {
        const champion = createClassBonusTestChampion(
            plasmatechBlaster,
            false,
            "activation-discount",
          ),
          hostCard = ranger ? misteyeArcher : woodlandSquirrels;
        const remove = entryConditionResponse("remove-blaster", {
          kind: "destroy",
          subject: {
            kind: "each",
            collection: {
              zones: ["field"],
              player: "controller",
              filter: { kind: "name", value: "PlasmaTech Blaster" },
            },
          },
        });
        const owner = {
          champion,
          zones: {
            field: opposing ? [] : [hostCard],
            hand: [
              plasmatechBlaster,
              remove,
              ...Array.from({ length: 7 }, () => woodlandSquirrels),
            ],
            "main-deck": Array.from({ length: 6 }, () => woodlandSquirrels),
          },
        };
        const foe = {
          champion,
          zones: {
            field: opposing ? [hostCard] : [],
            "main-deck": Array.from({ length: 6 }, () => woodlandSquirrels),
          },
        };
        const game = GrandArchiveTestEngine.startFixture({
          firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
          playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
          playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
        });
        const p = game.player(actor),
          q = game.player(actor === "p1" ? "p2" : "p1"),
          host = (opposing ? q : p).card(hostCard, { zone: "field" });
        const pay = (n: number) =>
          p
            .cards(woodlandSquirrels, { zone: "hand" })
            .slice(0, n)
            .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
        p.activate(plasmatechBlaster, {
          reservePayment: pay(2),
          targets: { "intrinsic-link-target": [host.objectId] },
        });
        passEffectsStack(game);
        const source = p.card(plasmatechBlaster),
          keywords = () =>
            grandArchiveObjectActiveKeywords(
              game.program,
              game.state,
              game.state.objects[host.objectId]!,
            );
        expect(keywords().some((k) => k.name === "ranged" && k.value === 2)).toBe(true);
        expect(keywords().some((k) => k.name === "true-sight")).toBe(true);
        const before = structuredClone(game.state);
        for (const n of [2, 4]) {
          expect(() =>
            p.activateAbility(source, "PAymR7JsNp-a3", { reservePayment: pay(n) }),
          ).toThrow();
          expect(game.state).toEqual(before);
        }
        p.activateAbility(source, "PAymR7JsNp-a3", { reservePayment: pay(3) });
        expect(game.state.objects[source.objectId]!.states.has("rested")).toBe(true);
        passEffectsStack(game);
        expect(game.state.objects[host.objectId]!.states.has("distant")).toBe(ranger);
        advanceToMain(game, actor, game.state.turn.number);
        expect(game.state.objects[host.objectId]!.states.has("distant")).toBe(false);
        p.activate(remove);
        passEffectsStack(game);
        expect(game.state.objects[source.objectId]!.zone).toBe("graveyard");
        expect(keywords().some((k) => k.name === "true-sight")).toBe(false);
        expect(keywords().some((k) => k.name === "ranged" && k.value === 2)).toBe(false);
      });
