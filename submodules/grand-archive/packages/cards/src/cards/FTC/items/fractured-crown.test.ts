import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { grayWolf } from "../../DOA/allies/gray-wolf.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { harvesterMkIi } from "../../MRC/allies/harvester-mk-ii.ts";
import { describe, it, expect } from "vitest";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { proveIntrinsicLink } from "../../../testing/intrinsic-link.ts";
import { fracturedCrown } from "./fractured-crown.ts";

/** @covers suo6gb0op3-a1 */
describe("Fractured Crown — Link", () => {
  proveIntrinsicLink({
    card: fracturedCrown,
    host: "champion",
    invalidHost: giantTortoise,
  });
});

/** @covers suo6gb0op3-a2 */
for (const matching of [true, false])
  it(`counts copies with the Unique supertype and buffs the linked champion's first attack each turn, matching=${matching}`, () => {
    const wake = entryConditionResponse("crown-awaken", {
      kind: "wake",
      subject: { kind: "champion", player: "controller" },
    });
    const { game, p, q, object, stat } = cardScenario(fracturedCrown, {
      phase: "materialize",
      matching,
      zones: {
        "material-deck": [fracturedCrown],
        field: [trainingSword, trainingSword, giantTortoise],
        graveyard: [harvesterMkIi, harvesterMkIi, blitzMage, grayWolf],
        hand: [wake],
        "main-deck": copies(4),
      },
      opponent: { graveyard: [harvesterMkIi], "main-deck": copies(4) },
    });
    const hero = p.zone("field")[0]!,
      foe = q.zone("field")[0]!,
      swords = p.cards(trainingSword);
    const base = stat(hero, "life")!;
    p.materialize(fracturedCrown, { targets: { "intrinsic-link-target": [hero.objectId] } });
    passEffectsStack(game);
    advanceToMain(game, p.id);
    expect(stat(hero, "life")).toBe(base + (matching ? 4 : 0));
    const swing = (index: number) => {
      p.declareAttack(hero, foe, { weaponIds: [swords[index]!.objectId] });
      game.resolveCombatWithoutRetaliation();
    };
    p.declareAttack(p.card(giantTortoise), foe);
    game.resolveCombatWithoutRetaliation();
    expect(object(foe).damage).toBe(1);
    swing(0);
    expect(object(foe).damage).toBe(4);
    p.activate(wake);
    passEffectsStack(game);
    swing(0);
    expect(object(foe).damage).toBe(5);
    advanceToMain(game, p.id, game.state.turn.number);
    swing(1);
    expect(object(foe).damage).toBe(8);
  });
