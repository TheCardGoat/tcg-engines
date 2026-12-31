import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { inflamedBladehand } from "./inflamed-bladehand.ts";
import { it, expect } from "vitest";

/** @covers zzH1XYFSP7-a1 */
for (const matching of [true, false])
  it(`checks the champion separately from ally attacks and expires at cleanup, class=${matching}`, () => {
    const wake = entryConditionResponse("wake", {
      kind: "wake",
      subject: { kind: "champion", player: "controller" },
    });
    const { p, q, game, stat } = cardScenario(inflamedBladehand, {
      matching,
      zones: {
        field: [inflamedBladehand, trainingSword, giantTortoise],
        hand: [wake],
        "main-deck": copies(5),
      },
      opponent: { field: [trainingSword], "main-deck": copies(4) },
    });
    const ally = p.card(inflamedBladehand),
      hero = p.zone("field")[0]!,
      foe = q.zone("field")[0]!;
    p.declareAttack(p.card(giantTortoise), foe);
    game.resolveCombatWithoutRetaliation();
    expect(stat(ally, "power")).toBe(2);
    for (let n = 1; n <= 2; n++) {
      p.declareAttack(hero, foe, { weaponIds: [p.card(trainingSword).objectId] });
      game.resolveCombatWithoutRetaliation();
      expect(stat(ally, "power")).toBe(matching ? 2 + n * 2 : 2);
      if (n === 1) {
        p.activate(wake);
        passEffectsStack(game);
      }
    }
    advanceToMain(game, q.id);
    expect(stat(ally, "power")).toBe(2);
    q.declareAttack(foe, hero, { weaponIds: [q.card(trainingSword).objectId] });
    game.resolveCombatWithoutRetaliation();
    expect(stat(ally, "power")).toBe(2);
  });
