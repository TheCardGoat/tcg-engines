import { getCardBySetCode } from "@tcg/star-wars-unlimited-cards";
import { describe, expect, it } from "vite-plus/test";
import { P1, P2, SwuTestEngine, fixtureCard } from "../testing/index.ts";
const hmw = (n: number) => getCardBySetCode("HMW_" + String(n).padStart(3, "0"));
const ic = (n: number) => getCardBySetCode("IC27_" + String(n).padStart(3, "0"));
const create = SwuTestEngine.fromFixture;
const enemyBase = (g: SwuTestEngine) => g.playerTwo.cardsIn("base")[0];

import { effectivePower } from "../state.ts";

function pick(g: SwuTestEngine, c: ReturnType<typeof ic> | string) {
  const choice = g.pendingChoice;
  if (!choice) throw new Error("Missing card selection");
  g.resolveChoice(g.findCard(c).instanceId, { as: choice.playerId });
}
const options = (g: SwuTestEngine) =>
  g.expectPendingChoice("Choose cards").options.map((o) => o.id);
describe("HMW and IC27 · selecting cards and upgrades", () => {
  it("a shared Trait must apply to the entire group and no unit receives the bonus twice", () => {
    const g = create({
      playerOne: {
        resource: 12,
        hand: [ic(125)],
        groundArena: [
          fixtureCard("one", hmw(116), { traits: ["rebel", "clone"] }),
          fixtureCard("two", hmw(82), { traits: ["clone", "force"] }),
          fixtureCard("three", hmw(93), { traits: ["rebel", "force"] }),
          fixtureCard("four", hmw(89), { traits: ["clone"] }),
        ],
      },
    });
    g.playCard(ic(125));
    pick(g, "one");
    expect(options(g)).not.toContain("one");
    pick(g, "two");
    expect(options(g)).toEqual(["four", "done"]);
    expect(g.findCard("one").temporaryPower).toBe(0);
    g.expectFailure(() => g.resolveChoice("three"));
    pick(g, "four");
    expect(["one", "two", "three", "four"].map((k) => g.findCard(k).temporaryPower)).toEqual([
      2, 2, 0, 2,
    ]);
  });
  it("up to three Weakness tokens can be split, repeated or declined", () => {
    for (const amount of [0, 2, 3]) {
      const g = create({
        playerOne: { resource: 12, hand: [hmw(71)], groundArena: [hmw(116)] },
        playerTwo: { groundArena: [hmw(82)] },
      });
      g.playCard(hmw(71));
      if (amount) {
        pick(g, hmw(82));
        pick(g, hmw(82));
      }
      expect(g.findCard(hmw(82)).upgrades).toHaveLength(0);
      const h = SwuTestEngine.fromState(JSON.parse(JSON.stringify(g.state)));
      if (amount === 3) pick(h, hmw(116));
      else h.resolveChoice("done");
      expect(h.findCard(hmw(82)).upgrades).toHaveLength(amount ? 2 : 0);
      expect(h.findCard(hmw(116)).upgrades).toHaveLength(amount === 3 ? 1 : 0);
      expect(h.activePlayerId).toBe(P2);
    }
  });
  it("each player selects their own discards privately before either hand is reduced", () => {
    const g = create({
      playerOne: { resource: 12, hand: [hmw(161), hmw(116), hmw(83), hmw(82), hmw(89), hmw(167)] },
      playerTwo: { hand: [hmw(93), hmw(270), ic(51), ic(15)] },
    });
    g.playCard(hmw(161));
    expect(g.getProjectedState(P2).choice).toBeUndefined();
    expect(options(g)).toHaveLength(5);
    pick(g, hmw(116));
    pick(g, hmw(83));
    expect(g.getProjectedState(P1).choice).toBeUndefined();
    expect(options(g)).toHaveLength(4);
    expect(g.playerOne.cardsIn("hand")).toHaveLength(5);
    expect(g.findCard(hmw(116)).zone).toBe("hand");
    g.playerOne.expectFailure(() => g.playerOne.resolveChoice(g.findCard(hmw(93)).instanceId));
    pick(g, hmw(93));
    for (const p of [g.playerOne, g.playerTwo]) expect(p.cardsIn("hand")).toHaveLength(3);
    for (const d of [hmw(116), hmw(83), hmw(93)]) expect(g.findCard(d).zone).toBe("discard");
  });
  it("choosing one unit each deals damage to both only after the second choice", () => {
    const g = create({
      playerOne: { resource: 12, hand: [hmw(263)], groundArena: [hmw(116)] },
      playerTwo: { groundArena: [hmw(93), hmw(82)] },
    });
    g.playCard(hmw(263));
    pick(g, hmw(116));
    expect(g.findCard(hmw(116)).damage).toBe(0);
    expect(g.pendingChoice?.playerId).toBe(P2);
    pick(g, hmw(93));
    expect(g.findCard(hmw(116)).damage).toBe(3);
    expect(g.findCard(hmw(93)).damage).toBe(3);
    expect(g.findCard(hmw(82)).damage).toBe(0);
  });
  it("the combined power cap is recalculated from chosen ground units, then the source takes their total", () => {
    const g = create({
      playerOne: { base: hmw(20), resource: 12, hand: [hmw(94)], groundArena: [hmw(116)] },
      playerTwo: { groundArena: [hmw(93), hmw(82), hmw(89)], spaceArena: [hmw(270)] },
    });
    g.playCard(hmw(94));
    expect(options(g)).not.toContain(g.findCard(hmw(93)).instanceId);
    expect(options(g)).not.toContain(g.findCard(hmw(270)).instanceId);
    pick(g, hmw(116));
    pick(g, hmw(89));
    expect(g.findCard(hmw(94)).damage).toBe(5);
    expect(effectivePower(g.state, g.findCard(hmw(94)))).toBe(10);
    expect(g.findCard(hmw(116)).zone).toBe("discard");
    expect(g.findCard(hmw(89)).zone).toBe("discard");
  });
  it("each defeat exhausts two distinct enemies, or as many as are present", () => {
    for (const count of [1, 2]) {
      const g = create({
        playerOne: { resource: 12, hand: [hmw(253)], groundArena: [hmw(116), hmw(82)] },
        playerTwo: { groundArena: [hmw(93), hmw(167), hmw(89)] },
      });
      g.playCard(hmw(253));
      pick(g, hmw(116));
      if (count === 1) {
        g.resolveChoice("done");
        pick(g, hmw(93));
        pick(g, hmw(167));
      } else pick(g, hmw(82));
      expect(g.playerTwo.cardsIn("groundArena").filter((c) => c.exhausted)).toHaveLength(
        count === 1 ? 2 : 3,
      );
    }
  });
  it("a player can remove particular token and printed upgrades from just one host", () => {
    const g = create({
      playerOne: {
        resource: 9,
        hand: [ic(135)],
        groundArena: [fixtureCard("my", hmw(116), { shield: 1 })],
      },
      playerTwo: {
        groundArena: [
          fixtureCard("enemy", hmw(82), {
            shield: 2,
            experience: 1,
            upgrades: [hmw(96), hmw(190)],
          }),
        ],
      },
    });
    g.playCard(ic(135));
    pick(g, "enemy");
    g.resolveChoice("shield-0");
    g.resolveChoice("experience-0");
    pick(g, hmw(190));
    expect(g.findCard("enemy").upgrades).toHaveLength(2);
    g.resolveChoice("done");
    expect(g.findCard("enemy")).toMatchObject({
      shield: 1,
      experience: 0,
      upgrades: [g.findCard(hmw(96)).instanceId],
    });
    expect(g.findCard("my").shield).toBe(1);
    expect(g.findCard(hmw(190)).zone).toBe("discard");
  });
  it("Boss Lyonie copies a chosen token type without moving the attached card", () => {
    const g = create({
      playerOne: {
        resource: 15,
        hand: [hmw(57)],
        groundArena: [
          fixtureCard("my", hmw(116), { shield: 1, experience: 1, upgrades: [hmw(96)] }),
        ],
      },
    });
    g.playCard(hmw(57));
    g.resolveChoice("yes");
    expect(g.expectPendingChoice("Choose upgrades").options.map((o) => o.id)).toEqual([
      "shield-0",
      "experience-0",
    ]);
    g.resolveChoice("experience-0");
    expect(g.findCard("my")).toMatchObject({ experience: 2, shield: 1 });
    expect(g.findCard(hmw(96)).zone).toBe("groundArena");
  });
  it("one target per friendly unit includes the entering unit", () => {
    const g = create({
      playerOne: { resource: 9, hand: [hmw(105)], groundArena: [hmw(116)] },
      playerTwo: { groundArena: [hmw(93), hmw(82)], spaceArena: [hmw(270)] },
    });
    g.playCard(hmw(105));
    pick(g, hmw(93));
    expect(options(g)).not.toContain(g.findCard(hmw(93)).instanceId);
    pick(g, hmw(270));
    expect(g.findCard(hmw(82)).damage).toBe(0);
    expect(g.findCard(hmw(270)).damage).toBe(1);
    expect(g.findCard(hmw(93)).damage).toBe(1);
  });
  it("the opponent chooses which unit gets the token", () => {
    const g = create({
      playerOne: { resource: 8, hand: [hmw(197)] },
      playerTwo: { groundArena: [hmw(93), hmw(82)] },
    });
    g.playCard(hmw(197));
    expect(g.pendingChoice?.playerId).toBe(P2);
    pick(g, hmw(82));
    expect(g.findCard(hmw(82)).upgrades).toHaveLength(1);
    expect(g.findCard(hmw(93)).upgrades).toHaveLength(0);
  });
  it("a four-card hand discards on attack while a three-card hand stays unchanged", () => {
    const g = create({
      playerOne: { spaceArena: [ic(104)], hand: 3 },
      playerTwo: { hand: [hmw(116), hmw(82), hmw(93), hmw(89)] },
    });
    g.attack(ic(104), enemyBase(g));
    expect(g.pendingChoice?.playerId).toBe(P2);
    pick(g, hmw(93));
    expect(g.findCard(hmw(93)).zone).toBe("discard");
    expect(g.playerOne.cardsIn("hand")).toHaveLength(3);
  });
});
