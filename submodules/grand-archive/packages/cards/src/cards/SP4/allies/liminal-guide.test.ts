import { resolveEntryTop } from "../../../testing/imbued-entry.ts";
import { enableAllTestElements } from "../../../testing/class-bonus-test-champion.ts";
import { lineageTestChampion } from "../../../testing/champion-lineage.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { revokerBell } from "../../PRD/items/revoker-bell.ts";
import { reclaim } from "../../DOA/actions/reclaim.ts";
import { liminalGuide } from "./liminal-guide.ts";
import { it, expect } from "vitest";

/** @covers 0xayo7mk1w-a1 */
for (const branch of ["returned", "removed", "opponent", "hand", "field", "banishment"])
  it(`returns only from the graveyard on our own level-up, ${branch}`, () => {
    const next = enableAllTestElements(lineageTestChampion("Rai", 1));
    const other = branch === "opponent";
    const { game, p, q, object, pay } = cardScenario(liminalGuide, {
      name: "Rai",
      phase: "materialize",
      firstPlayer: other ? "playerTwo" : "playerOne",
      reserve: 2,
      zones: {
        field: [revokerBell, ...(branch === "field" ? [liminalGuide] : [])],
        hand: [reclaim, ...(branch === "hand" ? [liminalGuide] : [])],
        graveyard: ["returned", "removed", "opponent"].includes(branch) ? [liminalGuide] : [],
        banishment: branch === "banishment" ? [liminalGuide] : [],
        memory: copies(1),
        "material-deck": [next],
        "main-deck": copies(6),
      },
      opponent: { memory: copies(1), "material-deck": [next] },
    });
    const guide = p.card(liminalGuide),
      top = p.zone("main-deck")[0]!,
      original = object(guide).zone;
    (other ? q : p).materialize(next);
    resolveEntryTop(game);
    const trigger = game.state.stack.some(
      (s) => s.kind === "triggered-ability" && s.ability.id === "0xayo7mk1w-a1",
    );
    expect(trigger).toBe(!other && original === "graveyard");
    if (branch === "removed")
      p.activateAbility(p.card(revokerBell), "YGNgrHBAh2-a2", {
        targets: { "target-card": [guide.objectId] },
      });
    passEffectsStack(game);
    expect(object(guide).zone).toBe(
      branch === "removed" ? "banishment" : branch === "returned" ? "field" : original,
    );
    expect(object(top).zone).toBe(branch === "returned" ? "hand" : "main-deck");
    if (branch === "returned") {
      expect(object(guide).states.has("ephemeral")).toBe(true);
      advanceToMain(game, p.id);
      p.activate(reclaim, { targets: { "target-1": [guide.objectId] }, reservePayment: pay(2) });
      passEffectsStack(game);
      expect(object(guide).zone).toBe("banishment");
    }
  });
