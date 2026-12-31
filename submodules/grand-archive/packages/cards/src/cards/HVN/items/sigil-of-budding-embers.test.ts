import { describe, expect, it } from "vitest";
import type { GrandArchiveAbilityDefinition, GrandArchiveCard } from "@tcg/grand-archive-types";
import {
  GrandArchiveTestEngine,
  serializeGrandArchiveMatchSnapshot,
} from "@tcg/grand-archive-engine/testing";
import { previewGrandArchiveAbilityActivation } from "@tcg/grand-archive-engine/simulator";
import { sigilOfBuddingEmbers as card } from "./sigil-of-budding-embers.ts";
import { lineageTestChampion } from "../../../testing/champion-lineage.ts";
import {
  enableAllTestElements,
  requireSingleFace,
} from "../../../testing/class-bonus-test-champion.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { proveRestedEntry } from "../../../testing/rested-entry.ts";

/** @covers g31dg6zl3j-a1 */
describe("Sigil of Budding Embers — Hindered", () => {
  proveRestedEntry({ card, cost: { kind: "memory", amount: 0 } });
});
function fixture(actor = "p1", name = "Diao Chan") {
  const base = enableAllTestElements(lineageTestChampion(name, 0)),
    face = requireSingleFace(base);
  // Explicit fixture ability supplies counters through an ordinary public action.
  const champion: GrandArchiveCard<GrandArchiveAbilityDefinition, "card"> = {
    ...base,
    layout: {
      kind: "single-faced",
      face: {
        ...face,
        stats: { ...face.stats, life: 50 },
        abilities: [
          ...face.abilities,
          {
            id: "test-glimmer-a1",
            kind: "activated",
            text: "Test: Put 25 glimmer counters on this champion.",
            activation: "ability",
            cost: { kind: "pay-reserve", amount: 0 },
            effect: {
              kind: "add-counter",
              subject: { kind: "source" },
              counter: { named: "glimmer" },
              amount: 25,
            },
          },
        ],
      },
    },
  };
  const player = (id: string) => ({ id, champion, zones: { field: [card] } });
  const game = GrandArchiveTestEngine.startFixture({
    firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
    playerOne: player("p1"),
    playerTwo: player("p2"),
  });
  const p = game.player(actor),
    q = game.player(actor === "p1" ? "p2" : "p1"),
    hero = p.card(champion),
    foe = q.card(champion),
    source = p.card(card);
  p.activateAbility(hero, "test-glimmer-a1");
  passEffectsStack(game);
  return { game, p, q, hero, foe, source };
}
/** @covers g31dg6zl3j-a2 */
describe("Sigil of Budding Embers — declared counter cost", () => {
  for (const actor of ["p1", "p2"])
    for (const X of [0, 1, 3, 21])
      it(`${actor}: removes ${X} glimmer before dealing ${X} damage`, () => {
        const { game, p, hero, foe, source } = fixture(actor);
        const identity = {
          move: "activate-ability",
          sourceId: source.objectId,
          abilityId: "g31dg6zl3j-a2",
        } as const;
        const preview = previewGrandArchiveAbilityActivation(game.program, game.state, {
          playerId: p.id,
          expectedStateVersion: game.state.stateVersion,
          command: identity,
        });
        expect(preview.steps).toContainEqual(
          expect.objectContaining({ kind: "number", symbol: "X", minimum: 0 }),
        );
        const command = {
          ...identity,
          variables: { X },
          targets: { "target-1": [foe.objectId] },
          costPaymentOrders: [{ path: [], order: [0, 1, 2] }],
        };
        const before = structuredClone(game.state);
        const ready = previewGrandArchiveAbilityActivation(game.program, game.state, {
          playerId: p.id,
          expectedStateVersion: game.state.stateVersion,
          command,
        });
        expect(ready.status, JSON.stringify(ready)).toBe("ready");
        expect(game.state).toEqual(before);
        p.execute(command);
        expect(game.state.objects[source.objectId]?.zone).toBe("banishment");
        expect(game.state.objects[hero.objectId]?.counters["named:glimmer"]).toBe(25 - X);
        expect(game.state.objects[foe.objectId]?.damage ?? 0).toBe(0);
        const copy = restoreImbuedEntry(game);
        for (const current of [game, copy]) {
          passEffectsStack(current);
          expect(current.state.objects[foe.objectId]?.damage ?? 0).toBe(X);
          expect(current.state.objects[hero.objectId]?.damage ?? 0).toBe(0);
        }
        expect(JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(copy.state)))).toEqual(
          JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state))),
        );
      });
  for (const variables of [undefined, { X: -1 }, { X: 0.5 }, { X: 26 }])
    it(`rejects invalid/unpayable declaration ${JSON.stringify(variables)}`, () => {
      const { game, p, source, foe } = fixture(),
        before = structuredClone(game.state);
      expect(() =>
        p.activateAbility(source, "g31dg6zl3j-a2", {
          variables,
          targets: { "target-1": [foe.objectId] },
        }),
      ).toThrow();
      expect(game.state).toEqual(before);
    });
  it("requires Diao Chan and cannot use an opposing source", () => {
    const { game, p, q, source, foe } = fixture("p1", "Other"),
      before = structuredClone(game.state);
    for (const target of [source, q.card(card)]) {
      expect(() =>
        p.activateAbility(target, "g31dg6zl3j-a2", {
          variables: { X: 0 },
          targets: { "target-1": [foe.objectId] },
        }),
      ).toThrow();
      expect(game.state).toEqual(before);
    }
  });
});
