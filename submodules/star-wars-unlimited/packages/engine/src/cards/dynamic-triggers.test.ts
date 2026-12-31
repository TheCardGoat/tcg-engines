import { getCardBySetCode, allCards } from "@tcg/star-wars-unlimited-cards";
import { describe, expect, it } from "vite-plus/test";
import { P1, P2, SwuTestEngine, fixtureCard, damagedCard } from "../testing/index.ts";
import { effectivePower } from "../state.ts";
const hmw = (n: number) => getCardBySetCode("HMW_" + String(n).padStart(3, "0"));
const ic = (n: number) => getCardBySetCode("IC27_" + String(n).padStart(3, "0"));
const create = SwuTestEngine.fromFixture;
const enemyBase = (g: SwuTestEngine) => g.playerTwo.cardsIn("base")[0];

const weakness = allCards.find((c) => c.canonicalId === "weakness")!;
const ownBase = (g: SwuTestEngine) => g.playerOne.cardsIn("base")[0];
describe("Token ownership and upgrade effects", () => {
  it("a token follows its host through both control changes and the normal attachment stays with its original player", () => {
    const g = create({
      playerOne: { resource: 20, hand: [hmw(231), hmw(200)], deck: 3 },
      playerTwo: {
        groundArena: [fixtureCard("host", hmw(93), { upgrades: [fixtureCard("raid", hmw(190))] })],
        deck: 3,
      },
    });
    g.playerOne.playCard(hmw(231));
    g.playerOne.resolveChoice("yes");
    g.resolveChoice(g.findCard("host").instanceId);
    const host = g.findCard("host"),
      token = host.upgrades.find((id) => g.state.cards[id].definitionId === weakness.id)!;
    expect(g.state.cards[token]).toMatchObject({ controller: P2, owner: P2 });
    expect(g.state.players[P1].gaveTokenThisPhase).toBe(true);
    expect(g.state.players[P2].gaveTokenThisPhase).toBeUndefined();
    g.playerTwo.pass();
    g.playerOne.playCard(hmw(200));
    expect(host.controller).toBe(P1);
    expect(g.state.cards[token]).toMatchObject({ controller: P1, owner: P1 });
    expect(g.findCard("raid")).toMatchObject({ controller: P2, owner: P2 });
    g.playerTwo.pass();
    g.playerOne.pass();
    expect(host.controller).toBe(P2);
    expect(g.state.cards[token]).toMatchObject({ controller: P2, owner: P2 });
    expect(g.state.players[P1].gaveTokenThisPhase).toBeUndefined();
  });
  it("Sandcrawler Sales Team can choose a token without returning it to a hand", () => {
    const g = create({
      playerOne: { resource: 10, base: hmw(19), hand: [hmw(222)] },
      playerTwo: {
        groundArena: [fixtureCard("host", hmw(93), { shield: 1, upgrades: [hmw(190)] })],
      },
    });
    g.playerOne.playCard(hmw(222));
    g.playerOne.resolveChoice("yes");
    const choice = g.expectPendingChoice("Choose an upgrade to return");
    expect(choice.options.map((o) => o.label)).toEqual(
      expect.arrayContaining([expect.stringMatching(/^Shield/), expect.stringMatching(/^Enraged/)]),
    );
    g.resolveChoice(choice.options.find((o) => o.label.startsWith("Shield"))!.id);
    expect(g.findCard("host").shield).toBe(0);
    expect(g.playerTwo.cardsIn("hand")).toHaveLength(0);
    expect(g.findCard(hmw(190)).zone).toBe("groundArena");
  });
  it("Jar Jar can heal either base after his controller gives a token, even to an enemy", () => {
    const g = create({
      playerOne: {
        resource: 12,
        hand: [ic(54)],
        leader: hmw(5),
        base: damagedCard("own", hmw(19), 3),
        groundArena: [hmw(116)],
      },
      playerTwo: { groundArena: [hmw(82)] },
    });
    g.playerOne.playCard(ic(54));
    g.resolveChoice(g.findCard(hmw(82)).instanceId);
    g.playerTwo.pass();
    g.playerOne.activateAbility(
      hmw(5),
      hmw(5).abilities!.findIndex((a) => a.trigger?.event === "action"),
    );
    g.resolveChoice(g.findCard(hmw(116)).instanceId);
    g.resolveChoice(ownBase(g).instanceId);
    expect(g.findCard(hmw(116)).damage).toBe(1);
    expect(ownBase(g).damage).toBe(2);
    expect(g.findCard(hmw(5)).exhausted).toBe(true);
  });
  it("General Grievous uses each mode once this phase, only for the upgrades his player plays on him", () => {
    const g = create({
      playerOne: {
        base: damagedCard("own", hmw(19), 6),
        groundArena: [ic(21)],
        resource: 24,
        hand: Array.from({ length: 5 }, (_, i) => fixtureCard("u" + i, hmw(190))),
        deck: [hmw(82), hmw(116), hmw(93)],
      },
      playerTwo: { deck: 3 },
    });
    const play = (i: number) => g.playCard("u" + i, { target: ic(21) });
    play(0);
    g.resolveChoice("experience");
    expect(g.findCard(ic(21)).experience).toBe(1);
    g.playerTwo.takeInitiative();
    play(1);
    expect(g.expectPendingChoice().options.map((o) => o.id)).toEqual(["heal", "draw"]);
    g.resolveChoice("draw");
    expect(g.findCard(hmw(82)).zone).toBe("hand");
    play(2);
    expect(g.expectPendingChoice().options.map((o) => o.id)).toEqual(["heal"]);
    g.resolveChoice("heal");
    expect(ownBase(g).damage).toBe(3);
    play(3);
    expect(g.pendingChoice).toBeUndefined();
    g.pass();
    g.resolveChoice("skip");
    g.resolveChoice("skip");
    g.playerTwo.pass();
    play(4);
    expect(g.expectPendingChoice().options).toHaveLength(3);
  });
  it("Chimaera counts existing upgrades for Experience, then counts newly added Experience for healing", () => {
    const g = create({
      playerOne: {
        resource: 18,
        base: damagedCard("damaged", hmw(19), 15),
        hand: [ic(29)],
        groundArena: [
          fixtureCard("upgraded", hmw(116), { experience: 1, shield: 1, upgrades: [hmw(190)] }),
          hmw(82),
        ],
      },
    });
    g.playerOne.playCard(ic(29));
    g.playerOne.chooseAbility("Shielded");
    expect(g.findCard("upgraded").experience).toBe(4);
    expect(g.findCard(hmw(82)).experience).toBe(0);
    expect(g.findCard(ic(29))).toMatchObject({ experience: 1, shield: 1 });
    expect(ownBase(g).damage).toBe(7);
  });
  it("Qi'ra passes on the pre-defeat Experience count after the victim has left play", () => {
    const g = create({
      playerOne: { groundArena: [hmw(93)] },
      playerTwo: { groundArena: [fixtureCard("q", ic(45), { experience: 3 }), hmw(82)] },
    });
    g.playerOne.attack(hmw(93), "q");
    expect(g.findCard("q")).toMatchObject({ zone: "discard", experience: 0 });
    g.playerTwo.resolveChoice(g.findCard(hmw(82)).instanceId);
    g.playerTwo.resolveChoice("yes");
    expect(g.findCard(hmw(82)).experience).toBe(3);
  });
  it("Nuvo Vindi sees the lost Weakness before detachment and resolves only against a defeated enemy", () => {
    const g = create({
      playerOne: { groundArena: [hmw(62), hmw(93)] },
      playerTwo: { groundArena: [fixtureCard("enemy", hmw(116), { upgrades: [weakness] })] },
    });
    g.playerOne.attack(hmw(93), "enemy");
    g.playerOne.resolveChoice("yes");
    g.resolveChoice(g.findCard(hmw(93)).instanceId);
    expect(g.findCard(hmw(93)).upgrades).toHaveLength(1);
    expect(g.findCard(hmw(62)).usedThisRound).toHaveLength(1);
  });
  it("The Great Progenitor counts the new Weakness alongside existing Weakness tokens", () => {
    const g = create({
      playerOne: { groundArena: [fixtureCard("host", hmw(67), { upgrades: [weakness] })] },
    });
    g.playerOne.attack("host", enemyBase(g).instanceId);
    g.playerOne.resolveChoice("yes");
    expect(g.findCard("host").upgrades).toHaveLength(2);
    expect(
      g.playerOne
        .cardsIn("groundArena")
        .filter((c) => g.state.definitions[c.definitionId].title === "Beast"),
    ).toHaveLength(2);
  });
});
describe("Amounts at resolution time", () => {
  it("Kelnacca spends a chosen amount then deals power damage once per complete group of three, with separate targets", () => {
    const g = create({
      playerOne: { hand: [hmw(36)], resource: 18 },
      playerTwo: { groundArena: [hmw(82), hmw(93)] },
    });
    g.playerOne.playCard(hmw(36));
    const before = g.state.players[P1].readyResources;
    const pay = g.expectPendingChoice("Choose resources to pay");
    expect(pay.options).toHaveLength(before + 1);
    g.resolveChoice("7");
    g.resolveChoice(g.findCard(hmw(82)).instanceId);
    g.resolveChoice(g.findCard(hmw(93)).instanceId);
    expect(g.pendingChoice).toBeUndefined();
    expect(g.state.players[P1].readyResources).toBe(before - 7);
    expect(g.findCard(hmw(82)).damage).toBe(4);
    expect(g.findCard(hmw(93)).damage).toBe(4);
  });
  it("Krrsantan counts all resources, including those just exhausted to play him", () => {
    const g = create({
      playerOne: { hand: [hmw(46)], resource: 9 },
      playerTwo: { groundArena: [hmw(93)], spaceArena: [hmw(270)] },
    });
    g.playerOne.playCard(hmw(46));
    g.playerOne.resolveChoice("yes");
    expect(g.expectPendingChoice().options.map((o) => o.id)).not.toContain(
      g.findCard(hmw(270)).instanceId,
    );
    g.resolveChoice(g.findCard(hmw(93)).instanceId);
    expect(g.findCard(hmw(93)).damage).toBe(6);
    expect(effectivePower(g.state, g.findCard(hmw(46)))).toBe(4);
  });
  it("Supremacy rounds down odd remaining HP on the chosen base", () => {
    const g = create({
      playerOne: { hand: [ic(110)], resource: 20 },
      playerTwo: { base: damagedCard("target", hmw(20), 7) },
    });
    g.playerOne.playCard(ic(110));
    g.resolveChoice(enemyBase(g).instanceId);
    expect(enemyBase(g).damage).toBe(18);
  });
  it("Boba can ready two resources when he defeats a defender but gets no prompt on a base hit", () => {
    for (const base of [false, true]) {
      const g = create({
        playerOne: { groundArena: [ic(146)], resource: 2, readyResources: 0 },
        playerTwo: { groundArena: [hmw(116)] },
      });
      g.playerOne.attack(ic(146), base ? enemyBase(g).instanceId : hmw(116));
      if (!base) {
        g.resolveChoice("yes");
        g.resolveChoice(g.expectPendingChoice().options[0].id);
      }
      expect(g.pendingChoice).toBeUndefined();
      expect(g.state.players[P1].readyResources).toBe(base ? 0 : 2);
    }
  });
});
