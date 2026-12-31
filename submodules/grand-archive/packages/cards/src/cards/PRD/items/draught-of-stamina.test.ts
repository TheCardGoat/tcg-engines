import { describe, expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { proveBrewPotion } from "../../../testing/brew-potion.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { createClassBonusTestChampion } from "../../../testing/class-bonus-test-champion.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { blightroot } from "../../ALC/tokens/blightroot.ts";
import { fraysia } from "../../ALC/tokens/fraysia.ts";
import { springleaf } from "../../ALC/tokens/springleaf.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { draughtOfStamina } from "./draught-of-stamina.ts";

/** @covers lpnvx7mnu1-a1 */
describe("Draught of Stamina Brew", () => {
  proveBrewPotion({
    card: draughtOfStamina,
    reserveCost: 4,
    ingredients: [springleaf, fraysia, blightroot],
    wrongIngredients: [fraysia, fraysia, blightroot],
  });
});

/** @covers lpnvx7mnu1-a2 */
it("sacrifices before resolution to wake a friendly ally for another attack", () => {
  const { p, q, game, object } = cardScenario(draughtOfStamina, {
    zones: { field: [draughtOfStamina, blitzMage] },
    opponent: { field: [giantTortoise] },
  });
  const item = p.card(draughtOfStamina),
    ally = p.card(blitzMage),
    foe = q.zone("field")[0]!;
  p.declareAttack(ally, foe);
  game.resolveCombatWithoutRetaliation();
  const use = (card: typeof ally) =>
    p.activateAbility(item, "lpnvx7mnu1-a2", { targets: { "target-1": [card.objectId] } });
  for (const wrong of [p.zone("field")[0]!, q.card(giantTortoise)])
    expect(() => use(wrong)).toThrow();
  use(ally);
  expect(object(item).zone).toBe("graveyard");
  expect(object(ally).states.has("rested")).toBe(true);
  passEffectsStack(game);
  expect(object(ally).states.has("rested")).toBe(false);
  p.declareAttack(ally, foe);
  game.resolveCombatWithoutRetaliation();
  expect(object(foe).damage).toBe(6);
});

for (const firstAttack of [false, true])
  for (const actor of ["player-one", "player-two"] as const) {
    it(`${actor}: sacrifices Draught now and wakes only its target on resolution, already attacked=${firstAttack}`, () => {
      const champion = createClassBonusTestChampion(draughtOfStamina, false, "activation-discount");
      const friendly = {
        champion,
        zones: { field: [draughtOfStamina, woodlandSquirrels, giantTortoise] },
      };
      const foe = { champion, zones: { field: [giantTortoise] } };
      let game = GrandArchiveTestEngine.startFixture(
        actor === "player-one"
          ? { playerOne: friendly, playerTwo: foe }
          : { firstPlayer: "playerTwo", playerOne: foe, playerTwo: friendly },
      );
      const p = game.player(actor),
        q = game.player(actor === "player-one" ? "player-two" : "player-one");
      const source = p.card(draughtOfStamina),
        ally = p.card(woodlandSquirrels),
        other = p.card(giantTortoise),
        target = q.card(champion);
      for (const attacker of firstAttack ? [other, ally] : [other]) {
        p.declareAttack(attacker, target);
        game.resolveCombatWithoutRetaliation();
      }
      const before = game.state;
      for (const invalid of [
        [],
        [q.card(giantTortoise).objectId],
        [p.card(champion).objectId],
        [other.objectId, ally.objectId],
      ]) {
        expect(() =>
          p.activateAbility(source, "lpnvx7mnu1-a2", { targets: { "target-1": invalid } }),
        ).toThrow();
        expect(game.state).toEqual(before);
      }
      p.activateAbility(source, "lpnvx7mnu1-a2", { targets: { "target-1": [ally.objectId] } });
      expect(p.zone("graveyard")).toEqual([source]);
      expect(game.state.objects[ally.objectId]!.states.has("rested")).toBe(firstAttack);
      game = restoreImbuedEntry(game);
      passEffectsStack(game);
      expect(game.state.objects[ally.objectId]!.states.has("rested")).toBe(false);
      expect(game.state.objects[other.objectId]!.states.has("rested")).toBe(true);
      game.player(actor).declareAttack(ally, target);
      game.resolveCombatWithoutRetaliation();
      expect(game.markedDamage(target.objectId)).toBe(firstAttack ? 3 : 2);
    });
  }
