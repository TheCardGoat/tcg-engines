import { lineageTestChampion } from "../../../testing/champion-lineage.ts";
import { advanceToMain, advanceToPhase, passEffectsStack } from "../../../testing/decisions.ts";
import { copies } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { describe, it, expect } from "vitest";
import { tasershot } from "./tasershot.ts";
import { proveLoadBullet, gunScenario } from "../../../testing/load-bullet.ts";

/** @covers 4x7e22tk3i-a2 */
describe("tasershot — load into an unloaded Gun", () => {
  proveLoadBullet({ card: tasershot, abilityId: "4x7e22tk3i-a2", reserveCost: 0 });
});

/** @covers 4x7e22tk3i-a3 */
for (const branch of ["trigger", "expired", "ally", "no class"])
  it(`deals four on the hit champion's next level-up before the controller's turn, ${branch}`, () => {
    const next = lineageTestChampion("Other", 1);
    const { q, game, foe, attack, object } = gunScenario(tasershot, tasershot, "4x7e22tk3i-a2", {
      matching: branch !== "no class",
      zones: { "main-deck": copies(5) },
      opponent: {
        field: [giantTortoise],
        hand: [giantTortoise, ...copies(4)],
        memory: copies(1),
        "material-deck": [next],
        "main-deck": copies(6),
      },
    });
    attack(branch === "ally" ? q.card(giantTortoise, { zone: "field" }) : foe);
    game.resolveCombatWithoutRetaliation();
    const damage = branch === "ally" ? 0 : 2;
    expect(object(foe).damage).toBe(damage);
    advanceToPhase(game, q.id, "materialize");
    if (branch === "expired") {
      advanceToMain(game, q.id);
      q.activate(q.card(giantTortoise, { zone: "hand" }), {
        reservePayment: q
          .zone("hand")
          .filter((c) => c.objectId !== q.card(giantTortoise, { zone: "hand" }).objectId)
          .slice(0, 4)
          .map((c) => ({ kind: "card" as const, cardId: c.objectId })),
      });
      passEffectsStack(game);
      advanceToPhase(game, q.id, "materialize", game.state.turn.number);
    }
    q.materialize(next);
    passEffectsStack(game);
    expect(object(foe).activeDefinitionId).toBe(next.canonicalId);
    expect(object(foe).damage).toBe(damage + (branch === "trigger" ? 4 : 0));
  });
