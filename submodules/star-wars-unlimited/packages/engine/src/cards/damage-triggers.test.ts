import { getCardBySetCode } from "@tcg/star-wars-unlimited-cards";
import { describe, expect, it } from "vite-plus/test";
import { P1, P2, SwuTestEngine, fixtureCard, damagedCard } from "../testing/index.ts";

const hmw = (n: number) => getCardBySetCode("HMW_" + String(n).padStart(3, "0"));
const ic = (n: number) => getCardBySetCode("IC27_" + String(n).padStart(3, "0"));
const create = SwuTestEngine.fromFixture;
const enemyBase = (g: SwuTestEngine) => g.playerTwo.cardsIn("base")[0];

const ownBase = (g: SwuTestEngine) => g.playerOne.cardsIn("base")[0];
describe("Damage and healing triggers · CR 1.9, 1.18, 7.6", () => {
  it("a damage reaction waits until Maim has exhausted Gungi, then his controller chooses the discard", () => {
    const g = create({
      playerOne: { resource: 8, hand: [hmw(207)] },
      playerTwo: { groundArena: [hmw(166)], hand: [hmw(116), hmw(93)] },
    });
    g.playerOne.playCard(hmw(207));
    expect(g.findCard(hmw(166))).toMatchObject({ damage: 1, exhausted: true });
    g.playerTwo.resolveChoice("yes");
    g.playerTwo.resolveChoice(g.findCard(hmw(93)).instanceId);
    expect(g.findCard(hmw(166)).exhausted).toBe(false);
    expect(g.findCard(hmw(93)).zone).toBe("discard");
  });
  it("Darth Sidious can hit a different card after four damage from an event, then stays exhausted", () => {
    const g = create({
      playerOne: { leader: hmw(11), hand: [ic(136)], resource: 8, groundArena: [hmw(93)] },
      playerTwo: { groundArena: [hmw(82)] },
    });
    g.playerOne.playCard(ic(136));
    g.resolveChoice(g.findCard(hmw(82)).instanceId);
    g.playerOne.resolveChoice("yes");
    const targets = g.playerOne.expectPendingChoice("Choose a target").options.map((o) => o.id);
    expect(targets).not.toContain(g.findCard(hmw(82)).instanceId);
    expect(targets).toContain(enemyBase(g).instanceId);
    g.resolveChoice(enemyBase(g).instanceId);
    expect(g.findCard(hmw(11)).exhausted).toBe(true);
    expect(enemyBase(g).damage).toBe(1);
    g.playerTwo.pass();
    g.playerOne.attack(hmw(93), enemyBase(g).instanceId);
    expect(g.pendingChoice).toBeUndefined();
  });
  it("the defender is responsible for its counterattack", () => {
    const g = create({
      playerOne: { groundArena: [hmw(82)] },
      playerTwo: { leader: hmw(11), groundArena: [hmw(93)] },
    });
    g.playerOne.attack(hmw(82), hmw(93));
    g.playerTwo.resolveChoice("yes");
    expect(g.playerTwo.expectPendingChoice().options.map((x) => x.id)).not.toContain(
      g.findCard(hmw(82)).instanceId,
    );
    g.playerTwo.resolveChoice(ownBase(g).instanceId);
    expect(ownBase(g).damage).toBe(1);
    expect(g.findCard(hmw(11)).exhausted).toBe(true);
  });
  it("Cham ignores combat, reacts to noncombat, and cannot choose a friendly target", () => {
    const g = create({
      playerOne: { groundArena: [hmw(116)], resource: 8, hand: [ic(136)] },
      playerTwo: { leader: hmw(13), groundArena: [hmw(82)] },
    });
    g.playerOne.attack(hmw(116), hmw(82));
    expect(g.pendingChoice).toBeUndefined();
    g.playerTwo.pass();
    g.playerOne.playCard(ic(136));
    g.resolveChoice(g.findCard(hmw(82)).instanceId);
    g.playerTwo.resolveChoice("yes");
    expect(
      g.playerTwo
        .expectPendingChoice()
        .options.map((o) => o.id)
        .sort(),
    ).toEqual([g.findCard(hmw(116)).instanceId, ownBase(g).instanceId].sort());
    g.playerTwo.resolveChoice(ownBase(g).instanceId);
    expect(ownBase(g).damage).toBe(1);
  });
  it("Logray can react to lethal damage dealt to a cheap ally", () => {
    const g = create({
      playerOne: { groundArena: [hmw(93)] },
      playerTwo: { groundArena: [hmw(116), hmw(45)] },
    });
    g.playerOne.attack(hmw(93), hmw(116));
    expect(g.findCard(hmw(116)).zone).toBe("discard");
    g.playerTwo.resolveChoice("yes");
    expect(g.findCard(hmw(93)).damage).toBe(3);
  });
  it("Numa prevents one from each independent hit and a completely prevented hit deals no damage", () => {
    const g = create({
      playerOne: { groundArena: [hmw(82)], hand: [ic(136)], resource: 8, leader: hmw(11) },
      playerTwo: { groundArena: [hmw(88)] },
    });
    g.playerOne.attack(hmw(82), hmw(88));
    expect(g.combatDamageTo(hmw(88))).toBe(0);
    g.playerTwo.pass();
    g.playerOne.playCard(ic(136));
    g.resolveChoice(g.findCard(hmw(88)).instanceId);
    expect(g.findCard(hmw(88)).damage).toBe(3);
    expect(g.pendingChoice).toBeUndefined();
  });
  for (const status of ["lethal", "shielded", "survived"]) {
    it("Arena Acklay requires actual damage and survival · " + status, () => {
      const g = create({
        playerOne: { groundArena: [hmw(116)] },
        playerTwo: {
          groundArena: [
            fixtureCard("ack", hmw(156), {
              shield: status === "shielded" ? 1 : 0,
              damage: status === "lethal" ? 4 : 0,
            }),
          ],
        },
      });
      g.playerOne.attack(hmw(116), "ack");
      expect(ownBase(g).damage).toBe(status === "survived" ? 2 : 0);
      expect(g.findCard("ack").zone).toBe(status === "lethal" ? "discard" : "groundArena");
    });
  }
  it("Crosshair grants both draws and damages the opponent only for an action phase draw", () => {
    const g = create({
      playerOne: { groundArena: [hmw(116)], deck: 5 },
      playerTwo: { groundArena: [hmw(169)], deck: 5 },
    });
    g.playerOne.attack(hmw(116), hmw(169));
    expect(g.playerOne.cardsIn("hand")).toHaveLength(1);
    expect(g.playerTwo.cardsIn("hand")).toHaveLength(1);
    expect(ownBase(g).damage).toBe(2);
    expect(enemyBase(g).damage).toBe(0);
    g.playerTwo.pass();
    g.playerOne.pass();
    g.resolveChoice("skip");
    g.resolveChoice("skip");
    expect(ownBase(g).damage).toBe(2);
    expect(g.playerOne.cardsIn("hand")).toHaveLength(3);
  });
  it("Tech's controller chooses a unit after surviving damage", () => {
    const g = create({
      playerOne: { groundArena: [hmw(116), hmw(93)] },
      playerTwo: { groundArena: [hmw(211)] },
    });
    g.playerOne.attack(hmw(116), hmw(211));
    g.playerTwo.resolveChoice("yes");
    g.playerTwo.resolveChoice(g.findCard(hmw(93)).instanceId);
    expect(g.findCard(hmw(93)).exhausted).toBe(true);
  });
  it("Darth Sidious's Restore deals the amount actually healed and no damage for an intact base", () => {
    for (const amount of [0, 1, 6]) {
      const g = create({
        playerOne: { base: damagedCard("damaged", hmw(19), amount), groundArena: [ic(26)] },
        playerTwo: { groundArena: [hmw(93)] },
      });
      g.playerOne.attack(ic(26), enemyBase(g).instanceId);
      expect(ownBase(g).damage).toBe(Math.max(0, amount - 3));
      expect(g.findCard(hmw(93)).damage).toBe(Math.min(3, amount));
    }
  });
  it("The Ghost reacts to friendly unit damage up to seven cards in hand, including Overwhelm", () => {
    for (const n of [7, 8]) {
      const g = create({
        playerOne: { spaceArena: [ic(122)], deck: 2, hand: n },
        playerTwo: { spaceArena: [hmw(270)] },
      });
      g.playerOne.attack(ic(122), hmw(270));
      expect(enemyBase(g).damage).toBe(5);
      expect(g.playerOne.cardsIn("hand")).toHaveLength(8);
    }
  });
  it("The Ghost also sees damage from a played unit’s own ability", () => {
    const g = create({
      playerOne: { spaceArena: [ic(122)], resource: 15, hand: [hmw(159)], deck: 1 },
    });
    g.playerOne.playCard(hmw(159));
    g.resolveChoice(enemyBase(g).instanceId);
    expect(g.playerOne.cardsIn("hand")).toHaveLength(1);
  });
});
