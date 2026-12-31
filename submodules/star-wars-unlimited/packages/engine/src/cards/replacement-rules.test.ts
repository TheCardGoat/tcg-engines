import { getCardBySetCode } from "@tcg/star-wars-unlimited-cards";
import { describe, expect, it } from "vite-plus/test";
import { P1, P2, SwuTestEngine, fixtureCard, damagedCard } from "../testing/index.ts";

const hmw = (n: number) => getCardBySetCode("HMW_" + String(n).padStart(3, "0"));
const ic = (n: number) => getCardBySetCode("IC27_" + String(n).padStart(3, "0"));
const create = SwuTestEngine.fromFixture;
const enemyBase = (g: SwuTestEngine) => g.playerTwo.cardsIn("base")[0];

describe("Replacements · Homeworlds and Icons 2027", () => {
  for (const use of [true, false]) {
    it(
      "Rampart may replace a base upgrade's defeat without losing its other effects · " + use,
      () => {
        const g = create({
          playerOne: { groundArena: [hmw(93)] },
          playerTwo: {
            base: fixtureCard("protected", hmw(19), { upgrades: [hmw(81)] }),
            groundArena: [hmw(60)],
            deck: [hmw(116)],
          },
        });
        g.playerOne.attack(hmw(93), enemyBase(g).instanceId);
        const c = g.playerTwo.expectPendingChoice("Defeat a unit instead of the base upgrade?");
        expect(c.options.map((o) => o.id)).toContain(g.findCard(hmw(60)).instanceId);
        expect(g.getProjectedState(P1).choice).toBeUndefined();
        expect(g.findCard(hmw(116)).zone).toBe("deck");
        g.playerTwo.resolveChoice(use ? g.findCard(hmw(60)).instanceId : "decline");
        expect(enemyBase(g).damage).toBe(0);
        expect(g.findCard(hmw(81)).zone).toBe(use ? "base" : "discard");
        expect(g.findCard(hmw(60)).zone).toBe(use ? "discard" : "groundArena");
        expect(g.findCard(hmw(116)).zone).toBe("hand");
        expect(enemyBase(g).upgrades).toHaveLength(use ? 1 : 0);
        expect(g.pendingChoice).toBeUndefined();
      },
    );
    it(
      "Ty Yorrick increases only the chosen ability's damage and never combat damage · " + use,
      () => {
        const g = create({
          playerOne: { groundArena: [hmw(185)] },
          playerTwo: { groundArena: [hmw(82), hmw(156)] },
        });
        g.playerOne.attack(hmw(185), enemyBase(g).instanceId);
        g.playerOne.resolveChoice("yes");
        g.playerOne.expectPendingChoice("Increase ability damage by 1?");
        g.playerOne.resolveChoice(use ? "yes" : "no");
        expect(g.findCard(hmw(156)).damage).toBe(use ? 2 : 1);
        expect(g.findCard(hmw(82)).damage).toBe(0);
        expect(enemyBase(g).damage).toBe(4);
        expect(g.playerOne.cardsIn("base")[0].damage).toBe(2);
        expect(g.pendingChoice).toBeUndefined();
      },
    );
  }
  it("the controller can protect a Fortify upgrade paid as a cost, then finish the action", () => {
    const g = create({
      playerOne: {
        base: fixtureCard("base", hmw(19), { upgrades: [hmw(95)] }),
        groundArena: [hmw(60)],
      },
      playerTwo: { groundArena: [hmw(116)] },
    });
    g.playerOne.activateAbility(
      hmw(95),
      hmw(95).abilities!.findIndex((a) => a.trigger?.event === "action"),
    );
    g.playerOne.resolveChoice(g.findCard(hmw(60)).instanceId);
    expect(g.findCard(hmw(95)).zone).toBe("base");
    expect(g.findCard(hmw(60)).zone).toBe("discard");
    expect(g.findCard(hmw(116)).skipNextReady).toBe(true);
  });
  it("a hand replacement is private until a player pays and identifies the substitute", () => {
    const g = create({
      playerOne: {
        leader: hmw(15),
        resource: 5,
        hand: [ic(147)],
        groundArena: [fixtureCard("attacker", hmw(116), { upgrades: [hmw(190)] })],
      },
    });
    g.playerOne.attack("attacker", enemyBase(g).instanceId);
    const q = g.playerOne.expectPendingChoice("Replace the attacker?");
    const id = g.findCard(ic(147)).instanceId;
    expect(q.options.map((o) => o.id)).toEqual(["decline", id]);
    expect(JSON.stringify(g.getProjectedState(P2))).not.toContain("Asajj Ventress");
    expect(g.getProjectedState(P2).choice).toBeUndefined();
    expect(enemyBase(g).damage).toBe(0);
    g.expectFailure(() => g.playerTwo.resolveChoice(id));
    const restored = SwuTestEngine.fromState(JSON.parse(JSON.stringify(g.state)));
    restored.playerOne.resolveChoice(id);
    expect(restored.findCard(ic(147))).toMatchObject({
      zone: "groundArena",
      exhausted: true,
      playedThisPhase: false,
      putIntoPlayThisPhase: true,
    });
    expect(restored.findCard("attacker").zone).toBe("hand");
    expect(restored.findCard(hmw(190)).zone).toBe("discard");
    expect(restored.state.players[P1].readyResources).toBe(0);
    expect(enemyBase(restored).damage).toBe(5);
    expect(restored.getProjectedState(P2).cards.find((c) => c.instanceId === id)?.title).toBe(
      "Asajj Ventress",
    );
    expect(restored.activePlayerId).toBe(P2);
    expect(restored.state.combat).toBeUndefined();
  });
  for (const resources of [8, 9]) {
    it("the printed cost includes two missing aspect icons · " + resources, () => {
      const g = create({
        playerOne: {
          base: hmw(19),
          leader: hmw(14),
          resource: resources,
          hand: [ic(147)],
          groundArena: [hmw(116)],
        },
      });
      g.playerOne.attack(hmw(116), enemyBase(g).instanceId);
      if (resources === 9) g.playerOne.resolveChoice(g.findCard(ic(147)).instanceId);
      expect(g.pendingChoice).toBeUndefined();
      expect(enemyBase(g).damage).toBe(resources === 9 ? 5 : 2);
      expect(g.state.players[P1].readyResources).toBe(resources === 9 ? 0 : 8);
    });
  }
  it("declining a hand replacement does not reveal the hand or repeat the offer", () => {
    const g = create({
      playerOne: { leader: hmw(15), resource: 5, hand: [ic(147)], groundArena: [hmw(116)] },
    });
    g.playerOne.attack(hmw(116), enemyBase(g).instanceId);
    g.playerOne.resolveChoice("decline");
    expect(JSON.stringify(g.getProjectedState(P2))).not.toContain("Asajj Ventress");
    expect(g.pendingChoice).toBeUndefined();
    expect(g.findCard(ic(147)).zone).toBe("hand");
    expect(g.state.players[P1].readyResources).toBe(5);
    expect(enemyBase(g).damage).toBe(2);
  });
  it("a space attack cannot be replaced from hand", () => {
    const g = create({
      playerOne: { leader: hmw(15), resource: 5, hand: [ic(147)], spaceArena: [hmw(270)] },
    });
    g.playerOne.attack(hmw(270), enemyBase(g).instanceId);
    expect(g.pendingChoice).toBeUndefined();
    expect(enemyBase(g).damage).toBe(3);
  });
});
