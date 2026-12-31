import {
  answerDecision,
  currentDecision,
  advanceToMain,
  passEffectsStack,
} from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { dwarfStarsGlow } from "../../RDO/actions/dwarf-stars-glow.ts";
import { astralShard } from "../../DTR/tokens/astral-shard.ts";
import { describe, it, expect } from "vitest";
import { proveClassBonusActivationDiscount } from "../../../testing/class-bonus-activation-discount.ts";
import { stargazersPortent } from "./stargazers-portent.ts";

/** @covers btjuxztaug-a1 */
describe("Stargazer's Portent — Class Bonus activation discount", () => {
  proveClassBonusActivationDiscount({ card: stargazersPortent, discount: 1 });
});

/** @covers btjuxztaug-a2 */
for (const branch of ["redirect", "same", "expired", "ordinary first"])
  it(`copies only the next Starcall this turn and preserves the original target, ${branch}`, () => {
    const { game, p, q, object, activateFor, pay } = cardScenario(stargazersPortent, {
      reserve: 10,
      zones: {
        hand: [stargazersPortent, dwarfStarsGlow],
        field: [astralShard, astralShard],
        "main-deck": copies(8, dwarfStarsGlow),
      },
      opponent: { "main-deck": copies(6) },
    });
    const hero = p.zone("field")[0]!,
      foe = q.zone("field")[0]!;
    activateFor(stargazersPortent, 3);
    passEffectsStack(game);
    if (branch === "expired") advanceToMain(game, p.id, game.state.turn.number);
    if (branch === "ordinary first") {
      p.activate(dwarfStarsGlow, {
        reservePayment: pay(2),
        targets: { "target-1": [foe.objectId] },
      });
      passEffectsStack(game);
      expect(object(foe).damage).toBe(2);
      expect(game.state.delayedTriggers).toHaveLength(1);
    }
    for (const i of [0, 1]) {
      const n = p.zone("memory").length;
      const shard = p.cards(astralShard, { zone: "field" })[0]!;
      p.activateAbility(shard, "eP07Xxscuq-a1");
      passEffectsStack(game);
      const d = currentDecision(game);
      if (d?.kind !== "resolve-glimpse") throw new Error("Missing Glimpse");
      answerDecision(game, d.kind, {
        kind: "starcall",
        cardId: d.cardIds[0]!,
        bottom: d.cardIds.slice(1),
        reservePayment: pay(1),
        targets: { "target-1": [foe.objectId] },
      });
      passEffectsStack(game);
      if (!i && branch !== "expired") {
        answerDecision(game, "resolve-optional-effect", branch === "redirect");
        if (branch === "redirect") {
          const choose = (objectId: string) =>
            answerDecision(game, "retarget-stack-item", { targets: { "target-1": [objectId] } });
          expect(() => choose(shard.objectId)).toThrow();
          choose(hero.objectId);
        }
        passEffectsStack(game);
      }
      expect(currentDecision(game)).toBeFalsy();
      expect(p.zone("memory")).toHaveLength(n + 2);
      expect(game.state.delayedTriggers).toHaveLength(0);
      expect(object(hero).damage).toBe(branch === "redirect" ? 2 : 0);
      expect(object(foe).damage).toBe(
        (i + 1) * 2 + (branch === "ordinary first" ? 4 : branch === "same" ? 2 : 0),
      );
    }
  });
