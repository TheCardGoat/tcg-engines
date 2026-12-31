import { expect, it } from "vite-plus/test";
import { action, hawk } from "@tcg/alpha-clash-cards";
import { stagedCardData } from "@tcg/alpha-clash-cards/review";
import { Spec } from "../testing/index.ts";
import { alphaClashExpertCandidates } from "../automation/candidates.ts";
import { effectiveKeywords } from "../index.ts";
import { staged, blue, green, triggers, roundTrip, tokens } from "./nexus-helpers.ts";

const shot = staged(67),
  value = staged(68),
  flight = staged(123),
  entity = staged(42),
  close = staged(112);
const setup = action({
  id: "setup",
  name: "Test tokens",
  colors: [],
  cost: { total: 0 },
  subtype: "basic",
  effects: [
    {
      type: "createTokens",
      token: {
        name: "Illicit Goods",
        cardType: "accessory",
        subtype: "relic",
        additionalSubtypes: ["contraband"],
        cost: { total: 2 },
        colors: [],
      },
      amount: 2,
    },
    {
      type: "createTokens",
      token: {
        name: "Synthorian",
        cardType: "clash",
        colors: ["green"],
        planet: "Synthoria",
        attack: 0,
        defense: 1,
      },
      controller: "opponent",
      amount: 2,
    },
  ],
});
function begin(attack: boolean) {
  const g = Spec.fromFixture({
    definitions: [...stagedCardData, setup],
    playerOne: { hand: [setup, close], clash: [hawk], resource: [blue] },
    playerTwo: {
      health: 15,
      hand: [shot, value],
      resource: [green, blue],
      oblivion: [entity, flight],
    },
  });
  g.playerOne.play(setup);
  triggers(g);
  if (attack) g.playerOne.attack(hawk, g.playerTwo.contender());
  else g.playerOne.play(close);
  return g;
}
it.each([0, 1, 2])(
  "67 declares exactly X unique tokens controlled by the attacker, X = %s",
  (xValue) => {
    let g = begin(true);
    const [one, two] = tokens(g, "Illicit Goods");
    const ids = [one.instanceId, two.instanceId];
    const before = g.playerOne.health();
    const command = {
      type: "respond",
      playerId: "player-two",
      cardId: g.playerTwo.hand(shot).instanceId,
      xValue,
    } as const;
    expect(g.fail({ ...command, targetId: one.instanceId, targetIds: [one.instanceId] })).toContain(
      "distinct",
    );
    if (xValue) expect(g.fail(command)).toContain("distinct");
    expect(
      alphaClashExpertCandidates(g.state, "player-two").some(
        (c) => c.type === "respond" && c.cardId === command.cardId && c.xValue === xValue,
      ),
    ).toBe(true);
    g.run({ ...command, targetId: xValue ? ids[0] : undefined, targetIds: ids.slice(1, xValue) });
    g = roundTrip(g);
    triggers(g);
    // Rule 117.2b. Titan absorbs the first point of the two assignments.
    expect(g.playerOne.contender().phaseDamage).toBe(xValue ? 1 : 0);
    expect(g.playerOne.health()).toBe(before - Math.max(0, 2 * xValue - 1));
    expect(tokens(g, "Illicit Goods")).toHaveLength(2 - xValue);
    expect(g.playerTwo.health()).toBe(15);
  },
);
it.each([true, false])(
  "68 declares X tokens, then a different eligible card in Oblivion before any payment (%s)",
  (attack) => {
    let g = begin(attack);
    const [one, two] = tokens(g, "Synthorian", "player-two");
    const revive = g.playerTwo.at(flight, "oblivion").instanceId;
    const over = g.playerTwo.at(entity, "oblivion").instanceId;
    const command = {
      type: "respond",
      playerId: "player-two",
      cardId: g.playerTwo.hand(value).instanceId,
      xValue: 2,
      targetId: one.instanceId,
    } as const;
    expect(g.fail({ ...command, targetIds: [two.instanceId] })).toContain("distinct");
    expect(g.fail({ ...command, targetIds: [one.instanceId, revive] })).toContain("distinct");
    expect(g.fail({ ...command, targetIds: [two.instanceId, over] })).toContain("legal");
    expect(g.fail({ ...command, targetIds: [revive, two.instanceId] })).toContain("legal");
    expect(
      alphaClashExpertCandidates(g.state, "player-two").some(
        (c) =>
          c.type === "respond" &&
          c.cardId === command.cardId &&
          c.xValue === 2 &&
          c.targetIds?.[1] === revive,
      ),
    ).toBe(true);
    g.run({ ...command, targetIds: [two.instanceId, revive] });
    g = roundTrip(g);
    triggers(g);
    expect(g.playerTwo.health()).toBe(17);
    expect(tokens(g, "Synthorian", "player-two")).toHaveLength(0);
    expect(g.playerTwo.zone(flight)).toBe("clash");
    expect(effectiveKeywords(g.state, revive).sort()).toEqual(["flight", "interception"]);
    expect(g.playerTwo.zone(entity)).toBe("oblivion");
  },
);
