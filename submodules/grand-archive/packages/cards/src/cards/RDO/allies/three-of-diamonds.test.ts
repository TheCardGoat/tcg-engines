import { cardistryScenario } from "../../../testing/cardistry-scenario.ts";
import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { describe, it, expect } from "vitest";
import { threeOfDiamonds } from "./three-of-diamonds.ts";
import { proveRetortCard } from "../../../testing/retort-card.ts";

/** @covers IZ2IiPsxe9-a1 */
describe("threeOfDiamonds Retort", () => proveRetortCard(threeOfDiamonds, 3));

/** @covers IZ2IiPsxe9-a2 */
for (const n of [0, 2])
  it(`chooses card ${n + 1} from the top three and orders the remainder`, () => {
    const { game, p, activate, used } = cardistryScenario(threeOfDiamonds, "IZ2IiPsxe9-a2", 3);
    const deck = p.zone("main-deck"),
      looked = deck.slice(0, 3),
      chosen = looked[n]!,
      rest = looked.filter((c) => c !== chosen).reverse();
    activate();
    const choose = (ids: readonly string[]) => answerDecision(game, "resolve-effect-choice", ids);
    expect(() => choose([deck[3]!.objectId])).toThrow();
    choose([chosen.objectId]);
    passEffectsStack(game);
    expect(p.zone("graveyard")).toEqual([chosen]);
    expect(() => choose([chosen.objectId])).toThrow();
    choose(rest.map((c) => c.objectId));
    passEffectsStack(game);
    expect(p.zone("main-deck")).toEqual([...rest, ...deck.slice(3)]);
    used();
  });
