import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { martialGuard } from "../../P24/actions/martial-guard.ts";
import { imperialRecruit } from "../../P24/allies/imperial-recruit.ts";
import { liturgyOfCorruption } from "./liturgy-of-corruption.ts";
import { it, expect } from "vitest";

/** @covers BZMKfFZ22T-a1 */
for (const fostered of [true, false])
  it(`checks Foster for two more buffs and six unpreventable damage, fostered=${fostered}`, () => {
    const { p, q, game, object, pay } = cardScenario(liturgyOfCorruption, {
      reserve: 4,
      zones: {
        field: [imperialRecruit],
        hand: [liturgyOfCorruption, martialGuard],
        "main-deck": copies(5),
      },
      opponent: { "main-deck": copies(5) },
    });
    const hero = p.zone("field")[0]!,
      ally = p.card(imperialRecruit);
    if (fostered) advanceToMain(game, p.id, game.state.turn.number);
    p.activate(martialGuard, { reservePayment: pay(2), targets: { "target-1": [hero.objectId] } });
    passEffectsStack(game);
    const play = (card: typeof ally) =>
      p.activate(liturgyOfCorruption, {
        reservePayment: pay(2),
        targets: { "target-1": [card.objectId] },
      });
    expect(() => play(hero)).toThrow();
    play(ally);
    passEffectsStack(game);
    expect(object(ally).counters.buff).toBe(fostered ? 3 : 1);
    expect(object(hero).damage).toBe(fostered ? 6 : 0);
    expect(object(q.zone("field")[0]!).damage).toBe(0);
  });
