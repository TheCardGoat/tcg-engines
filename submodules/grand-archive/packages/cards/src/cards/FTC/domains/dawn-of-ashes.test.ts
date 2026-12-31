import { advanceToPhase, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { dawnOfAshes } from "./dawn-of-ashes.ts";
import { it, expect } from "vitest";

/** @covers 4coy34bro8-a1 */
/** @covers 4coy34bro8-a2 */
for (const kind of ["empty", "norm", "water"])
  it(`reveals a memory card and sacrifices only on a non-Norm reveal, memory=${kind}`, () => {
    const { game, p, object } = cardScenario(dawnOfAshes, {
      zones: {
        field: [dawnOfAshes],
        memory: kind === "empty" ? [] : [kind === "norm" ? woodlandSquirrels : giantTortoise],
        "main-deck": copies(2),
      },
      opponent: { "main-deck": copies(2) },
    });
    const source = p.card(dawnOfAshes),
      revealed = p.zone("memory")[0];
    advanceToPhase(game, p.id, "recollection", game.state.turn.number);
    passEffectsStack(game);
    if (revealed)
      expect(game.state.eventHistory).toContainEqual(
        expect.objectContaining({ type: "card-revealed", objectId: revealed.objectId }),
      );
    expect(object(source).zone).toBe(kind === "water" ? "graveyard" : "field");
  });
for (const foreign of [true, false])
  it(`charges non-Norm activations on either side, opposing source=${foreign}`, () => {
    const { game, p, object, activateFor } = cardScenario(dawnOfAshes, {
      reserve: 6,
      zones: { field: foreign ? [] : [dawnOfAshes], hand: [woodlandSquirrels, giantTortoise] },
      opponent: { field: foreign ? [dawnOfAshes] : [] },
    });
    activateFor(p.cards(woodlandSquirrels, { zone: "hand" })[0]!, 0);
    passEffectsStack(game);
    activateFor(giantTortoise, 5);
    passEffectsStack(game);
    expect(object(p.card(giantTortoise)).zone).toBe("field");
  });
