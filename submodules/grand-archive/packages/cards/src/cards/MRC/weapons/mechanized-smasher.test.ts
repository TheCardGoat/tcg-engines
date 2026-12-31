import {
  answerDecision,
  passEffectsStack,
  declareResolvedAttack,
} from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { emberslash } from "../../PRD/attacks/emberslash.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { galesMare } from "../../RDO/allies/gales-mare.ts";
import { hailfinch } from "../../AMB/allies/hailfinch.ts";
import { describe, it, expect } from "vitest";
import { mechanizedSmasher } from "./mechanized-smasher.ts";
import { proveClassBonusMaterializationDiscount } from "../../../testing/class-bonus-materialization-discount.ts";

/** @covers qsm3n9yvn1-a1 */
describe("mechanizedSmasher — Class Bonus materialization discount", () => {
  proveClassBonusMaterializationDiscount(mechanizedSmasher, false);
});

/** @covers qsm3n9yvn1-a2 */
/** @covers qsm3n9yvn1-a3 */
for (const windCount of [3, 4]) {
  it(`reveals before paying the defender's tax, starting with ${windCount} Wind in memory`, () => {
    const { game, p, q } = cardScenario(mechanizedSmasher, {
      matching: false,
      zones: {
        field: [mechanizedSmasher],
        memory: copies(windCount, galesMare),
        hand: [galesMare, blitzMage],
      },
      opponent: { field: [hailfinch] },
    });
    const weapon = p.card(mechanizedSmasher).objectId;
    const target = q.card(hailfinch).objectId;
    const wind = p.zone("memory").map(({ objectId }) => objectId);
    const extra = p.card(galesMare, { zone: "hand" }).objectId;
    const attack = {
      move: "declare-attack" as const,
      attackerId: p.zone("field")[0]!.objectId,
      weaponIds: [weapon],
      targetIds: [target],
      reservePayment: p
        .zone("hand")
        .map(({ objectId }) => ({ kind: "card" as const, cardId: objectId })),
      costSelections: [[...wind.slice(0, 3), extra]],
    };
    const before = game.state;
    expect(() => p.execute(attack)).toThrow();
    expect(game.state).toEqual(before);
    const choices = game
      .legalCommands(p.id)
      .flatMap(({ command }) =>
        command.move === "declare-attack" &&
        command.weaponIds?.includes(weapon) &&
        command.targetIds.includes(target)
          ? [command]
          : [],
      );
    if (windCount === 3) {
      expect(choices).toHaveLength(0);
      return;
    }
    const paid = { ...attack, costSelections: [wind] };
    expect(choices).toContainEqual(paid);
    p.execute(paid);
    const steps = game.state.eventHistory
      .slice(before.eventHistory.length)
      .flatMap((event) =>
        event.type === "card-revealed" && event.from === "memory"
          ? ["reveal"]
          : event.type === "object-moved" && event.to === "memory"
            ? ["reserve"]
            : [],
      );
    expect(steps).toEqual(["reveal", "reveal", "reveal", "reveal", "reserve", "reserve"]);
    game.resolveCombatWithoutRetaliation();
  });
}

for (const viaCard of [true, false])
  it(`requires four distinct Wind memory cards for a weapon attack and cannot join an Attack card, attack card=${viaCard}`, () => {
    const { game, p, q, object, pay } = cardScenario(mechanizedSmasher, {
      matching: false,
      reserve: 1,
      zones: {
        field: [mechanizedSmasher],
        memory: [...copies(4, galesMare), blitzMage],
        hand: [emberslash],
      },
      opponent: { memory: [galesMare] },
    });
    const hero = p.zone("field")[0]!,
      target = q.zone("field")[0]!,
      weapon = p.card(mechanizedSmasher),
      wind = p.cards(galesMare).map((c) => c.objectId);
    if (viaCard) {
      p.activate(emberslash, { reservePayment: pay(1), attackAttackerId: hero.objectId });
      passEffectsStack(game);
      const answer = {
        attackerId: hero.objectId,
        targetIds: [target.objectId],
        weaponIds: [weapon.objectId],
        costSelections: [wind],
      };
      const before = game.state;
      expect(() => answerDecision(game, "declare-resolved-attack", answer)).toThrow();
      expect(game.state).toEqual(before);
      declareResolvedAttack(game, hero.objectId, target.objectId, "unarmed");
    } else {
      const use = (cards: typeof wind) =>
        p.declareAttack(hero, target, { weaponIds: [weapon.objectId], costSelections: [cards] });
      const before = game.state,
        three = wind.slice(0, 3);
      for (const cards of [
        three,
        [...three, wind[0]!],
        [...three, p.card(blitzMage).objectId],
        [...three, q.card(galesMare).objectId],
      ]) {
        expect(() => use(cards)).toThrow();
        expect(game.state).toEqual(before);
      }
      expect(game.legalCommands(p.id).map(({ command }) => command)).toContainEqual({
        move: "declare-attack",
        attackerId: hero.objectId,
        targetIds: [target.objectId],
        weaponIds: [weapon.objectId],
        costSelections: [wind],
      });
      use(wind);
      const revealed = game.state.eventHistory.flatMap((e) =>
        e.type === "card-revealed" && e.from === "memory" ? [e.objectId] : [],
      );
      expect(revealed).toEqual(wind);
      expect(p.zone("memory")).toHaveLength(5);
    }
    expect(object(weapon).counters.durability).toBe(2);
    game.resolveCombatWithoutRetaliation();
    expect(object(weapon).counters.durability).toBe(viaCard ? 2 : 1);
    expect(object(target).damage).toBe(viaCard ? 2 : 4);
  });
