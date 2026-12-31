import { getCardBySetCode } from "@tcg/star-wars-unlimited-cards";
import { describe, expect, it } from "vite-plus/test";
import { P1, P2, SwuTestEngine, fixtureCard } from "../testing/index.ts";
import { deckCards } from "../state.ts";
const hmw = (n: number) => getCardBySetCode("HMW_" + String(n).padStart(3, "0"));
const ic = (n: number) => getCardBySetCode("IC27_" + String(n).padStart(3, "0"));
const create = SwuTestEngine.fromFixture;
const enemyBase = (g: SwuTestEngine) => g.playerTwo.cardsIn("base")[0];

import { effectiveKeywords } from "../state.ts";

function use(g: SwuTestEngine, definition: ReturnType<typeof ic>, face?: "leader" | "leaderUnit") {
  const index = definition.abilities!.findIndex(
    (a) => a.trigger?.event === "action" && a.face === face,
  );
  expect(index).toBeGreaterThanOrEqual(0);
  g.playerOne.activateAbility(definition, index);
}
const id = (g: SwuTestEngine, v: ReturnType<typeof ic> | string) => g.findCard(v).instanceId;
const costs = (g: SwuTestEngine) =>
  g.state.moveLog.filter((l) => l.type === "cost.play").map((l) => l.message);
