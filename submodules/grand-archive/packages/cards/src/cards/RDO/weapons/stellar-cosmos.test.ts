import {
  answerDecision,
  currentDecision,
  advanceToMain,
  passEffectsStack,
} from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { strategicPlanning } from "../../DOA/actions/strategic-planning.ts";
import { prudentNock } from "../../P25/actions/prudent-nock.ts";
import { describe, it, expect } from "vitest";
import { stellarCosmos } from "./stellar-cosmos.ts";
import { proveClassSpellshroudObject } from "../../../testing/class-spellshroud-object.ts";

/** @covers jaiTSvaLOQ-a1 */
describe("stellarCosmos Class Bonus Spellshroud", () => proveClassSpellshroudObject(stellarCosmos));

/** @covers jaiTSvaLOQ-a2 */
for (const diana of [true, false])
  for (const turns of [2, 3, 4])
    it(`grants Aethercalling to glimpsed Aethercharges after three charges, Diana=${diana}, turns=${turns}`, () => {
      const { game, p, object, pay } = cardScenario(stellarCosmos, {
        name: diana ? "Diana" : "Other",
        reserve: 2,
        zones: {
          field: [stellarCosmos],
          hand: [strategicPlanning],
          "main-deck": [...copies(turns), prudentNock, giantTortoise, ...copies(4)],
        },
        opponent: { "main-deck": copies(8) },
      });
      const source = p.card(stellarCosmos);
      for (let i = 0; i < turns; i++) advanceToMain(game, p.id, game.state.turn.number);
      expect(object(source).counters["named:charge"] ?? 0).toBe(diana ? Math.min(3, turns) : 0);
      const charge = p.zone("main-deck")[0]!,
        other = p.zone("main-deck")[1]!;
      p.activate(strategicPlanning, { reservePayment: pay(2) });
      passEffectsStack(game);
      expect(currentDecision(game)).toMatchObject({
        kind: "resolve-glimpse",
        cardIds: [charge.objectId, other.objectId],
      });
      const load = (card: typeof charge, keep: typeof charge) =>
        answerDecision(game, "resolve-glimpse", {
          kind: "reorder",
          loads: [{ cardId: card.objectId, weaponId: source.objectId }],
          top: [keep.objectId],
          bottom: [],
        });
      expect(() => load(other, charge)).toThrow();
      if (diana && turns >= 3) {
        load(charge, other);
        expect(object(charge)).toMatchObject({ zone: "loaded", hostId: source.objectId });
      } else {
        expect(() => load(charge, other)).toThrow();
        answerDecision(game, "resolve-glimpse", {
          kind: "reorder",
          top: [charge.objectId, other.objectId],
          bottom: [],
        });
        expect(object(charge).zone).toBe("main-deck");
      }
      expect(object(other).zone).toBe("main-deck");
    });
