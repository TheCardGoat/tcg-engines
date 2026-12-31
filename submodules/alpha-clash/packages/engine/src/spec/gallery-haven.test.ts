import { expect, it } from "vite-plus/test";
import { getCard, action, clashCard, accessory } from "@tcg/alpha-clash-cards";
import { stagedCardData } from "@tcg/alpha-clash-cards/review";
import { Spec } from "../testing/index.ts";
import { projectState } from "../projection.ts";
import {
  gallery,
  red,
  black,
  blue,
  green,
  roundTrip,
  select,
  resolve,
  triggers,
} from "./nexus-helpers.ts";

const doom = gallery("ac2-015"),
  prince = gallery("ac2-024"),
  world = gallery("ac2-047"),
  conquest = gallery("ac2-049"),
  haven = gallery("ac2-074");
const warrior = clashCard({
  id: "test-warrior",
  name: "Warrior",
  colors: ["white"],
  affiliation: "harbinger",
  attack: 4,
  defense: 5,
  cost: { total: 0 },
});
const small = getCard("ac-ac2-056");
const relic = accessory({
  id: "test-relic",
  name: "Cheap Relic",
  subtype: "relic",
  cost: { total: 2 },
  colors: [],
  abilities: [],
});
const large = accessory({
  id: "expensive",
  name: "Expensive Relic",
  subtype: "relic",
  cost: { total: 3 },
  colors: [],
  abilities: [],
});
const pain = action({
  id: "test-pain",
  name: "Pain",
  subtype: "basic",
  cost: { total: 0 },
  colors: [],
  effects: [{ type: "loseHealth", controller: "friendly", amount: 1 }],
});
const slay = action({
  ...pain,
  id: "slay",
  name: "Slay",
  effects: [
    {
      type: "defeat",
      target: { type: "card", zones: ["clash"], cardTypes: ["clash"], chosen: true },
    },
  ],
});
const definitions = [...stagedCardData, warrior, relic, large, pain, slay];
it.each(["player-one", "player-two"] as const)(
  "AC2-074 FAC lets %s choose a qualifying Relic first, before either draw or mulligan",
  (activePlayer) => {
    const other = activePlayer === "player-one" ? "player-two" : "player-one";
    const start = {
      contender: haven,
      deck: [relic, large, red, green, blue, black, red, green, blue, black, green, red],
    };
    let g = Spec.fromFixture({
      definitions,
      playerOne: start,
      playerTwo: start,
      activePlayer,
      turnNumber: 1,
      phase: { name: "setup" },
      prepareOpeningHands: true,
    });
    const beforeDraw = (seat: typeof activePlayer) => {
      expect(g.playerOne.handCount()).toBe(0);
      expect(g.playerTwo.handCount()).toBe(0);
      const c = g.state.pendingChoices[0];
      if (c?.kind !== "modal") throw Error("Missing Relic search");
      expect(c.playerId).toBe(seat);
      expect(c.options.map((o) => o.label)).toEqual([relic.name, "Done"]);
      const views = (
        [seat, seat === activePlayer ? other : activePlayer, "spectator"] as const
      ).map((v) => projectState(g.state, v));
      expect(views.map((view) => view.pendingChoices.length)).toEqual([1, 0, 0]);
      const offered = g.asPlayer(seat).at(relic, "deck").instanceId;
      expect(
        views.map((view) => view.cards.find((c) => c.instanceId === offered)?.definitionId ?? null),
      ).toEqual([relic.id, null, null]);
      expect(g.fail({ type: "declareMulligan", playerId: seat, take: false })).toBeTruthy();
    };
    beforeDraw(activePlayer);
    select(g, relic.name);
    g = roundTrip(g);
    expect(g.asPlayer(activePlayer).zone(relic)).toBe("accessory");
    beforeDraw(other);
    select(g, "Done");
    expect(g.playerOne.handCount()).toBe(8);
    expect(g.playerTwo.handCount()).toBe(8);
    expect(g.asPlayer(other).zone(relic)).not.toBe("accessory");
    expect(g.state.openingQueue).toBeUndefined();
    g.asPlayer(activePlayer).declareMulligan(false);
    g.asPlayer(other).declareMulligan(false);
    g.run({ type: "startGame" });
    expect(g.state.phase.name).toBe("expansion");
  },
);
it("AC2-074 may put only one Collection counter across two health losses that turn", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { contender: haven, accessory: [relic], hand: [pain, pain] },
  });
  g.playerOne.play(pain);
  triggers(g);
  resolve(g, "yes");
  g.playerOne.play(pain);
  triggers(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerOne.at(relic, "accessory").counters).toEqual({ collection: 1 });
});
it.each([12, 13])(
  "AC2-074 bottom-decks exactly the revealed random card only at 12 or lower (%i)",
  (health) => {
    const g = Spec.fromFixture({
      definitions,
      playerTwo: { contender: haven, health },
      playerOne: { hand: [slay, pain, red], deck: [green, blue] },
    });
    g.playerOne.endTurn();
    triggers(g);
    expect(g.playerOne.handCount()).toBe(health === 12 ? 2 : 3);
    const deck = g.state.deckOrder["player-one"];
    const bottom = deck[deck.length - 1];
    const name = g.state.definitions[g.state.cards[bottom].definitionId].name;
    const shown = g.state.moveLog.filter(
      (e) => e.type === "effect.reveal" && e.message.includes(name) && e.public,
    );
    expect(shown.length).toBe(health === 12 ? 1 : 0);
  },
);
it("AC2-015 keeps X through Standby until the incoming Clash enters, with a specific black resource", () => {
  let g = Spec.fromFixture({
    definitions,
    playerOne: { hand: [warrior] },
    playerTwo: { accessory: [{ card: doom, faceDown: true }], resource: [black, green] },
  });
  g.playerOne.play(warrior);
  g.run({
    type: "respond",
    playerId: "player-two",
    cardId: g.playerTwo.at(doom, "accessory").instanceId,
    xValue: 2,
  });
  g = roundTrip(g);
  triggers(g);
  expect(g.playerOne.atk(warrior)).toBe(2);
  expect(g.playerOne.dfn(warrior)).toBe(3);
  g.playerOne.endTurn();
  triggers(g);
  expect(g.playerOne.dfn(warrior)).toBe(5);
});
it.each([true, false])(
  "AC2-047 accepts fewer than X targets with Portal open and offers a Portal activation even without returning anything (%s)",
  (portalOpen) => {
    const g = Spec.fromFixture({
      definitions,
      portalOpen,
      playerOne: { clash: [warrior, { card: small, ready: false }] },
      playerTwo: { hand: [world], resource: [green, green] },
    });
    g.playerOne.attack(warrior, g.playerTwo.contender());
    const cmd = {
      type: "respond" as const,
      playerId: "player-two" as const,
      cardId: g.playerTwo.hand(world).instanceId,
      xValue: 2,
    };
    const targetId = g.playerOne.at(small, "clash").instanceId;
    if (!portalOpen) expect(g.fail({ ...cmd, targetId })).toBeTruthy();
    g.run({ ...cmd, targetId: portalOpen ? targetId : undefined });
    triggers(g);
    resolve(g, "yes");
    expect(g.playerOne.zone(small)).toBe(portalOpen ? "hand" : "clash");
    expect(g.state.portalOpen).toBe(!portalOpen);
  },
);
it("AC2-024 draws after an opposing defeat in the Primary Phase and engages to pay", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { contender: prince, hand: [slay], deck: [green, blue] },
    playerTwo: { clash: [warrior] },
  });
  g.playerOne.play(slay, warrior);
  triggers(g);
  resolve(g, "yes");
  triggers(g);
  expect(g.playerOne.zone(green)).toBe("hand");
  expect(g.playerOne.ready(g.playerOne.contender())).toBe(false);
});
it("AC2-024 requires a discard, derives X from payment, and rejects a second activation", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { contender: prince, health: 12, hand: [blue, green, black] },
    playerTwo: { clash: [warrior] },
  });
  const cmd = {
    type: "activateAbility" as const,
    playerId: "player-one" as const,
    cardId: g.playerOne.contender().instanceId,
    abilityIndex: 1,
    targetId: g.playerTwo.at(warrior, "clash").instanceId,
  };
  const ids = [blue, green].map((c) => g.playerOne.hand(c).instanceId);
  expect(g.fail(cmd)).toMatch(/discard/i);
  expect(g.fail({ ...cmd, discardCostIds: [ids[0], ids[0]] })).toMatch(/discard/i);
  expect(g.fail({ ...cmd, discardCostIds: ids, xValue: 5 })).toBeTruthy();
  expect(g.playerOne.handCount()).toBe(3);
  g.run({ ...cmd, discardCostIds: ids });
  triggers(g);
  expect(g.playerTwo.atk(warrior)).toBe(1);
  expect(g.playerTwo.dfn(warrior)).toBe(2);
  expect(g.playerOne.handCount()).toBe(1);
  expect(g.fail({ ...cmd, discardCostIds: [g.playerOne.hand(black).instanceId] })).toMatch(/turn/i);
});
it("AC2-049 empowers Conquest on its own turn and pays for a Victory draw", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { contender: conquest, clash: [small, warrior], deck: [red, green] },
    playerTwo: { clash: [{ card: blue, ready: false }] },
  });
  const a = g.playerOne;
  const power = a.atk(small);
  a.attack(warrior, blue);
  g.clashToDamage();
  triggers(g);
  resolve(g, "yes");
  triggers(g);
  expect(a.ready(a.contender())).toBe(false);
  expect(a.zone(red)).toBe("hand");
  a.endTurn();
  triggers(g);
  expect(a.atk(small)).toBe(power - 1);
});
it("AC2-049 declares a ready friendly payment first and a distinct opposing target second", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { contender: conquest, health: 10, clash: [small] },
    playerTwo: { clash: [warrior] },
  });
  const a = g.playerOne;
  expect(a.activateFail(a.contender(), 2, warrior)).toBeTruthy();
  expect(a.ready(small)).toBe(true);
  a.activate(a.contender(), 2, small, undefined, [warrior]);
  triggers(g);
  expect(a.ready(small)).toBe(false);
  expect(g.playerTwo.ready(warrior)).toBe(false);
});
