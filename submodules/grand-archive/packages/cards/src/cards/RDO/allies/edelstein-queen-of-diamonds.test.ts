import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { foundPower } from "../actions/found-power.ts";
import { nascentBlast } from "../../P24/actions/nascent-blast.ts";
import { sparkAlight } from "../../DOA/actions/spark-alight.ts";
import { twoOfSpades } from "../../DTR/allies/two-of-spades.ts";
import { tableStraight } from "../actions/table-straight.ts";
import { diamondInTheRough } from "../actions/diamond-in-the-rough.ts";
import { boltOfDiamonds } from "../../SP4/actions/bolt-of-diamonds.ts";
import { edelsteinQueenOfDiamonds } from "./edelstein-queen-of-diamonds.ts";
import { it, expect } from "vitest";

/** @covers AxHzxEHBHZ-a1 */
/** @covers AxHzxEHBHZ-a2 */
/** @covers AxHzxEHBHZ-a3 */
for (const amount of [0, 3, 4, 5])
  it(`pays ten reserve or banishes Suited Spells totaling ten, then recovers and gains power per Empower, cards=${amount}`, () => {
    const { game, p, q, object, stat, pay } = cardScenario(edelsteinQueenOfDiamonds, {
      reserve: 14,
      zones: {
        hand: [edelsteinQueenOfDiamonds, nascentBlast, foundPower],
        graveyard: [
          ...copies(5, boltOfDiamonds),
          diamondInTheRough,
          diamondInTheRough,
          tableStraight,
          tableStraight,
          twoOfSpades,
          sparkAlight,
        ],
        "main-deck": copies(5),
      },
      opponent: { graveyard: [boltOfDiamonds], "main-deck": copies(4) },
    });
    const hero = p.zone("field")[0]!,
      queen = p.card(edelsteinQueenOfDiamonds),
      two = p.cards(boltOfDiamonds),
      three = p.cards(tableStraight),
      four = p.cards(diamondInTheRough);
    p.activate(nascentBlast, { targets: { "target-1": [hero.objectId] }, reservePayment: pay(3) });
    passEffectsStack(game);
    expect(object(hero).damage).toBe(3);
    const cast = (cards: typeof two, extra = 0) =>
      p.activate(queen, {
        costOptionIndex: 1,
        costSelections: [cards.map((c) => c.objectId)],
        reservePayment: pay(extra),
      });
    const before = game.state;
    for (const invalid of [
      [...four],
      [...four, three[0]!],
      [...three, three[0]!],
      [...four, two[0]!, two[1]!],
      [...four, p.card(twoOfSpades)],
      [...four, p.card(sparkAlight)],
      [...four, q.card(boltOfDiamonds)],
      [four[0]!, four[0]!, two[0]!],
    ]) {
      expect(() => cast(invalid)).toThrow();
    }
    expect(() => cast([...four, two[0]!], 1)).toThrow();
    expect(() => p.activate(queen, { reservePayment: pay(9) })).toThrow();
    expect(game.state).toEqual(before);
    const selected =
      amount === 5
        ? two
        : amount === 4
          ? [...three, ...two.slice(0, 2)]
          : amount === 3
            ? [...four, two[0]!]
            : [];
    if (amount) cast(selected);
    else p.activate(queen, { reservePayment: pay(10) });
    expect(p.zone("memory")).toHaveLength(amount ? 3 : 13);
    expect(new Set(p.zone("banishment"))).toEqual(new Set(selected));
    expect(game.state.players[p.id]!.states.empower ?? 0).toBe(0);
    passEffectsStack(game);
    expect(object(hero).damage).toBe(0);
    expect(stat(queen, "power")).toBe(5);
    expect(game.state.players[p.id]!.states.empower).toBe(4);
    p.activate(foundPower, { reservePayment: pay(1) });
    passEffectsStack(game);
    expect(game.state.players[p.id]!.states.empower).toBe(7);
    expect(stat(queen, "power")).toBe(8);
    advanceToMain(game, q.id);
    expect(stat(queen, "power")).toBe(1);
    expect(game.state.players[p.id]!.states.empower ?? 0).toBe(0);
  });
