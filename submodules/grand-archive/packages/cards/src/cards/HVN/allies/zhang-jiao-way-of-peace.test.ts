import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { reorderGlimpse } from "../../../testing/glimpse-play.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { zhangJiaoWayOfPeace } from "./zhang-jiao-way-of-peace.ts";
import { it, expect } from "vitest";

/** @covers el7cwdzin7-a1 */
for (const memory of [0, 1, 3, 4, 6, 7, 9])
  it(`counts memory on resolution and applies only its one matching branch, memory=${memory}`, () => {
    const setup = entryConditionResponse("wound", {
      kind: "deal-damage",
      recipient: { kind: "champion", player: "controller" },
      source: { kind: "source" },
      amount: 5,
    });
    const empty = entryConditionResponse("remove-payments", {
      kind: "discard",
      player: "controller",
      selection: {
        id: "payments",
        kind: "choice",
        declared: "resolution",
        chooser: "controller",
        count: { kind: "exactly", amount: Math.max(0, 3 - memory) },
        method: "random",
        candidates: {
          kind: "card",
          player: "controller",
          zones: ["memory"],
          relationship: "zone-of",
        },
      },
    });
    const { game, p, q, object, pay } = cardScenario(zhangJiaoWayOfPeace, {
      reserve: 3,
      randomSeed: 450,
      zones: {
        hand: [setup, zhangJiaoWayOfPeace, empty],
        memory: copies(Math.max(0, memory - 3)),
        "main-deck": copies(6),
      },
      opponent: { memory: copies(2) },
    });
    const hero = p.zone("field")[0]!,
      deck = p.zone("main-deck");
    p.activate(setup);
    passEffectsStack(game);
    p.activate(zhangJiaoWayOfPeace, { reservePayment: pay(3) });
    p.pass();
    q.pass();
    if (memory < 3) {
      p.activate(empty);
      p.pass();
      q.pass();
    }
    expect(p.zone("memory")).toHaveLength(memory);
    const hand = p.zone("hand");
    passEffectsStack(game);
    const expected =
      memory >= 4 && memory <= 6
        ? reorderGlimpse(game, p.id, 4)
        : memory === 0
          ? deck.slice(2)
          : deck;
    expect(game.state.decision).toBeNull();
    expect(object(hero).damage).toBe(memory >= 1 && memory <= 3 ? 1 : 5);
    expect(p.zone("main-deck")).toEqual(expected);
    expect(p.zone("hand")).toHaveLength(hand.length + (memory === 0 ? 2 : 0));
    expect(q.zone("memory")).toHaveLength(memory >= 7 ? 1 : 2);
    expect(q.zone("graveyard")).toHaveLength(Number(memory >= 7));
  });
