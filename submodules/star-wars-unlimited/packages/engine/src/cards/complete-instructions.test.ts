import { getCardBySetCode } from "@tcg/star-wars-unlimited-cards";
import { describe, expect, it } from "vite-plus/test";
import { P1, P2, SwuTestEngine, fixtureCard, damagedCard } from "../testing/index.ts";
import { effectiveKeywords, effectivePower } from "../state.ts";
const hmw = (n: number) => getCardBySetCode("HMW_" + String(n).padStart(3, "0"));
const ic = (n: number) => getCardBySetCode("IC27_" + String(n).padStart(3, "0"));
const create = SwuTestEngine.fromFixture;
const enemyBase = (g: SwuTestEngine) => g.playerTwo.cardsIn("base")[0];

const ownBase = (g: SwuTestEngine) => g.playerOne.cardsIn("base")[0];
describe("Complete printed instructions and target choice", () => {
  it("Boss Nass exchanges one friendly Gungan Shield for a shielded Beast and leaves the unit alive", () => {
    const g = create({
      playerOne: {
        resource: 12,
        hand: [hmw(77)],
        groundArena: [
          fixtureCard("gungan", hmw(72), { shield: 2 }),
          fixtureCard("other", hmw(82), { shield: 1 }),
        ],
      },
    });
    g.playerOne.playCard(hmw(77));
    g.playerOne.resolveChoice("yes");
    expect(g.findCard("gungan")).toMatchObject({ shield: 1, zone: "groundArena" });
    expect(g.findCard("other").shield).toBe(1);
    const beasts = g.playerOne
      .cardsIn("groundArena")
      .filter((c) => g.state.definitions[c.definitionId].title === "Beast");
    expect(beasts).toHaveLength(1);
    expect(beasts[0].shield).toBe(1);
  });
  it("Poacher's Starfighter defeats itself then deals one to the Beast it created", () => {
    const g = create({ playerOne: { resource: 10, hand: [hmw(153)] } });
    g.playerOne.playCard(hmw(153));
    g.playerOne.resolveChoice("yes");
    expect(g.findCard(hmw(153)).zone).toBe("discard");
    expect(g.playerOne.cardsIn("groundArena")[0].damage).toBe(1);
  });
  it("Radiant VII takes damage before gaining a Shield", () => {
    const g = create({ playerOne: { resource: 12, hand: [hmw(79)] } });
    g.playerOne.playCard(hmw(79));
    g.playerOne.resolveChoice("yes");
    expect(g.findCard(hmw(79))).toMatchObject({ damage: 3, shield: 1 });
  });
  it("Fambaa adds a Shield only in the ground arena, only if missing", () => {
    const g = create({
      playerOne: {
        resource: 12,
        hand: [hmw(80)],
        groundArena: [fixtureCard("has", hmw(72), { shield: 1 }), hmw(82)],
        spaceArena: [hmw(270)],
      },
    });
    g.playerOne.playCard(hmw(80));
    expect(g.findCard("has").shield).toBe(1);
    expect(g.findCard(hmw(82)).shield).toBe(1);
    expect(g.findCard(hmw(270)).shield).toBe(0);
  });
  it("Dooku's base heal is conditional on a successful ready and uses the other unit's cost", () => {
    for (const tapped of [true, false]) {
      const g = create({
        playerOne: {
          resource: 16,
          hand: [hmw(42)],
          base: damagedCard("own", hmw(19), 10),
          groundArena: [fixtureCard("other", hmw(93), { exhausted: tapped })],
        },
      });
      g.playerOne.playCard(hmw(42));
      g.resolveChoice("yes");
      if (tapped) g.resolveChoice(ownBase(g).instanceId);
      expect(g.findCard("other").exhausted).toBe(false);
      expect(g.pendingChoice).toBeUndefined();
      expect(ownBase(g).damage).toBe(tapped ? 3 : 10);
    }
  });
  it("Third Sister hands each optional damage effect to the previous target's controller", () => {
    const g = create({
      playerOne: { resource: 14, hand: [hmw(51)], groundArena: [hmw(82)] },
      playerTwo: { groundArena: [hmw(93)] },
    });
    g.playerOne.playCard(hmw(51));
    g.playerOne.resolveChoice("yes");
    g.playerOne.resolveChoice(g.findCard(hmw(93)).instanceId);
    expect(g.findCard(hmw(93)).damage).toBe(2);
    g.playerTwo.expectPendingChoice("Deal 3 damage?");
    g.expectFailure(() => g.playerOne.resolveChoice("yes"));
    g.playerTwo.resolveChoice("yes");
    g.playerTwo.resolveChoice(g.findCard(hmw(82)).instanceId);
    expect(g.findCard(hmw(82)).damage).toBe(3);
    g.playerOne.expectPendingChoice("Deal 4 damage?");
    g.playerOne.resolveChoice("yes");
    g.playerOne.resolveChoice(g.findCard(hmw(93)).instanceId);
    expect(g.findCard(hmw(93)).damage).toBe(6);
    expect(g.activePlayerId).toBe(P2);
  });
  it("C-3PO independently allows the Rebel bonus after declining an Ewok bonus", () => {
    const g = create({
      playerOne: { resource: 10, hand: [hmw(255)], groundArena: [hmw(116), hmw(121)] },
    });
    g.playerOne.playCard(hmw(255));
    g.playerOne.resolveChoice("no");
    g.playerOne.resolveChoice("yes");
    expect(g.expectPendingChoice().options.map((o) => o.id)).not.toContain(
      g.findCard(hmw(116)).instanceId,
    );
    g.resolveChoice(g.findCard(hmw(121)).instanceId);
    expect(effectivePower(g.state, g.findCard(hmw(121)))).toBe(9);
    expect(effectivePower(g.state, g.findCard(hmw(116)))).toBe(2);
  });
  it("Intelligence Agency looks at, discards from and replaces a card in the opponent's hand", () => {
    const g = create({
      playerOne: { resource: 9, hand: [hmw(205)] },
      playerTwo: { hand: [hmw(116), hmw(82)], deck: [hmw(93)] },
    });
    g.playerOne.playCard(hmw(205));
    const card = g.findCard(hmw(82));
    expect(g.getProjectedState(P1).choice?.inspected).toContain(card.instanceId);
    expect(g.getProjectedState(P2).choice).toBeUndefined();
    g.playerOne.resolveChoice(card.instanceId);
    expect(card.zone).toBe("discard");
    expect(g.findCard(hmw(93)).zone).toBe("hand");
    expect(g.getProjectedState(P1).cards.some((c) => c.title === hmw(93).title)).toBe(false);
  });
  it("upgraded means a real attachment or an Experience or Shield token", () => {
    const g = create({
      playerOne: { groundArena: [hmw(64), hmw(116)] },
      playerTwo: {
        groundArena: [
          fixtureCard("exp", hmw(82), { experience: 1 }),
          fixtureCard("gear", hmw(93), { upgrades: [hmw(190)] }),
        ],
      },
    });
    g.playerOne.attack(hmw(64), enemyBase(g).instanceId);
    g.resolveChoice("yes");
    expect(
      g
        .expectPendingChoice()
        .options.map((o) => o.id)
        .sort(),
    ).toEqual(["exp", "gear"]);
    g.resolveChoice("gear");
    expect(g.findCard("gear").damage).toBe(1);
  });
});
describe("Icons 2027 · resolve every clause", () => {
  it("Tarkin boosts only friendly Sentinels", () => {
    const g = create({
      playerOne: { groundArena: [ic(23), hmw(75), hmw(116)] },
      playerTwo: { groundArena: [hmw(89)] },
    });
    expect(effectivePower(g.state, g.findCard(hmw(75)))).toBe(hmw(75).power! + 1);
    expect(effectivePower(g.state, g.findCard(hmw(89)))).toBe(hmw(89).power);
    expect(effectivePower(g.state, g.findCard(hmw(116)))).toBe(2);
  });
  it("Avenger hits every other unit in both arenas, including opposing units", () => {
    const g = create({
      playerOne: { resource: 16, hand: [ic(28)], groundArena: [hmw(116)] },
      playerTwo: { spaceArena: [hmw(270)], groundArena: [hmw(82)] },
    });
    g.playerOne.playCard(ic(28));
    expect(g.findCard(ic(28)).damage).toBe(0);
    for (const unit of [hmw(116), hmw(270), hmw(82)]) expect(g.findCard(unit).damage).toBe(1);
  });
  it("Pryde excludes a lower power ally and allows the player to break a tie", () => {
    const g = create({
      playerOne: { groundArena: [hmw(93)] },
      playerTwo: {
        groundArena: [ic(56), hmw(82), fixtureCard("a", hmw(116)), fixtureCard("b", hmw(116))],
      },
    });
    g.playerOne.attack(hmw(93), ic(56));
    expect(
      g.playerTwo
        .expectPendingChoice()
        .options.map((o) => o.id)
        .sort(),
    ).toEqual(["a", "b"]);
    g.playerTwo.resolveChoice("b");
    expect(g.findCard("b").experience).toBe(1);
  });
  it("power is checked after granting the Experience token", () => {
    const g = create({
      playerOne: { groundArena: [ic(70)], spaceArena: [hmw(203)], deck: [hmw(82)] },
    });
    g.playerOne.activateAbility(
      ic(70),
      ic(70).abilities!.findIndex((a) => a.trigger?.event === "action"),
    );
    expect(g.findCard(hmw(203)).experience).toBe(1);
    expect(g.findCard(hmw(82)).zone).toBe("hand");
  });
  it("BB-8 deals damage only if damage was healed", () => {
    for (const damage of [0, 1]) {
      const g = create({
        playerOne: { groundArena: [ic(31), fixtureCard("other", hmw(116), { damage })] },
        playerTwo: { groundArena: [hmw(82)] },
      });
      g.playerOne.attack(ic(31), enemyBase(g).instanceId);
      g.resolveChoice("other");
      expect(g.findCard("other").damage).toBe(0);
      expect(g.findCard(hmw(82)).damage).toBe(damage);
    }
  });
  it("Snoke draws only for friendly units defeated by this damage", () => {
    const g = create({
      playerOne: {
        resource: 16,
        hand: [ic(109)],
        groundArena: [hmw(116), hmw(82)],
        spaceArena: [hmw(270)],
        deck: 4,
      },
      playerTwo: { groundArena: [ic(189)] },
    });
    g.playerOne.playCard(ic(109));
    expect(g.playerOne.cardsIn("hand")).toHaveLength(2);
    expect(g.findCard(ic(189)).zone).toBe("discard");
    expect(g.findCard(hmw(82)).damage).toBe(4);
  });
  it("Sabine discards two from the chosen deck then deals the absolute cost difference", () => {
    const g = create({
      playerOne: { resource: 12, hand: [ic(119)], deck: 3 },
      playerTwo: { groundArena: [hmw(82)], deck: [hmw(116), hmw(93), hmw(270)] },
    });
    g.playerOne.playCard(ic(119));
    g.playerOne.resolveChoice("opponent");
    g.playerOne.resolveChoice("yes");
    g.playerOne.resolveChoice(g.findCard(hmw(82)).instanceId);
    expect(g.findCard(hmw(82)).damage).toBe(5);
    expect(g.playerOne.cardsIn("deck")).toHaveLength(3);
    expect(g.playerTwo.cardsIn("discard")).toHaveLength(2);
  });
  it("Jyn respects combined cost and gives Saboteur to exactly the selected units", () => {
    const g = create({
      playerOne: {
        resource: 16,
        hand: [ic(123)],
        groundArena: [
          fixtureCard("ally", hmw(116), { exhausted: true }),
          fixtureCard("other", hmw(93), { exhausted: true }),
        ],
        spaceArena: [fixtureCard("star", hmw(270), { exhausted: true })],
      },
    });
    g.playerOne.playCard(ic(123));
    g.resolveChoice("ally");
    const options = g.expectPendingChoice("Choose cards").options.map((o) => o.id);
    expect(options).not.toContain("other");
    g.resolveChoice("star");
    for (const id of ["ally", "star"]) {
      expect(g.findCard(id).exhausted).toBe(false);
      expect(effectiveKeywords(g.state, g.findCard(id))).toContain("saboteur");
    }
    expect(g.findCard("other").exhausted).toBe(true);
  });
  it("Leia's second choice must be in the first arena and within the remaining cost", () => {
    const g = create({
      playerOne: { resource: 12, hand: [ic(159)], groundArena: [fixtureCard("first", hmw(116))] },
      playerTwo: {
        groundArena: [fixtureCard("same", hmw(82)), fixtureCard("large", hmw(93))],
        spaceArena: [fixtureCard("space", ic(15))],
      },
    });
    g.playerOne.playCard(ic(159));
    g.resolveChoice("first");
    expect(
      g
        .expectPendingChoice()
        .options.map((o) => o.id)
        .sort(),
    ).toEqual(["done", "same"]);
    g.expectFailure(() => g.resolveChoice("space"));
    g.resolveChoice("same");
    expect(g.findCard("same").exhausted).toBe(true);
    expect(g.findCard("first").exhausted).toBe(true);
  });
  it("Jar Jar discards from his own deck, applying the power boost to exactly that attack", () => {
    for (const [top, n] of [
      [hmw(116), 1],
      [hmw(203), 5],
    ] as const) {
      const g = create({ playerOne: { groundArena: [ic(187)], deck: [top] } });
      g.playerOne.attack(ic(187), enemyBase(g).instanceId);
      expect(g.findCard(top).zone).toBe("discard");
      expect(enemyBase(g).damage).toBe(n);
      expect(effectivePower(g.state, g.findCard(ic(187)))).toBe(1);
    }
  });
});
