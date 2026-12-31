import { claimedFromBeyond } from "../../PTM/actions/claimed-from-beyond.ts";
import { emeraldPistol } from "../../MRC/weapons/emerald-pistol.ts";
import { describe, it, expect } from "vitest";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { proveIntrinsicLink } from "../../../testing/intrinsic-link.ts";
import { flametechBladecore } from "./flametech-bladecore.ts";
import { breakApart } from "../../P26/actions/break-apart.ts";
import { scarsOfOld } from "../../PRD/actions/scars-of-old.ts";
import { sparkAlight } from "../../DOA/actions/spark-alight.ts";
import { cardScenario, resumeScenario } from "../../../testing/card-scenario.ts";
import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";

/** @covers aAJliPQT3F-a1 */
describe("FlameTech BladeCore — Link", () => {
  proveIntrinsicLink({
    card: flametechBladecore,
    host: trainingSword,
    invalidHost: giantTortoise,
  });
});

function linkedSword(name: string) {
  const { game, p, q, object, stat, pay } = cardScenario(flametechBladecore, {
    name,
    reserve: 9,
    zones: {
      field: [trainingSword],
      hand: [flametechBladecore, breakApart, scarsOfOld, sparkAlight, claimedFromBeyond],
      banishment: [emeraldPistol],
      "main-deck": [giantTortoise],
    },
    opponent: { field: [trainingSword] },
  });
  const sword = p.card(trainingSword),
    core = p.card(flametechBladecore);
  expect(stat(sword, "power")).toBe(1);
  p.activate(core, {
    targets: { "intrinsic-link-target": [sword.objectId] },
    reservePayment: pay(2),
  });
  passEffectsStack(game);
  expect(object(core).hostId).toBe(sword.objectId);
  expect(stat(sword, "power")).toBe(3);
  expect(stat(q.card(trainingSword), "power")).toBe(1);
  return { game, p, q, object, stat, pay, core, sword };
}

/** @covers aAJliPQT3F-a2 */
/** @covers aAJliPQT3F-a3 */
for (const name of ["Lorraine", "Silvie"]) {
  for (const fire of [true, false]) {
    it(`${name} gains durability only for a fire discard on the linked sword, fire=${fire}`, () => {
      const { game, p, q, object, pay, sword } = linkedSword(name);
      p.activate(scarsOfOld, { reservePayment: pay(2) });
      passEffectsStack(game);
      expect(object(sword).counters.durability).toBe(2);
      answerDecision(game, "resolve-effect-choice", [
        p.card(fire ? sparkAlight : giantTortoise).objectId,
      ]);
      expect(object(sword).counters.durability).toBe(2);
      passEffectsStack(game);
      expect(object(sword).counters.durability).toBe(fire ? 3 : 2);
      expect(object(q.card(trainingSword)).counters.durability).toBe(2);
    });
  }
  for (const first of name === "Lorraine" ? ["shield", "regalia"] : ["regalia"]) {
    it(`${name} protects the weapon only with the lineage bonus, ${first} first`, () => {
      const { game, p, pay, sword, core } = linkedSword(name);
      p.activate(breakApart, { reservePayment: pay(5), targets: { "target-1": [sword.objectId] } });
      passEffectsStack(game);
      const restored = resumeScenario(game);
      if (name === "Lorraine") {
        const decision = restored.game.state.decision;
        if (decision?.kind !== "choose-replacement")
          throw new Error("Expected Link Shield and Regalia");
        expect(decision.playerId).toBe(p.id);
        const choice = decision.candidateIds.find((id) =>
          id.startsWith(first === "shield" ? "game:link-shield:" : "game:regalia-"),
        );
        expect(choice).toBeDefined();
        answerDecision(restored.game, decision.kind, choice);
        passEffectsStack(restored.game);
      }
      expect(restored.game.state.decision).toBeNull();
      expect(restored.object(sword).zone).toBe(name === "Lorraine" ? "field" : "banishment");
      expect(restored.object(core).zone).toBe("graveyard");
      if (name === "Lorraine") expect(restored.stat(sword, "power")).toBe(1);
    });
  }
}

it("does not replace a direct banish with shield destruction", () => {
  const { game, p, object, pay, sword, core } = linkedSword("Lorraine");
  p.activate(claimedFromBeyond, {
    reservePayment: pay(3),
    targets: { "target-1": [sword.objectId] },
  });
  passEffectsStack(game);
  expect(game.state.decision).toBeNull();
  expect(object(sword).zone).toBe("banishment");
  // The host left the field, so Link independently destroys its attachment.
  expect(object(core).zone).toBe("graveyard");
});
