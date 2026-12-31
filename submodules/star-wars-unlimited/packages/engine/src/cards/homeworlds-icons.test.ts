import { allCards, getCardBySetCode } from "@tcg/star-wars-unlimited-cards";
import { describe, expect, it } from "vite-plus/test";
import { effectiveHp, effectivePower } from "../state.ts";
import { P1, P2, SwuTestEngine, fixtureCard, damagedCard } from "../testing/index.ts";

const hmw = (n: number) => getCardBySetCode("HMW_" + String(n).padStart(3, "0"));
const ic = (n: number) => getCardBySetCode("IC27_" + String(n).padStart(3, "0"));
const fortifications = allCards.filter(
  (c) => c.setId?.set === "HMW" && c.keywords?.includes("fortify"),
);

describe("Homeworlds and Icons 2027", () => {
  it("finds all 15 printed Fortify upgrades", () => expect(fortifications).toHaveLength(15));
  it.each(fortifications)("CR 7.5.21 $title attaches only to the owner's base", (upgrade) => {
    const e = SwuTestEngine.fromFixture({
      playerOne: { resource: 16, hand: [upgrade], groundArena: [hmw(82)] },
    });
    const own = e.playerOne.cardsIn("base")[0];
    const other = e.playerTwo.cardsIn("base")[0];
    const id = e.findCard(upgrade).instanceId;
    for (const target of [hmw(82), other]) {
      e.expectFailure(() => e.playCard(upgrade, { target }));
      expect(e.findCard(id).zone).toBe("hand");
      expect(e.findCard(target).upgrades).toEqual([]);
    }
    e.playerOne.playCard(upgrade);
    expect(own.upgrades).toEqual([id]);
    expect(e.findCard(id).zone).toBe("base");
  });
  it("attaches without a unit and a later unit can defeat the upgrade, but cannot attack it", () => {
    const e = SwuTestEngine.fromFixture({
      playerOne: { resource: 16, hand: [hmw(172)], deck: [hmw(82)] },
      playerTwo: { resource: 16, hand: [hmw(270)], groundArena: [hmw(93)] },
    });
    const own = e.playerOne.cardsIn("base")[0];
    e.playerOne.playCard(hmw(172));
    expect(e.findCard(hmw(82)).zone).toBe("hand");
    e.expectFailure(() => e.playerTwo.attack(hmw(93), hmw(172)));
    e.playerTwo.playCard(hmw(270));
    e.playerTwo.resolveChoice("yes");
    expect(e.findCard(hmw(172)).zone).toBe("discard");
    expect(own.upgrades).toEqual([]);
  });
  it("does not mistake non-Vehicle for Vehicle or retrigger a prior play", () => {
    const e = SwuTestEngine.fromFixture({
      playerOne: {
        resource: 16,
        hand: [hmw(37)],
        groundArena: [damagedCard("vehicle", hmw(93), 4), damagedCard("other", hmw(82), 5)],
      },
      playerTwo: { resource: 16, hand: [hmw(116)] },
    });
    e.playerOne.playCard(hmw(37));
    expect(
      e.playerOne.expectPendingChoice("Choose damage to heal").options.map((o) => o.id),
    ).toEqual(["0", "1", "2", "3"]);
    e.playerOne.resolveChoice("3");
    expect(e.findCard("vehicle").damage).toBe(4);
    expect(e.findCard("other").damage).toBe(2);
    e.playerTwo.playCard(hmw(116));
    expect(e.findCard("other").damage).toBe(2);
  });
  it("selects exactly one eligible non-leader instance, even with repeated printings", () => {
    const e = SwuTestEngine.fromFixture({
      playerOne: { resource: 16, hand: [hmw(102)] },
      playerTwo: {
        groundArena: [
          hmw(174),
          hmw(1),
          fixtureCard("first", hmw(82)),
          fixtureCard("second", hmw(82)),
        ],
      },
    });
    e.playerOne.playCard(hmw(102));
    expect(e.expectPendingChoice("Choose a target").options.map((o) => o.id)).toEqual([
      "first",
      "second",
    ]);
    e.expectFailure(() => e.playerOne.resolveChoice(e.findCard(hmw(174)).instanceId));
    e.playerOne.resolveChoice("second");
    expect(e.findCard("second").zone).toBe("discard");
    expect(e.findCard("first").zone).toBe("groundArena");
  });
  it("checks remaining HP and excludes healthy or leader units", () => {
    const e = SwuTestEngine.fromFixture({
      playerOne: { resource: 16, hand: [hmw(86)] },
      playerTwo: {
        groundArena: [hmw(82), damagedCard("one", hmw(93), 7), damagedCard("leader", hmw(1), 5)],
      },
    });
    e.playerOne.playCard(hmw(86));
    e.playerOne.resolveChoice("yes");
    expect(e.findCard("one").zone).toBe("discard");
    expect(e.findCard("leader").zone).toBe("groundArena");
    expect(e.findCard(hmw(82)).zone).toBe("groundArena");
  });
  it("rechecks effective power after an upgrade and detaches it when the host leaves play", () => {
    const e = SwuTestEngine.fromFixture({
      playerOne: { resource: 16, hand: [ic(93)], groundArena: [hmw(135)] },
      playerTwo: { resource: 16, hand: [hmw(238)] },
    });
    e.playCard(ic(93), { target: hmw(135) });
    expect(effectivePower(e.state, e.findCard(hmw(135)))).toBe(6);
    e.playerTwo.playCard(hmw(238));
    expect(e.findCard(hmw(135)).zone).toBe("hand");
    expect(e.findCard(hmw(135)).upgrades).toEqual([]);
    expect(e.findCard(ic(93)).zone).toBe("discard");
  });
  it("CR 3.7.17 creates two ground Beasts and readies one", () => {
    const e = SwuTestEngine.fromFixture({ playerOne: { resource: 16, hand: [hmw(195)] } });
    e.playerOne.playCard(hmw(195));
    const beasts = e.playerOne.cardsIn("groundArena");
    expect(beasts).toHaveLength(2);
    expect(beasts.filter((b) => b.exhausted)).toHaveLength(1);
    for (const beast of beasts) {
      const def = e.state.definitions[beast.definitionId];
      expect(def.title).toBe("Beast");
      expect(def.traits).toEqual(["creature"]);
      expect(def.aspects ?? []).toEqual([]);
      expect([effectivePower(e.state, beast), effectiveHp(e.state, beast)]).toEqual([3, 3]);
    }
  });
  it("creates a Beast, heals, and draws in order", () => {
    const e = SwuTestEngine.fromFixture({
      playerOne: { resource: 16, hand: [hmw(272)], deck: [hmw(82)] },
    });
    const base = e.playerOne.cardsIn("base")[0];
    base.damage = 5;
    e.playerOne.playCard(hmw(272));
    expect(e.findCard("Beast").exhausted).toBe(true);
    expect(base.damage).toBe(2);
    expect(e.findCard(hmw(82)).zone).toBe("hand");
    expect(
      e.state.moveLog
        .filter((entry) => /^effect\.(createToken|heal|draw)$/.test(entry.type))
        .map((entry) => entry.type),
    ).toEqual(["effect.createToken", "effect.heal", "effect.draw"]);
  });
  it("creates a Beast for the specified opponent", () => {
    const e = SwuTestEngine.fromFixture({ playerOne: { resource: 16, hand: [hmw(152)] } });
    e.playerOne.playCard(hmw(152));
    expect(e.findCard("Beast").controller).toBe(P2);
    expect(e.findCard("Beast").exhausted).toBe(true);
  });
  it("CR 3.7.16 stacks two Weakness tokens on the stolen unit", () => {
    const e = SwuTestEngine.fromFixture({
      playerOne: { resource: 16, hand: [hmw(110)] },
      playerTwo: { groundArena: [hmw(128), hmw(174)] },
    });
    e.playerOne.playCard(hmw(110));
    e.playerOne.resolveChoice("yes");
    const taken = e.findCard(hmw(128));
    expect([taken.owner, taken.controller, taken.upgrades.length]).toEqual([P2, P1, 2]);
    expect([effectivePower(e.state, taken), effectiveHp(e.state, taken)]).toEqual([2, 3]);
    expect(e.findCard(hmw(174)).controller).toBe(P2);
  });
  it("defeats a unit at zero HP and sets aside both token upgrades", () => {
    const e = SwuTestEngine.fromFixture({
      playerOne: { resource: 16, hand: [hmw(110)] },
      playerTwo: { spaceArena: [ic(169)] },
    });
    e.playerOne.playCard(hmw(110));
    e.playerOne.resolveChoice("yes");
    expect(e.findCard(ic(169)).zone).toBe("discard");
    expect(e.findCard(ic(169)).upgrades).toEqual([]);
    expect(e.cardsIn("outsideTheGame")).toHaveLength(2);
  });
  it("returns a unit with a Weakness to its owner at regroup", () => {
    const e = SwuTestEngine.fromFixture({
      playerOne: { resource: 16, hand: [hmw(199)] },
      playerTwo: { resource: 16, hand: [hmw(200)] },
    });
    e.playerOne.playCard(hmw(199));
    const beast = e.findCard("Beast");
    e.playerOne.resolveChoice(beast.instanceId);
    expect(effectiveHp(e.state, beast)).toBe(2);
    e.playerTwo.playCard(hmw(200));
    expect(beast.controller).toBe(P2);
    e.playerOne.pass();
    e.playerTwo.pass();
    expect(e.state.phase).toBe("regroup");
    expect(beast.controller).toBe(P1);
  });
  it("limits Soulless One to its chosen ground unit while the source stays in play", () => {
    const e = SwuTestEngine.fromFixture({
      playerOne: { resource: 16, hand: [ic(19)] },
      playerTwo: {
        resource: 16,
        hand: [ic(30)],
        groundArena: [hmw(93), hmw(174)],
        spaceArena: [ic(169)],
      },
    });
    e.playerOne.playCard(ic(19));
    expect(e.expectPendingChoice().options).toHaveLength(2);
    e.playerOne.resolveChoice(e.findCard(hmw(93)).instanceId);
    expect(effectivePower(e.state, e.findCard(hmw(93)))).toBe(5);
    expect(effectivePower(e.state, e.findCard(hmw(174)))).toBe(6);
    e.playerTwo.playCard(ic(30));
    e.playerTwo.resolveChoice(e.findCard(ic(19)).instanceId);
    expect(e.findCard(ic(19)).zone).toBe("discard");
    expect(effectivePower(e.state, e.findCard(hmw(93)))).toBe(8);
    expect(e.playerTwo.cardsIn("base")[0].damage).toBe(ic(19).power);
  });
});
