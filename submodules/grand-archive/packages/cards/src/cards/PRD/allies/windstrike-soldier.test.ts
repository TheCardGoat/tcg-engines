import {
  answerDecision,
  currentDecision,
  advanceToMain,
  passEffectsStack,
} from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { piquantShieldbearer } from "../../RDO/allies/piquant-shieldbearer.ts";
import { windstrikeSoldier } from "./windstrike-soldier.ts";
import { it, expect } from "vitest";

/** @covers WFNM4etSFB-a1 */
it("offers the champion as a third target after both awake Taunt allies", () => {
  const { game, p, q, activateFor, pay } = cardScenario(windstrikeSoldier, {
    matching: true,
    reserve: 6,
    zones: { hand: [windstrikeSoldier] },
    opponent: { field: copies(2, piquantShieldbearer) },
  });
  const attackerId = p.card(windstrikeSoldier).objectId;
  const champion = q.zone("field")[0]!.objectId;
  const guards = q.cards(piquantShieldbearer).map(({ objectId }) => objectId);
  activateFor(windstrikeSoldier, 3);
  passEffectsStack(game);
  answerDecision(game, "resolve-optional-effect", true);
  answerDecision(game, "resolve-effect-payment", { reservePayment: pay(3) });
  passEffectsStack(game);
  const before = game.state;
  expect(() =>
    p.execute({
      move: "declare-attack",
      attackerId,
      targetIds: [guards[0]!, champion, guards[1]!],
    }),
  ).toThrow();
  expect(game.state).toEqual(before);
  const attack = { move: "declare-attack" as const, attackerId, targetIds: [...guards, champion] };
  expect(game.legalCommands(p.id).map(({ command }) => command)).toContainEqual(attack);
  p.execute(attack);
  game.resolveCombatWithoutRetaliation();
  expect(attack.targetIds.map((id) => game.markedDamage(id))).toEqual([2, 2, 2]);
});

for (const mode of ["pay", "decline", "off-class", "short"])
  it(`pays three more for up to two additional targets on this turn, ${mode}`, () => {
    const { game, p, q, object, activateFor, pay } = cardScenario(windstrikeSoldier, {
      matching: mode !== "off-class",
      reserve: mode === "short" ? 5 : 7,
      zones: { hand: [windstrikeSoldier], "main-deck": copies(6) },
      opponent: { field: copies(3, giantTortoise), "main-deck": copies(6) },
    });
    const source = p.card(windstrikeSoldier),
      foe = q.zone("field")[0]!,
      allies = q.cards(giantTortoise);
    activateFor(windstrikeSoldier, 3);
    passEffectsStack(game);
    if (mode === "short") {
      const before = game.state;
      expect(() => answerDecision(game, "resolve-optional-effect", true)).toThrow();
      expect(game.state).toEqual(before);
      answerDecision(game, "resolve-optional-effect", false);
    }
    if (mode === "pay" || mode === "decline")
      answerDecision(game, "resolve-optional-effect", mode === "pay");
    if (mode === "pay") {
      const offer = (n: number) =>
        answerDecision(game, "resolve-effect-payment", { reservePayment: pay(n) });
      for (const n of [2, 4]) expect(() => offer(n)).toThrow();
      offer(3);
    }
    passEffectsStack(game);
    expect(currentDecision(game)).toBeFalsy();
    expect(p.zone("memory")).toHaveLength(mode === "pay" ? 6 : 3);
    const attack = (n: number) =>
      p.execute({
        move: "declare-attack",
        attackerId: source.objectId,
        targetIds: [foe.objectId, ...allies.slice(0, n).map((c) => c.objectId)],
      });
    expect(() => attack(3)).toThrow();
    if (mode !== "pay") expect(() => attack(1)).toThrow();
    attack(mode === "pay" ? 2 : 0);
    game.resolveCombatWithoutRetaliation();
    expect(object(foe).damage).toBe(2);
    expect(allies.map((c) => game.markedDamage(c.objectId))).toEqual(
      mode === "pay" ? [2, 2, 0] : [0, 0, 0],
    );
    advanceToMain(game, p.id, game.state.turn.number);
    expect(() => attack(1)).toThrow();
  });
