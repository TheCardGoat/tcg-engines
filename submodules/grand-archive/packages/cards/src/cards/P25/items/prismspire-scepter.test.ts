import { announceTrigger } from "../../../testing/announce-trigger.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { describe, it, expect } from "vitest";
import { prismspireScepter } from "./prismspire-scepter.ts";
import { proveBanishItemDraw } from "../../../testing/banish-item-draw.ts";

/** @covers mgesApvmwS-a2 */
describe("prismspireScepter — banish to draw", () => {
  proveBanishItemDraw({
    card: prismspireScepter,
    abilityId: "mgesApvmwS-a2",
    cost: 3,
    destination: "memory",
  });
});

/** @covers mgesApvmwS-a1 */
for (const merlin of [false, true])
  it(`puts sheen on an opposing champion as a Spell, Merlin=${merlin}`, () => {
    const { game, p, q, object } = cardScenario(prismspireScepter, {
      name: merlin ? "Merlin" : "Other",
      phase: "materialize",
      zones: { "material-deck": [prismspireScepter] },
      opponent: { field: [giantTortoise] },
    });
    const target = q.zone("field")[0]!;
    p.materialize(prismspireScepter);
    passEffectsStack(game);
    if (merlin) {
      announceTrigger(game, [target], [[p.zone("field")[0]!], [q.card(giantTortoise)]]);
      expect(object(target).counters["named:sheen"] ?? 0).toBe(0);
      passEffectsStack(game);
    }
    expect(game.state.decision).toBeNull();
    expect(object(target).counters["named:sheen"] ?? 0).toBe(merlin ? 2 : 0);
  });