describe("HMW and IC27 · modified play actions", () => {
  it("a hand play pays both costs, restricts traits and applies its Weakness before passing priority", () => {
    const g = create({
      playerOne: { base: hmw(19), leader: hmw(2), resource: 3, hand: [hmw(116), ic(49)] },
    });
    use(g, hmw(2), "leader");
    expect(g.findCard(hmw(116)).zone).toBe("hand");
    expect(g.findCard(ic(49))).toMatchObject({ zone: "groundArena", exhausted: true });
    expect(g.findCard(ic(49)).upgrades).toHaveLength(1);
    expect(g.state.players[P1].readyResources).toBe(1);
    expect(g.findCard(hmw(2)).exhausted).toBe(true);
    expect(g.activePlayerId).toBe(P2);
  });
  it("only eligible and affordable units are offered, and the second play sees the remaining resources", () => {
    const g = create({
      playerOne: {
        leader: hmw(8),
        base: hmw(19),
        resource: 4,
        hand: [hmw(93), hmw(82), hmw(105), ic(15)],
      },
    });
    use(g, hmw(8), "leader");
    expect(g.expectPendingChoice("Choose a card to play").options.map((o) => o.id)).not.toContain(
      id(g, hmw(93)),
    );
    g.resolveChoice(id(g, ic(15)));
    expect(g.findCard(ic(15)).zone).toBe("spaceArena");
    expect(g.findCard(hmw(105)).zone).toBe("groundArena");
    expect(costs(g)).toHaveLength(2);
    expect(g.state.players[P1].readyResources).toBe(0);
    expect(g.activePlayerId).toBe(P2);
  });
  it("a second play through Maul is defeated before its When Played ability draws a card", () => {
    const g = create({
      playerOne: { leader: hmw(16), resource: 8, hand: [ic(156)], deck: [hmw(116)] },
    });
    use(g, hmw(16), "leader");
    expect(g.findCard(ic(156)).zone).toBe("discard");
    g.playerOne.chooseAbility("When Defeated");
    expect(g.findCard(hmw(116)).zone).toBe("hand");
    const types = g.state.moveLog.map((l) => l.type);
    expect(types.indexOf("effect.defeat")).toBeLessThan(types.indexOf("effect.draw"));
  });
  it("the Warrior gives Ambush only to a low-power unit after paying its printed price", () => {
    const g = create({
      playerOne: { leader: hmw(18), base: hmw(23), resource: 3, hand: [hmw(93), hmw(116)] },
      playerTwo: { groundArena: [hmw(82)] },
    });
    use(g, hmw(18), "leader");
    expect(g.state.players[P1].readyResources).toBe(0);
    g.expectPendingChoice("Resolve Ambush?");
    g.resolveChoice("yes");
    expect(g.findCard(hmw(82)).damage).toBe(2);
    expect(g.findCard(hmw(93)).zone).toBe("hand");
  });
  it("the cost cap for a replacement Creature is based on the unit actually defeated", () => {
    const g = create({
      playerOne: {
        resource: 12,
        hand: [hmw(99), hmw(93), hmw(49), hmw(90)],
        groundArena: [hmw(83), hmw(116)],
      },
    });
    g.playCard(hmw(99));
    expect(g.findCard(hmw(83)).zone).toBe("discard");
    expect(g.findCard(hmw(90)).zone).toBe("groundArena");
    expect(costs(g).at(-1)).toContain("Paid 0 resources");
    expect(g.findCard(hmw(49)).zone).toBe("hand");
  });
  it("selected search results stay outside the deck during the first unit's draw", () => {
    const g = create({ playerOne: { resource: 18, hand: [hmw(43)], deck: [ic(156), hmw(116)] } });
    g.playCard(hmw(43));
    g.resolveChoice(id(g, ic(156)));
    g.resolveChoice(id(g, hmw(116)));
    expect(g.findCard(ic(156))).toMatchObject({ damage: 2, zone: "spaceArena" });
    expect(g.findCard(hmw(116))).toMatchObject({ damage: 2, zone: "groundArena" });
    expect(g.playerOne.cardsIn("base")[0].damage).toBe(3);
    expect(g.playerOne.cardsIn("hand")).toHaveLength(0);
    expect(g.activePlayerId).toBe(P2);
    expect(costs(g).slice(1)).toEqual([
      "Paid 0 resources and 0 Credits.",
      "Paid 0 resources and 0 Credits.",
    ]);
  });
  it("the attached Twi'lek search stops at five printed cost across all selected cards", () => {
    const g = create({
      playerOne: {
        resource: 12,
        hand: [hmw(265)],
        groundArena: [hmw(88)],
        deck: [hmw(258), ic(131), ic(139), ic(128), hmw(116)],
      },
    });
    g.playCard(hmw(265), { target: hmw(88) });
    g.resolveChoice(id(g, hmw(258)));
    const legal = g.expectPendingChoice("Choose cards to play").options.map((o) => o.id);
    expect(legal).toContain(id(g, ic(139)));
    expect(legal).not.toContain(id(g, ic(131)));
    g.resolveChoice(id(g, ic(139)));
    expect(g.findCard(ic(139))).toMatchObject({ zone: "groundArena", shield: 1 });
    expect(g.findCard(hmw(258)).zone).toBe("groundArena");
  });
  it("a Villainy unit from the discard pile damages Mother Talzin except for a Night or Undead unit", () => {
    for (const night of [true, false]) {
      const g = create({
        playerOne: { resource: 14, hand: [ic(66)], discard: [hmw(116), night ? ic(179) : ic(15)] },
      });
      g.playCard(ic(66));
      g.resolveChoice("yes");
      expect(g.findCard(ic(66)).damage).toBe(night ? 0 : 2);
      expect(g.findCard(hmw(116)).zone).toBe("discard");
      expect(costs(g).at(-1)).toContain("Paid 0 resources");
    }
  });
  it("an event resolves before the replay prompt regardless of insertion order, and cannot recursively repeat", () => {
    for (const late of [false, true]) {
      const g = create({
        playerOne: {
          resource: 12,
          groundArena: [hmw(215), hmw(116)],
          hand: late ? [ic(96)] : [ic(54), ic(96)],
        },
      });
      if (late) g.addCard(ic(54), P1, "hand");
      g.playCard(ic(54));
      g.expectPendingChoice("Choose a target");
      g.resolveChoice(id(g, hmw(116)));
      expect(g.findCard(hmw(116)).shield).toBe(1);
      g.resolveChoice("yes");
      g.resolveChoice(id(g, hmw(116)));
      expect(g.findCard(hmw(116)).shield).toBe(2);
      expect(costs(g)).toHaveLength(2);
      g.playerTwo.pass();
      g.playCard(ic(96));
      g.resolveChoice(id(g, hmw(116)));
      expect(costs(g)).toHaveLength(3);
      expect(g.activePlayerId).toBe(P2);
    }
  });
  it("a paid top-card play can become free at five remaining HP", () => {
    for (const low of [false, true]) {
      const g = create({
        playerOne: {
          leader: hmw(6),
          base: fixtureCard("home", hmw(19), { damage: low ? 25 : 24 }),
          resource: 10,
          hand: [ic(194)],
          deck: [hmw(93)],
        },
      });
      g.playCard(ic(194));
      expect(g.getProjectedState(P2).choice).toBeUndefined();
      g.resolveChoice(id(g, hmw(93)));
      expect(g.findCard(hmw(93)).zone).toBe("groundArena");
      expect(g.state.players[P1].readyResources).toBe(low ? 7 : 5);
    }
  });
});

