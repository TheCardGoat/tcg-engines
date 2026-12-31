import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { astralShard } from "../../DTR/tokens/astral-shard.ts";
import { starbirth } from "./starbirth.ts";
import { it, expect } from "vitest";

/** @covers qxu89i1mrk-a1 */
for (const count of [1, 4])
  it(`draws the top card to memory before summoning an Astral Shard, deck=${count}`, () => {
    const { game, p, q, object, activateFor } = cardScenario(starbirth, {
      reserve: 2,
      zones: { hand: [starbirth], "main-deck": copies(count) },
      definitions: [astralShard],
    });
    const top = p.zone("main-deck")[0]!;
    activateFor(starbirth, 1);
    passEffectsStack(game);
    const token = p.card(astralShard, { zone: "field" });
    expect(object(token)).toMatchObject({ controllerId: p.id, isToken: true });
    expect(q.zone("field")).toHaveLength(1);
    expect(object(top).zone).toBe("memory");
    const events = game.state.eventHistory;
    const draw = events.findIndex(
      (e) => e.type === "object-moved" && e.objectId === top.objectId && e.to === "memory",
    );
    expect(draw).toBeGreaterThanOrEqual(0);
    expect(events.findIndex((e) => e.type === "tokens-summoned")).toBeGreaterThan(draw);
  });
