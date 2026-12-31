import { enableAllTestElements } from "../../../testing/class-bonus-test-champion.ts";
import { lineageTestChampion } from "../../../testing/champion-lineage.ts";
import {
  transferObjects,
  entryConditionResponse,
} from "../../../testing/entry-condition-response.ts";
import {
  answerDecision,
  currentDecision,
  advanceToMain,
  advanceToPhase,
  passEffectsStack,
} from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { revokerBell } from "../../PRD/items/revoker-bell.ts";
import { reclaim } from "../../DOA/actions/reclaim.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { aeneanScorchingComet } from "../../PRD/actions/aenean-scorching-comet.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { naiaDivinerOfFortunes } from "./naia-diviner-of-fortunes.ts";
import { it, expect } from "vitest";

/** @covers jdmthh88rx-a1 */
for (const branch of [
  "spell",
  "ally",
  "lose control",
  "regain",
  "leave",
  "rebanish",
  "new class",
  "off-class",
  "short",
  "empty",
])
  it(`selects only a revealed card and permits the Spell while Naia is controlled, ${branch}`, () => {
    const give = transferObjects("ALLY", "opponent"),
      take = transferObjects("ALLY", "controller"),
      next = enableAllTestElements(lineageTestChampion("Rai", 1));
    const restore = entryConditionResponse("return-banished-spell", {
      kind: "move",
      from: "banishment",
      destination: { zone: "graveyard" },
      subject: { kind: "each", collection: { zones: ["banishment"], player: "controller" } },
    });
    const deck =
      branch === "empty"
        ? []
        : branch === "short"
          ? [aeneanScorchingComet, giantTortoise]
          : [aeneanScorchingComet, giantTortoise, blitzMage, ...copies(9)];
    const { game, p, q, object, pay } = cardScenario(naiaDivinerOfFortunes, {
      matching: branch !== "off-class",
      name: "Rai",
      reserve: 6,
      zones: {
        hand: [naiaDivinerOfFortunes, give, take, reclaim, restore],
        field: [revokerBell],
        "main-deck": deck,
        "material-deck": [next],
      },
      opponent: { "main-deck": copies(5) },
    });
    const naia = p.card(naiaDivinerOfFortunes),
      foe = q.zone("field")[0]!,
      top = p.zone("main-deck"),
      revealed = branch === "off-class" ? [] : top.slice(0, 3);
    p.activate(naia, { reservePayment: pay(3) });
    passEffectsStack(game);
    expect(
      game.state.eventHistory.flatMap((e) =>
        e.type === "card-revealed" && e.from === "main-deck" ? [e.objectId] : [],
      ),
    ).toEqual(revealed.map((r) => r.objectId));
    if (!revealed.length) {
      expect(currentDecision(game)).toBeFalsy();
      expect(p.zone("main-deck")).toEqual(top);
      return;
    }
    const chosen = revealed[branch === "ally" ? 1 : 0]!;
    for (const wrong of [
      [],
      [naia.objectId],
      revealed.map((r) => r.objectId),
      ...(top[3] ? [[top[3].objectId]] : []),
    ])
      expect(() => answerDecision(game, "resolve-effect-choice", wrong)).toThrow();
    answerDecision(game, "resolve-effect-choice", [chosen.objectId]);
    passEffectsStack(game);
    expect(p.zone("main-deck")).toEqual(top.slice(3));
    for (const card of revealed)
      expect(object(card).zone).toBe(card === chosen ? "banishment" : "graveyard");
    const cast = () =>
      p.activate(chosen, { reservePayment: pay(2), targets: { "target-1": [foe.objectId] } });
    if (branch === "ally") {
      expect(() => p.activate(chosen, { reservePayment: pay(4) })).toThrow();
      return;
    }
    if (branch === "leave") {
      p.activate(reclaim, { targets: { "target-1": [naia.objectId] }, reservePayment: pay(2) });
      passEffectsStack(game);
    }
    if (branch === "rebanish") {
      const stay = object(chosen).incarnation;
      p.activate(restore);
      passEffectsStack(game);
      expect(object(chosen).zone).toBe("graveyard");
      p.activateAbility(p.card(revokerBell), "YGNgrHBAh2-a2", {
        targets: { "target-card": [chosen.objectId] },
      });
      passEffectsStack(game);
      expect(object(chosen).zone).toBe("banishment");
      expect(object(chosen).incarnation).toBeGreaterThan(stay);
    }
    if (branch === "lose control" || branch === "regain") {
      p.activate(give);
      passEffectsStack(game);
      expect(() => cast()).toThrow();
      if (branch === "regain") {
        p.activate(take);
        passEffectsStack(game);
      }
    }
    if (branch === "new class") {
      advanceToPhase(game, p.id, "materialize");
      p.materialize(next);
      advanceToMain(game, p.id);
      expect(object(p.zone("field")[0]!).activeDefinitionId).toBe(next.canonicalId);
    }
    const allowed = !["leave", "lose control", "rebanish"].includes(branch);
    expect(
      p
        .legalCommands()
        .some(({ command: c }) => c.move === "activate-card" && c.cardId === chosen.objectId),
    ).toBe(allowed);
    if (!allowed) {
      expect(() => cast()).toThrow();
      return;
    }
    cast();
    passEffectsStack(game);
    expect(object(foe).damage).toBe(2);
    expect(object(chosen).zone).toBe("graveyard");
  });
