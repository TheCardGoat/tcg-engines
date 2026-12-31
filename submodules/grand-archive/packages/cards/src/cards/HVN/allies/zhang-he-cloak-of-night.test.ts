import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { announceTrigger } from "../../../testing/announce-trigger.ts";
import { currentDecision, advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { grandArchiveObjectActiveKeywords } from "@tcg/grand-archive-engine/testing";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { reclaim } from "../../DOA/actions/reclaim.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { zhangHeCloakOfNight } from "./zhang-he-cloak-of-night.ts";
import { it, expect } from "vitest";

/** @covers 09axbotwlz-a1 */
for (const branch of ["kept", "off-class", "returned", "control", "before"])
  it(`grants Stealth to another friendly ally while controlling that Zhang He, ${branch}`, () => {
    const transfer = (to: "controller" | "opponent") =>
      entryConditionResponse("transfer-zhang-he-" + to, {
        kind: "change-control",
        controller: to,
        subject: {
          kind: "each",
          collection: {
            zones: ["field"],
            filter: { kind: "name", value: "Zhang He, Cloak of Night" },
          },
        },
      });
    const give = transfer("opponent"),
      take = transfer("controller");
    const { game, p, q, object, pay, activateFor } = cardScenario(zhangHeCloakOfNight, {
      matching: branch !== "off-class",
      reserve: 7,
      zones: {
        hand: [zhangHeCloakOfNight, give, take, reclaim],
        field: [giantTortoise],
        "main-deck": copies(5),
      },
      opponent: { field: [blitzMage], "main-deck": copies(5) },
    });
    const target = p.card(giantTortoise),
      source = p.card(zhangHeCloakOfNight),
      foe = q.card(blitzMage),
      hero = p.zone("field")[0]!;
    const hidden = () =>
      grandArchiveObjectActiveKeywords(game.program, game.state, object(target)).some(
        (k) => k.name === "stealth",
      );
    activateFor(zhangHeCloakOfNight, 3);
    passEffectsStack(game);
    if (branch === "off-class") {
      expect(currentDecision(game)).toBeFalsy();
      expect(hidden()).toBe(false);
      return;
    }
    announceTrigger(game, [target], [[], [hero], [foe], [source], [source, target]]);
    if (branch === "before")
      p.activate(reclaim, { targets: { "target-1": [source.objectId] }, reservePayment: pay(2) });
    passEffectsStack(game);
    expect(hidden()).toBe(branch !== "before");
    if (branch === "returned") {
      p.activate(reclaim, { targets: { "target-1": [source.objectId] }, reservePayment: pay(2) });
      passEffectsStack(game);
      expect(hidden()).toBe(false);
    }
    if (branch === "control") {
      p.activate(give);
      passEffectsStack(game);
      expect(object(source).controllerId).toBe(q.id);
      expect(hidden()).toBe(false);
      p.activate(take);
      passEffectsStack(game);
      expect(object(source).controllerId).toBe(p.id);
      expect(hidden()).toBe(true);
    }
    const protectedAlly = branch === "kept" || branch === "control";
    advanceToMain(game, q.id);
    expect(hidden()).toBe(protectedAlly);
    const attack = () => q.declareAttack(foe, target);
    if (protectedAlly) expect(attack).toThrow();
    else {
      attack();
      game.resolveCombatWithoutRetaliation();
      expect(game.markedDamage(target.objectId)).toBe(3);
    }
  });
