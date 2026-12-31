import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  castFireball,
  fireballFixture,
  proveRestPrevention,
} from "../../../testing/activated-prevention.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { createClassBonusTestChampion } from "../../../testing/class-bonus-test-champion.ts";
import { damageSpells, dealSpellDamage } from "../../../testing/damage-scenario.ts";
import { answerDecision, currentDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { productionCrawldroid } from "../../PRD/allies/production-crawldroid.ts";
import { atmosShield } from "./atmos-shield.ts";

/** @covers 80yu75k0hl-a1 */
for (const first of [1, 2] as const)
  it(`uses the prevention once on the selected Neos unit, first hit=${first}`, () => {
    const fixture = cardScenario(atmosShield, {
      reserve: 5,
      zones: { field: [atmosShield, giantTortoise], hand: damageSpells(1, first, 2) },
      opponent: { field: [productionCrawldroid] },
    });
    const { game, p, q, object } = fixture,
      source = p.card(atmosShield),
      unit = q.card(productionCrawldroid);
    const use = (ref: typeof source) =>
      p.activateAbility(source, "80yu75k0hl-a1", { targets: { "target-1": [ref.objectId] } });
    expect(() => use(p.card(giantTortoise))).toThrow();
    use(unit);
    passEffectsStack(game);
    expect(object(source).states.has("rested")).toBe(true);
    p.declareAttack(giantTortoise, unit);
    game.resolveCombatWithoutRetaliation();
    expect(game.markedDamage(unit.objectId)).toBe(1);
    dealSpellDamage(fixture, p.zone("field")[0]!, 1);
    dealSpellDamage(fixture, unit, first);
    expect(game.markedDamage(unit.objectId)).toBe(1);
    dealSpellDamage(fixture, unit, 2);
    expect(game.markedDamage(unit.objectId)).toBe(3);
  });

/** @covers 80yu75k0hl-a2 */
for (const mode of ["redirect", "decline", "self", "other element"])
  it(`may take an attack only in place of another friendly Neos unit, ${mode}`, () => {
    const { game, p, q } = cardScenario(atmosShield, {
      zones: { field: [atmosShield, productionCrawldroid, giantTortoise] },
      opponent: { field: [giantTortoise] },
      firstPlayer: "playerTwo",
    });
    const shield = p.card(atmosShield),
      neos = p.card(productionCrawldroid),
      animal = p.card(giantTortoise);
    q.declareAttack(
      q.card(giantTortoise),
      mode === "self" ? shield : mode === "other element" ? animal : neos,
    );
    passEffectsStack(game);
    if (mode === "redirect" || mode === "decline")
      answerDecision(game, "resolve-optional-effect", mode === "redirect");
    expect(currentDecision(game)).toBeFalsy();
    game.resolveCombatWithoutRetaliation();
    expect(game.markedDamage(shield.objectId)).toBe(["self", "redirect"].includes(mode) ? 1 : 0);
    expect(game.markedDamage(neos.objectId)).toBe(mode === "decline" ? 1 : 0);
    expect(game.markedDamage(animal.objectId)).toBe(mode === "other element" ? 1 : 0);
  });

proveRestPrevention({
  card: atmosShield,
  abilityId: "80yu75k0hl-a1",
  protects: "Neos",
  capacity: 2,
  instance: true,
});

for (const target of [productionCrawldroid, giantTortoise, atmosShield]) {
  for (const redirect of target === productionCrawldroid ? [false, true] : [false]) {
    it(`attack on ${target.slug}: redirects only another controlled Neos unit if chosen (${redirect})`, () => {
      const champion = createClassBonusTestChampion(atmosShield, false, "activation-discount");
      const mage = fireballFixture(2, 1);
      let game = GrandArchiveTestEngine.startFixture({
        firstPlayer: "playerTwo",
        playerOne: {
          champion,
          zones: { field: [atmosShield, productionCrawldroid, giantTortoise] },
        },
        playerTwo: { ...mage, zones: { ...mage.zones, field: [woodlandSquirrels] } },
      });
      const defender = game.player("player-one"),
        attacker = game.player("player-two");
      const original = defender.card(target),
        shield = defender.card(atmosShield);
      if (target === productionCrawldroid) {
        attacker.pass();
        defender.activateAbility(shield, "80yu75k0hl-a1", {
          targets: { "target-1": [original.objectId] },
        });
        passEffectsStack(game);
      }
      attacker.declareAttack(woodlandSquirrels, original);
      passEffectsStack(game);
      if (target === productionCrawldroid) {
        expect(game.state.decision?.playerId).toBe(defender.id);
        game = restoreImbuedEntry(game);
        answerDecision(game, "resolve-optional-effect", redirect);
        passEffectsStack(game);
      }
      expect(game.state.decision).toBeFalsy();
      const hit = redirect ? shield : original;
      expect(game.state.combat?.targetIds).toEqual([hit.objectId]);
      game.resolveCombatWithoutRetaliation();
      expect(game.markedDamage(hit.objectId)).toBe(1);
      if (target === productionCrawldroid) {
        castFireball(game, attacker.id, original.objectId);
        expect(game.markedDamage(original.objectId)).toBe(redirect ? 0 : 1);
      }
    });
  }
}
