import { compileGrandArchiveAbilities } from "../../../../scripts/compile-card-abilities.ts";
import { expect, it } from "vitest";
import type { GrandArchiveAbilityDefinition, GrandArchiveCard } from "@tcg/grand-archive-types";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "@tcg/grand-archive-engine/simulator";
import {
  spiritOfWind,
  guoJiaChosenDisciple,
  silvieWildsWhisperer,
  woodlandSquirrels,
  grayWolf,
  fabledEmeraldFatestone,
} from "../../../index.ts";
import { requireSingleFace } from "../../../testing/class-bonus-test-champion.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { jinzhuoBandsOfVirtue } from "./jinzhuo-bands-of-virtue.ts";

function beast(power: number, ally = true): GrandArchiveCard<GrandArchiveAbilityDefinition> {
  const id = `jinzhuoProbe${power}${ally ? "Ally" : "Item"}`;
  return {
    ...grayWolf,
    canonicalId: id,
    slug: id,
    layout: {
      kind: "single-faced",
      face: {
        ...requireSingleFace(grayWolf),
        id: `${id}:face:default`,
        catalogId: id,
        name: id,
        typeLine: {
          supertypes: [],
          types: [ally ? "ALLY" : "ITEM"],
          classes: ["TAMER"],
          subtypes: ["BEAST"],
        },
        stats: { power, life: 8 },
        rulesText: "",
        abilities: [],
      },
    },
  };
}

/** @covers m4MTDKWvyR-a1 */
for (const actor of ["p1", "p2"]) {
  for (const lineage of [false, true])
    for (const stone of [false, true])
      it(`${actor}: Jinzhuo requires Guo Jia=${lineage} and own Fatestone=${stone}`, () => {
        const game = GrandArchiveTestEngine.startFixture({
          playerOne: {
            id: actor,
            champion: spiritOfWind,
            lineage: [lineage ? guoJiaChosenDisciple : silvieWildsWhisperer],
            zones: { field: [jinzhuoBandsOfVirtue, ...(stone ? [fabledEmeraldFatestone] : [])] },
          },
          playerTwo: {
            id: actor === "p1" ? "p2" : "p1",
            champion: spiritOfWind,
            zones: { field: [fabledEmeraldFatestone] },
          },
        });
        const p = game.player(actor),
          before = structuredClone(game.state);
        if (!lineage || !stone) {
          expect(() => p.activateAbility(jinzhuoBandsOfVirtue, "m4MTDKWvyR-a1")).toThrow();
          expect(game.state).toEqual(before);
        } else {
          p.activateAbility(jinzhuoBandsOfVirtue, "m4MTDKWvyR-a1");
          expect(p.zone("banishment").map((c) => c.definitionId)).toContain(
            jinzhuoBandsOfVirtue.canonicalId,
          );
        }
      });
  for (const power of [0, 2, 3, 4, 5])
    for (const position of [0, 5, 6, "short", "empty"] as const)
      it(`${actor}: Jinzhuo scavenge power=${power}, position=${position}`, () => {
        const target = power === 2 ? grayWolf : beast(power);
        const wrongType = beast(7, false);
        const deck: GrandArchiveCard<GrandArchiveAbilityDefinition>[] = Array.from(
          { length: position === "empty" ? 0 : position === "short" ? 3 : 9 },
          (_, i) => (i % 2 ? wrongType : woodlandSquirrels),
        );
        if (typeof position === "number") {
          deck[position] = target;
          deck[8] = target;
        }
        const other = actor === "p1" ? "p2" : "p1";
        let game = GrandArchiveTestEngine.startFixture({
          playerOne: {
            id: actor,
            champion: spiritOfWind,
            lineage: [guoJiaChosenDisciple],
            preserveMainDeckOrder: true,
            zones: { field: [jinzhuoBandsOfVirtue, fabledEmeraldFatestone], "main-deck": deck },
          },
          playerTwo: { id: other, champion: spiritOfWind, zones: { "main-deck": [target] } },
        });
        let p = game.player(actor);
        const sourceId = p.card(jinzhuoBandsOfVirtue).objectId;
        const championId = p.card(spiritOfWind).objectId;
        const cards = p.zone("main-deck");
        const opponentDeck = game.player(other).zone("main-deck");
        p.activateAbility(jinzhuoBandsOfVirtue, "m4MTDKWvyR-a1");
        expect(game.state.objects[sourceId]!.zone).toBe("banishment");
        expect(p.zone("main-deck")).toEqual(cards);
        const snapshot = JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state)));
        passEffectsStack(game);
        const direct = serializeGrandArchiveMatchSnapshot(game.state);
        game = GrandArchiveTestEngine.fromState(
          game.program,
          restoreGrandArchiveMatchSnapshot(game.program, snapshot),
        );
        p = game.player(actor);
        passEffectsStack(game);
        expect(serializeGrandArchiveMatchSnapshot(game.state)).toEqual(direct);
        const hit = typeof position === "number" && position < 6;
        const revealed = hit ? position + 1 : Math.min(6, cards.length);
        const found = hit ? cards[position] : undefined;
        expect(p.zone("hand")).toEqual(found ? [found] : []);
        expect(game.state.objects[championId]!.counters["named:quest"] ?? 0).toBe(
          hit ? Math.min(power, 4) : 0,
        );
        expect(game.state.objects[sourceId]!.zone).toBe(hit ? "banishment" : "field");
        if (!hit) {
          expect(game.state.objects[sourceId]!.states.has("rested")).toBe(true);
          const before = structuredClone(game.state);
          expect(() => p.activateAbility(jinzhuoBandsOfVirtue, "m4MTDKWvyR-a1")).toThrow();
          expect(game.state).toEqual(before);
        }
        const remaining = p.zone("main-deck");
        expect(remaining.slice(0, cards.length - revealed)).toEqual(cards.slice(revealed));
        expect(new Set(remaining.slice(cards.length - revealed))).toEqual(
          new Set(cards.slice(0, revealed).filter((c) => c.objectId !== found?.objectId)),
        );
        expect(game.player(other).zone("main-deck")).toEqual(opponentDeck);
        expect(game.state.decision).toBeNull();
      });
}

it("keeps Jinzhuo behavior aligned with compiler output", () => {
  const face = requireSingleFace(jinzhuoBandsOfVirtue);
  const compiled = compileGrandArchiveAbilities({
    canonicalId: jinzhuoBandsOfVirtue.canonicalId,
    name: face.name,
    rulesText: face.rulesText,
    types: face.typeLine.types,
  });
  expect(compiled.unparsedParagraphs).toBe(0);
  expect(compiled.abilities).toEqual(face.abilities);
});
