import { herbs, gatheredHerbs } from "../../../testing/gather.ts";
import { reorderGlimpse } from "../../../testing/glimpse-play.ts";
import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { astralShard } from "../../DTR/tokens/astral-shard.ts";
import { stellarBloom } from "./stellar-bloom.ts";
import { it, expect } from "vitest";

/** @covers JFdxtCqdeg-a1 */
/** @covers JFdxtCqdeg-a2 */
for (const matching of [true, false])
  it(`gathers four from a valid starcall or a normal activation, matching=${matching}`, () => {
    const { game, p, pay } = cardScenario(stellarBloom, {
      matching,
      reserve: 3,
      definitions: herbs,
      zones: {
        hand: [stellarBloom],
        field: [astralShard],
        "main-deck": [stellarBloom, ...copies(5)],
      },
    });
    const [bloom, other, ...rest] = p.zone("main-deck");
    p.activateAbility(astralShard, "eP07Xxscuq-a1");
    passEffectsStack(game);
    const call = (amount: number) =>
      answerDecision(game, "resolve-glimpse", {
        kind: "starcall",
        cardId: bloom!.objectId,
        bottom: [other!.objectId],
        reservePayment: pay(amount),
      });
    for (const amount of [1, 3]) expect(() => call(amount)).toThrow();
    if (matching) {
      call(2);
      expect(p.zone("main-deck")).toEqual([...rest, other]);
    } else {
      expect(() => call(2)).toThrow();
      reorderGlimpse(game, p.id, 2);
      p.activate(p.card(stellarBloom, { zone: "hand" }), { reservePayment: pay(2) });
    }
    passEffectsStack(game);
    expect(p.zone("memory")).toHaveLength(2);
    gatheredHerbs(game, 4);
  });
