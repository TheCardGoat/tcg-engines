import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { castFireball, fireballFixture } from "../../../testing/activated-prevention.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { createClassBonusTestChampion } from "../../../testing/class-bonus-test-champion.ts";
import { damageSpells, dealSpellDamage } from "../../../testing/damage-scenario.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { safeguardParagon } from "./safeguard-paragon.ts";

/** @covers apu7wiw3cl-a1 */
it("sacrifices to prevent four non-combat damage independently for each friendly unit", () => {
  const fixture = cardScenario(safeguardParagon, {
    reserve: 12,
    zones: { field: [safeguardParagon, giantTortoise], hand: damageSpells(1, 2, 2, 1, 2, 2, 1) },
    opponent: { field: [giantTortoise] },
  });
  const { p, q, game, object } = fixture,
    ally = p.card(giantTortoise),
    hero = p.zone("field")[0]!,
    enemy = q.card(giantTortoise),
    source = p.card(safeguardParagon);
  p.activateAbility(source, "apu7wiw3cl-a1");
  expect(object(source).zone).toBe("graveyard");
  passEffectsStack(game);
  dealSpellDamage(fixture, enemy, 1);
  expect(game.markedDamage(enemy.objectId)).toBe(1);
  for (const unit of [ally, hero]) {
    dealSpellDamage(fixture, unit, 2);
    dealSpellDamage(fixture, unit, 2);
    expect(game.markedDamage(unit.objectId)).toBe(0);
    dealSpellDamage(fixture, unit, 1);
    expect(game.markedDamage(unit.objectId)).toBe(1);
  }
});

it("does not prevent combat damage", () => {
  const { game, p, q } = cardScenario(safeguardParagon, {
    firstPlayer: "playerTwo",
    zones: { field: [safeguardParagon] },
    opponent: { field: [blitzMage] },
  });
  const hero = p.zone("field")[0]!;
  q.pass();
  p.activateAbility(safeguardParagon, "apu7wiw3cl-a1");
  passEffectsStack(game);
  q.declareAttack(blitzMage, hero);
  game.resolveCombatWithoutRetaliation();
  expect(game.markedDamage(hero.objectId)).toBe(3);
});

for (const actor of ["player-one", "player-two"] as const)
  for (const expired of [true, false]) {
    it(`Sacrifice grants each friendly unit a separate four-point non-combat shield (${actor}, expired=${expired})`, () => {
      const champion = createClassBonusTestChampion(safeguardParagon, false, "activation-discount");
      const friendly = {
        champion,
        zones: { field: [safeguardParagon, giantTortoise], "main-deck": [woodlandSquirrels] },
      };
      const mage = fireballFixture(3, 5);
      const other = { ...mage, zones: { ...mage.zones, field: [woodlandSquirrels] } };
      const ownerStarts = actor === "player-one" ? expired : !expired;
      let game = GrandArchiveTestEngine.startFixture({
        firstPlayer: ownerStarts ? "playerOne" : "playerTwo",
        playerOne: actor === "player-one" ? friendly : other,
        playerTwo: actor === "player-one" ? other : friendly,
      });
      const p = game.player(actor),
        q = game.player(actor === "player-one" ? "player-two" : "player-one");
      const source = p.card(safeguardParagon),
        ally = p.card(giantTortoise),
        hero = p.card(champion),
        opposingHero = q.card(mage.champion);
      if (!expired) q.pass();
      p.activateAbility(source, "apu7wiw3cl-a1");
      expect(p.zone("graveyard")).toEqual([source]);
      expect(game.state.stack).toHaveLength(1);
      passEffectsStack(game);
      if (expired) advanceToMain(game, q.id);
      q.declareAttack(woodlandSquirrels, hero);
      game.resolveCombatWithoutRetaliation();
      expect(game.markedDamage(hero.objectId)).toBe(1);
      castFireball(game, q.id, opposingHero.objectId);
      expect(game.markedDamage(opposingHero.objectId)).toBe(3);
      for (let hit = 1; hit <= (expired ? 1 : 2); hit++) {
        castFireball(game, q.id, hero.objectId);
        castFireball(game, q.id, ally.objectId);
        const damage = expired ? 3 : Math.max(3 * hit - 4, 0);
        expect(game.markedDamage(hero.objectId)).toBe(1 + damage);
        expect(game.markedDamage(ally.objectId)).toBe(damage);
        game = restoreImbuedEntry(game);
      }
    });
  }
