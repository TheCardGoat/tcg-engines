import { describe, expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "@tcg/grand-archive-engine/simulator";
import type { GrandArchiveAbilityDefinition, GrandArchiveCard } from "@tcg/grand-archive-types";
import { unstableFractal } from "./unstable-fractal.ts";
import { createClassBonusTestChampion } from "../../../testing/class-bonus-test-champion.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";

type CostCase =
  | "memory-zero"
  | "memory-one"
  | "reserve-zero"
  | "reserve-five"
  | "reserve-six"
  | "no-cost";
function item(
  cost: CostCase,
  shroud: boolean,
): GrandArchiveCard<GrandArchiveAbilityDefinition, "card"> {
  const id = `fractal-item-${cost}-${shroud}`;
  const memory = cost.startsWith("memory");
  return {
    canonicalId: id,
    slug: id,
    definitionKind: "card",
    layout: {
      kind: "single-faced",
      face: {
        id: `${id}:face:default`,
        catalogId: id,
        name: `Test item ${cost}`,
        elements: ["NORM"],
        cost:
          cost === "no-cost"
            ? { kind: "none" }
            : memory
              ? { kind: "memory", amount: cost === "memory-zero" ? 0 : 1 }
              : {
                  kind: "reserve",
                  amount: cost === "reserve-zero" ? 0 : cost === "reserve-five" ? 5 : 6,
                },
        typeLine: {
          types: ["ITEM"],
          classes: ["MAGE"],
          subtypes: [],
          supertypes: memory ? ["REGALIA"] : [],
        },
        stats: {},
        rulesText: shroud ? "Spellshroud" : "",
        abilities: shroud
          ? [
              {
                id: `${id}-a1`,
                kind: "static",
                staticKind: "intrinsic",
                text: "Spellshroud",
                keyword: { name: "spellshroud" },
              },
            ]
          : [],
      },
    },
  };
}

/** @covers 2o82fwl22v-a3 */
describe("Unstable Fractal — paid sacrifice and item cost boundaries", () => {
  for (const actor of ["p1", "p2"])
    for (const matching of [false, true])
      for (const own of [false, true])
        for (const shroud of [false, true])
          for (const cost of [
            "memory-zero",
            "memory-one",
            "reserve-zero",
            "reserve-five",
            "reserve-six",
            "no-cost",
          ] as const)
            it(`${actor}: class=${matching}, own=${own}, shroud=${shroud}, ${cost}`, () => {
              const other = actor === "p1" ? "p2" : "p1";
              const targetCard = item(cost, shroud);
              const champion = createClassBonusTestChampion(
                unstableFractal,
                matching,
                "activation-discount",
              );
              let game = GrandArchiveTestEngine.startFixture({
                playerOne: {
                  id: actor,
                  champion,
                  zones: {
                    hand: [unstableFractal, ...Array.from({ length: 8 }, () => woodlandSquirrels)],
                    field: [targetCard, trainingSword],
                    "main-deck": Array.from({ length: 5 }, () => woodlandSquirrels),
                  },
                },
                playerTwo: {
                  id: other,
                  champion,
                  zones: {
                    field: [targetCard],
                    "main-deck": Array.from({ length: 5 }, () => woodlandSquirrels),
                  },
                },
              });
              const source = game.player(actor).card(unstableFractal);
              const target = game.player(own ? actor : other).card(targetCard).objectId;
              const pay = (count: number) =>
                game
                  .player(actor)
                  .cards(woodlandSquirrels, { zone: "hand" })
                  .slice(0, count)
                  .map((ref) => ({ kind: "card" as const, cardId: ref.objectId }));
              game.player(actor).activate(source, { reservePayment: pay(2) });
              passEffectsStack(game);
              expect(game.state.objects[source.objectId]!.states.has("rested")).toBe(true);
              const activate = (targets = [target], count = 3) =>
                game.player(actor).activateAbility(source, "2o82fwl22v-a3", {
                  targets: { "target-1": targets },
                  reservePayment: pay(count),
                });
              const hindered = game.state;
              expect(() => activate()).toThrow();
              expect(game.state).toEqual(hindered);
              advanceToMain(game, actor, game.state.turn.number);
              expect(game.state.objects[source.objectId]!.states.has("rested")).toBe(false);
              expect(pay(3)).toHaveLength(3);
              const before = game.state;
              const enabled =
                matching &&
                !shroud &&
                ["memory-zero", "reserve-zero", "reserve-five"].includes(cost);
              if (!enabled) {
                expect(() => activate()).toThrow();
                expect(game.state).toEqual(before);
                return;
              }
              for (const targets of [
                [],
                [target, target],
                [source.objectId],
                [game.player(actor).card(trainingSword).objectId],
                [game.player(actor).card(champion).objectId],
              ]) {
                expect(() => activate(targets)).toThrow();
                expect(game.state).toEqual(before);
              }
              expect(() => activate([target], 2)).toThrow();
              expect(game.state).toEqual(before);
              const payment = pay(3);
              activate();
              expect(game.state.objects[source.objectId]!.zone).toBe("graveyard");
              for (const selected of payment)
                expect(game.state.objects[selected.cardId]!.zone).toBe("memory");
              expect(game.state.objects[target]!.zone).toBe("field");
              game = GrandArchiveTestEngine.fromState(
                game.program,
                restoreGrandArchiveMatchSnapshot(
                  game.program,
                  JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state))),
                ),
              );
              passEffectsStack(game);
              expect(game.state.objects[target]!.zone).toBe(
                cost === "memory-zero" ? "banishment" : "graveyard",
              );
              expect(
                game.state.objects[game.player(own ? other : actor).card(targetCard).objectId]!
                  .zone,
              ).toBe("field");
              const spent = game.state;
              expect(() => activate()).toThrow();
              expect(game.state).toEqual(spent);
            });
});