describe("costs and play permission across zones", () => {
  it("a unit discarded from hand may be played for its cost during this phase only", () => {
    for (const useNow of [false, true]) {
      const g = create({
        playerOne: { leader: ic(3), resource: 9, hand: [ic(63)], deck: 3, groundArena: [hmw(116)] },
        playerTwo: { deck: 3 },
      });
      use(g, ic(3), "leader");
      expect(g.findCard(ic(63)).zone).toBe("discard");
      g.playerTwo.pass();
      const play = () => g.playCard(ic(63), { zone: "discard" });
      if (useNow) {
        play();
        expect(g.findCard(ic(63)).zone).toBe("spaceArena");
        expect(g.state.players[P1].readyResources).toBeLessThan(9);
      } else {
        g.playerOne.pass();
        for (let i = 0; i < 2; i++) g.resolveChoice("skip", { as: g.pendingChoice!.playerId });
        g.expectFailure(play);
      }
    }
  });
  it("a qualifying defeated unit can be replayed free, with two Weakness tokens but no old damage", () => {
    for (const power of [4, 5]) {
      const g = create({
        activePlayer: P2,
        playerOne: { groundArena: [fixtureCard("guard", hmw(109), { temporaryPower: power - 5 })] },
        playerTwo: { groundArena: [hmw(93)] },
      });
      g.playerTwo.attack(hmw(93), "guard");
      expect(g.findCard("guard").zone).toBe("discard");
      const replay = () => g.playCard("guard", { zone: "discard" });
      if (power < 5) g.expectFailure(replay);
      else {
        replay();
        expect(g.findCard("guard")).toMatchObject({
          damage: 0,
          zone: "groundArena",
          exhausted: true,
        });
        expect(g.findCard("guard").upgrades).toHaveLength(2);
      }
    }
  });
  it("the temporary reanimation expires at regroup and cannot follow a unit back through the hand", () => {
    for (const bounced of [true, false]) {
      const g = create({
        playerOne: { resource: 20, hand: [hmw(204)], discard: [hmw(116)], deck: 3 },
        playerTwo: { hand: [hmw(241)], resource: 8, deck: 3 },
      });
      g.playCard(hmw(204));
      g.resolveChoice("yes");
      expect(g.findCard(hmw(116))).toMatchObject({ zone: "groundArena", exhausted: false });
      if (bounced) {
        g.playerTwo.playCard(hmw(241));
        g.resolveChoice("yes");
        g.resolveChoice(id(g, hmw(116)));
        expect(g.findCard(hmw(116)).zone).toBe("hand");
        g.playerOne.playCard(hmw(116));
      }
      g.pass();
      g.pass();
      expect(g.findCard(hmw(116)).zone).toBe(bounced ? "groundArena" : "discard");
    }
  });
  it("a unit borrowed as a cost goes below the deck, and only its When Played ability is gained", () => {
    const g = create({
      playerOne: { resource: 14, hand: [hmw(48)], deck: [hmw(82)], discard: [ic(156), hmw(93)] },
    });
    const copy = (...copyFromDiscard: string[]) =>
      g.playCard(hmw(48), { payment: { copyFromDiscard } });
    const a = id(g, ic(156));
    g.expectFailure(() => copy(id(g, hmw(93))));
    g.expectFailure(() => copy(a, a));
    expect(g.state.players[P1].readyResources).toBe(14);
    expect(g.findCard(ic(156)).zone).toBe("discard");
    copy(a);
    expect(g.findCard(hmw(82)).zone).toBe("hand");
    expect(deckCards(g.state, P1).at(-1)?.instanceId).toBe(a);
  });
  it("a defeated Yoda can go on top and heal a chosen base", () => {
    const g = create({
      activePlayer: P2,
      playerOne: {
        base: fixtureCard("home", hmw(19), { damage: 5 }),
        deck: [hmw(82)],
        groundArena: [hmw(56)],
      },
      playerTwo: { groundArena: [hmw(93)] },
    });
    g.playerTwo.attack(hmw(93), hmw(56));
    g.playerOne.resolveChoice("yes");
    g.playerOne.resolveChoice("home");
    expect(deckCards(g.state, P1)[0].instanceId).toBe(id(g, hmw(56)));
    expect(g.findCard("home").damage).toBe(3);
  });
  it("Osha plays the unit without Smuggle, ignoring only Villainy and permitting a replacement from the hand", () => {
    const g = create({
      playerOne: {
        base: hmw(19),
        resource: [ic(15), hmw(89), hmw(93), hmw(82)],
        hand: [hmw(116)],
        groundArena: [hmw(17)],
      },
    });
    use(g, hmw(17), "leaderUnit");
    g.resolveChoice("yes");
    expect(g.findCard(ic(15)).zone).toBe("spaceArena");
    expect(g.findCard(hmw(116))).toMatchObject({ zone: "resource", exhausted: true });
    expect(g.state.players[P1]).toMatchObject({ resources: 4, readyResources: 2 });
  });
  it("the source of a delayed grant must choose an eligible unit, excluding Vehicles", () => {
    const g = create({
      playerOne: { resource: 18, hand: [hmw(122)], discard: [hmw(93), hmw(82)] },
    });
    g.playCard(hmw(122));
    g.playerTwo.pass();
    g.expectFailure(() => g.playCard(hmw(93), { zone: "discard" }));
    g.playCard(hmw(82), { zone: "discard" });
    expect(g.findCard(hmw(82)).zone).toBe("groundArena");
  });
});
