import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies, resumeScenario } from "../../../testing/card-scenario.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { manasCascade } from "../../DTR/weapons/manas-cascade.ts";
import { resonantAether } from "../../DTR/actions/resonant-aether.ts";
import { meteoricVolley } from "./meteoric-volley.ts";
import { it, expect } from "vitest";

/** @covers 10u5ldz371-a1 */
/** @covers 10u5ldz371-a2 */
for (const branch of ["idle", "ally", "sword", "one", "three", "twice"])
  it(`copies only Aethercharges in this champion's current intent and removes the copies at combat end, ${branch}`, () => {
    const n = branch === "three" ? 3 : 1;
    const { game, p, q, object, activateFor, pay } = cardScenario(meteoricVolley, {
      name: "Other",
      reserve: 10,
      zones: {
        field: [manasCascade, trainingSword, blitzMage],
        hand: [meteoricVolley, meteoricVolley, ...copies(n, resonantAether)],
      },
    });
    const hero = p.zone("field")[0]!,
      foe = q.zone("field")[0]!,
      wing = p.card(manasCascade);
    const cards = p.cards(resonantAether, { zone: "hand" });
    for (const card of cards) {
      p.activate(card, { reservePayment: pay(1) });
      passEffectsStack(game);
      answerDecision(game, "resolve-effect-choice", [wing.objectId]);
      passEffectsStack(game);
      expect(object(card).zone).toBe("loaded");
    }
    if (branch === "ally") p.declareAttack(blitzMage, foe);
    if (branch === "idle" || branch === "ally") {
      const before = game.state;
      expect(() =>
        p.activate(p.cards(meteoricVolley, { zone: "hand" })[0]!, { reservePayment: pay(3) }),
      ).toThrow();
      expect(game.state).toEqual(before);
      return;
    }
    const charged = branch !== "sword";
    p.declareAttack(hero, foe, {
      weaponIds: [charged ? wing.objectId : p.card(trainingSword).objectId],
    });
    const rounds = branch === "twice" ? 2 : 1;
    for (let i = 1; i <= rounds; i++) {
      activateFor(p.cards(meteoricVolley, { zone: "hand" })[0]!, 3);
      passEffectsStack(game);
      const intent = Object.values(game.state.objects).filter(
        (o) => o.zone === "intent" && o.hostId === hero.objectId,
      );
      expect(intent).toHaveLength(charged ? n * 2 ** i : 0);
      expect(new Set(game.state.combat?.intentIds)).toEqual(new Set(intent.map((c) => c.id)));
      for (const entry of intent) expect(entry.definitionId).toBe(resonantAether.canonicalId);
      if (charged)
        for (const card of cards)
          expect(intent.filter((c) => c.copy?.sourceObjectId === card.objectId)).toHaveLength(i);
    }
    const restored = resumeScenario(game);
    restored.game.resolveCombatWithoutRetaliation();
    expect(restored.object(foe).damage).toBe(1 + (charged ? n * 2 ** rounds : 0));
    for (const card of cards)
      expect(restored.object(card).zone).toBe(charged ? "graveyard" : "loaded");
    expect(Object.values(restored.game.state.objects).some((o) => o.copy)).toBe(false);
  });
