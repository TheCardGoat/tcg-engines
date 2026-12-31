import { lineageTestChampion } from "../../../testing/champion-lineage.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { astralSeal } from "../../P26/actions/astral-seal.ts";
import {
  advanceToMain,
  passEffectsStack,
  declareResolvedAttack,
} from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { marchOn } from "../../SP4/attacks/march-on.ts";
import { goldenRook } from "../allies/golden-rook.ts";
import { goldenKnight } from "../allies/golden-knight.ts";
import { fieldOfRanksAndFiles } from "./field-of-ranks-and-files.ts";
import { it, expect } from "vitest";

/** @covers W0WfIEDs3n-a1 */
/** @covers W0WfIEDs3n-a2 */
it("boosts only the first entering Chessman and the first Command in each of two turns", () => {
  const { game, p, q, object, pay, stat } = cardScenario(fieldOfRanksAndFiles, {
    reserve: 16,
    firstPlayer: "playerTwo",
    opponentChampion: lineageTestChampion("Other", 0),
    zones: {
      field: [fieldOfRanksAndFiles, ...copies(2, goldenKnight)],
      hand: [...copies(4, goldenRook), ...copies(4, marchOn)],
      "main-deck": copies(3),
    },
    opponent: { "main-deck": copies(3) },
  });
  const hero = q.zone("field")[0]!,
    knights = p.cards(goldenKnight);
  advanceToMain(game, p.id);
  for (let turn = 0; turn < 2; turn++) {
    if (turn) {
      advanceToMain(game, p.id, game.state.turn.number);
      for (const rook of p.cards(goldenRook, { zone: "field" }))
        expect(stat(rook, "power")).toBe(1);
    }
    for (let i = 0; i < 2; i++) {
      const rook = p.cards(goldenRook, { zone: "hand" })[0]!;
      p.activate(rook, { reservePayment: pay(3) });
      passEffectsStack(game);
      expect(stat(rook, "power")).toBe(i === 0 ? 3 : 1);
    }
    for (let i = 0; i < 2; i++) {
      const knight = knights[i]!,
        before = object(hero).damage;
      p.activate(p.cards(marchOn, { zone: "hand" })[0]!, {
        reservePayment: pay(1),
        attackAttackerId: knight.objectId,
      });
      passEffectsStack(game);
      declareResolvedAttack(game, knight.objectId, hero.objectId, "command a Knight");
      game.resolveCombatWithoutRetaliation();
      expect(object(hero).damage - before).toBe(i === 0 ? 5 : 3);
    }
  }
});

it("counts a negated Command as the first activation even though it never enters intent", () => {
  const { game, p, q, object, pay } = cardScenario(fieldOfRanksAndFiles, {
    reserve: 2,
    zones: { field: [fieldOfRanksAndFiles, ...copies(2, goldenKnight)], hand: copies(2, marchOn) },
    opponent: { hand: [astralSeal, ...copies(3)] },
  });
  const [first, second] = p.cards(goldenKnight),
    foe = q.zone("field")[0]!,
    commands = p.cards(marchOn);
  p.activate(commands[0]!, { attackAttackerId: first!.objectId, reservePayment: pay(1) });
  p.pass();
  q.activate(astralSeal, {
    targets: { "target-stack-item": [game.state.stack[0]!.id] },
    reservePayment: q
      .cards(woodlandSquirrels)
      .map((c) => ({ kind: "card" as const, cardId: c.objectId })),
  });
  passEffectsStack(game);
  expect(object(commands[0]!).zone).toBe("banishment");
  p.activate(commands[1]!, { attackAttackerId: second!.objectId, reservePayment: pay(1) });
  passEffectsStack(game);
  declareResolvedAttack(game, second!.objectId, foe.objectId, "resolve the second Command");
  game.resolveCombatWithoutRetaliation();
  expect(object(foe).damage).toBe(3);
});
