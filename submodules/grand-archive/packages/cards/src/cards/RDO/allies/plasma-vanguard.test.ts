import { damageScenario } from "../../../testing/damage-scenario.ts";
import { copies } from "../../../testing/card-scenario.ts";
import { expect, it } from "vitest";
import { plasmaVanguard } from "./plasma-vanguard.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { startDamageThresholdFixture } from "../../../testing/damage-twenty-cost.ts";
import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { passEffectsStack, advanceToMain } from "../../../testing/decisions.ts";

const recover = entryConditionResponse("recover-one", {
  kind: "recover",
  player: "controller",
  amount: 1,
});
const damage = entryConditionResponse("damage-one", {
  kind: "add-counter",
  subject: { kind: "champion", player: "controller" },
  counter: "damage",
  amount: 1,
});
/** @covers wAabqFjdM5-a3 */
for (const matching of [false, true])
  for (const initial of [0, 10, 11])
    for (const response of [undefined, recover, damage])
      it(`class=${matching}, damage=${initial}, pending response=${response?.slug ?? "none"}`, () => {
        const f = startDamageThresholdFixture(plasmaVanguard, matching, initial, [
          plasmaVanguard,
          woodlandSquirrels,
          woodlandSquirrels,
          woodlandSquirrels,
          ...(response ? [response] : []),
        ]);
        f.p.activate(plasmaVanguard, {
          reservePayment: f.p
            .cards(woodlandSquirrels, { zone: "hand" })
            .slice(0, 3)
            .map((c) => ({ kind: "card", cardId: c.objectId })),
        });
        f.p.pass();
        f.q.pass();
        const source = f.p.card(plasmaVanguard).objectId;
        expect(f.game.state.objects[source]!.zone).toBe("field");
        expect(f.game.state.objects[source]!.counters.buff ?? 0).toBe(0);
        expect(
          f.game.state.stack.filter(
            (item) => item.kind === "triggered-ability" && item.ability.id === "wAabqFjdM5-a3",
          ),
        ).toHaveLength(matching ? 1 : 0);
        if (response) {
          f.p.activate(response);
          f.p.pass();
          f.q.pass();
        }
        const finalDamage =
          response === recover
            ? Math.max(0, initial - 1)
            : response === damage
              ? initial + 1
              : initial;
        expect(f.game.state.objects[f.hero.objectId]!.damage).toBe(finalDamage);
        passEffectsStack(f.game);
        expect(f.game.state.objects[source]!.counters.buff ?? 0).toBe(
          matching && finalDamage <= 10 ? 3 : 0,
        );
        expect(f.game.state.objects[f.hero.objectId]!.counters.buff ?? 0).toBe(0);
      });

/** @covers wAabqFjdM5-a2 */
for (const damage of [24, 25, 26])
  it(`wakes the attacker in its own end phase only from 25 damage, damage=${damage}`, () => {
    const { p, q, game, object } = damageScenario(plasmaVanguard, damage, {
      zones: { field: [plasmaVanguard], "main-deck": copies(3) },
      opponent: { "main-deck": copies(3) },
    });
    const source = p.card(plasmaVanguard);
    p.declareAttack(source, q.zone("field")[0]!);
    game.resolveCombatWithoutRetaliation();
    expect(object(source).states.has("rested")).toBe(true);
    advanceToMain(game, q.id);
    expect(object(source).states.has("rested")).toBe(damage < 25);
  });
