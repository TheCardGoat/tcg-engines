import { expect, it } from "vite-plus/test";
import { getCard, hawk, action } from "@tcg/alpha-clash-cards";
import { stagedCardData } from "@tcg/alpha-clash-cards/review";
import { Spec, HUNTERS_DECK } from "../testing/index.ts";
import { getDefinition } from "../index.ts";
import { startingContenderDefinition, validateDeckForCatalog } from "../state.ts";
import {
  roundTrip,
  staged,
  white,
  blue,
  black,
  green,
  spent,
  settle,
  triggers,
  select,
  resolve,
  tokens,
} from "./nexus-helpers.ts";

const guardian = staged(108),
  attack = staged(34),
  fast = staged(45),
  irritated = staged(47),
  threat = staged(48),
  graft = staged(112),
  withdraw = staged(123),
  entity = staged(42),
  path = staged(27),
  wings = staged(100),
  shield = staged(29),
  heavy = staged(190),
  ally = staged(120);
const test = action({
  id: "poke",
  name: "Test poke",
  cost: { total: 0 },
  colors: [],
  subtype: "basic",
  effects: [
    {
      type: "addCounters",
      amount: 1,
      counter: "bounty",
      target: { type: "contender", controller: "friendly" },
    },
    {
      type: "dealDamage",
      amount: 2,
      damageType: "non-clash",
      target: { type: "contender", controller: "friendly" },
    },
  ],
});
const spawn = action({
  id: "spawn",
  name: "Token",
  cost: { total: 0 },
  colors: [],
  subtype: "basic",
  effects: [
    {
      type: "createTokens",
      token: {
        name: "Synthorian",
        cardType: "clash",
        attack: 0,
        defense: 1,
        colors: ["green"],
        planet: "Synthoria",
      },
      amount: 1,
      controller: "friendly",
    },
  ],
});
const definitions = [...stagedCardData, test, spawn];
it.each([guardian, attack])(
  "100.2g.1 and 711 start the Sentinel face and allow restrictions on both sides ($name)",
  (face) => {
    const byId = Object.fromEntries(definitions.map((d) => [d.id, d]));
    expect(startingContenderDefinition(byId, face.id)).toBe(guardian);
    const check = (n: number) =>
      validateDeckForCatalog(
        {
          contenderId: face.id,
          deckIds: HUNTERS_DECK.map((c) => c.id),
          sideboardIds: [staged(n).id],
        },
        (id) => byId[id] ?? getCard(id),
      );
    for (const n of [9, 36, 43]) expect(check(n)).toBeNull();
    for (const n of [33, 86]) expect(check(n)).toMatch(/100.2g/);
  },
);
it("711 flips the same Contender at turn start, then after damage, preserving status, counters and health", () => {
  let g = Spec.fromFixture({
    definitions,
    activePlayer: "player-two",
    playerOne: { contender: guardian, health: 14, hand: [test], clash: [graft] },
  });
  const id = g.playerOne.contender().instanceId;
  g.playerTwo.endTurn();
  triggers(g);
  resolve(g, "yes");
  triggers(g);
  expect(g.playerOne.contender().definitionId).toBe(attack.id);
  g.playerOne.pass();
  g.playerOne.attack(g.playerOne.contender(), g.playerTwo.contender());
  g.clashToDamage();
  triggers(g);
  expect(g.state.pendingChoices[0]?.sourceId).toBe(id);
  resolve(g, "no");
  triggers(g);
  const before = g.playerOne.health();
  expect(g.playerOne.contender().ready).toBe(false);
  g.playerOne.play(test);
  triggers(g);
  g = roundTrip(g);
  resolve(g, "yes");
  triggers(g);
  expect(g.playerOne.contender()).toMatchObject({
    instanceId: id,
    definitionId: guardian.id,
    ready: false,
    counters: { bounty: 1 },
  });
  expect(g.playerOne.health()).toBe(before - 2);
  expect(getDefinition(g.state, id).colors).toEqual(["blue"]);
});
it("108 discards one to create a Synthorian and checks hand size against Synthoria for its Action", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { contender: guardian, hand: [path], clash: [ally] },
  });
  const id = g.playerOne.contender();
  g.playerOne.activate(id, 1);
  triggers(g);
  if (g.state.pendingChoices.length) resolve(g, g.playerOne.hand(path).instanceId);
  expect(g.playerOne.zone(path)).toBe("oblivion");
  expect(tokens(g, "Synthorian")).toHaveLength(1);
  g.playerOne.activate(g.playerOne.contender(), 2);
  triggers(g);
  expect(g.playerOne.handCount()).toBe(1);
  expect(g.playerOne.activateFail(g.playerOne.contender(), 2)).toBeTruthy();
});
it.each([graft, wings])(
  "108 puts the selected card directly into play attached, without using Graft ($name)",
  (choice) => {
    let g = Spec.fromFixture({
      definitions,
      playerOne: { clash: [hawk] },
      playerTwo: {
        contender: guardian,
        health: 12,
        clash: [ally],
        accessory: [shield],
        hand: [graft, wings, heavy, path],
      },
    });
    g.playerOne.attack(hawk, g.playerTwo.contender());
    g.playerTwo.activate(g.playerTwo.contender(), 3);
    triggers(g);
    select(g, shield.name);
    triggers(g);
    g = roundTrip(g);
    const p = g.state.pendingChoices[0];
    if (p?.kind !== "modal") throw Error("Expected attach");
    expect(p.options).toHaveLength(3);
    expect(
      p.options.every((o) => !o.label.includes(heavy.name) && !o.label.includes(path.name)),
    ).toBe(true);
    select(g, choice.name);
    triggers(g);
    const host = g.playerTwo.at(ally, "clash").instanceId;
    const card = g.playerTwo.at(choice, "clash");
    expect(card.attachedTo).toBe(host);
    expect(getDefinition(g.state, card.instanceId).cardType).toBe("accessory");
    expect(g.playerTwo.zone(shield)).toBe("oblivion");
    expect(g.state.graftActivationsThisTurn?.["player-two"]).toBeUndefined();
  },
);
it.each([false, true])(
  "34 first Graft can waive one pip then Temper even if later Grafts are possible (decline %s)",
  (decline) => {
    const g = Spec.fromFixture({
      definitions,
      playerOne: {
        contender: attack,
        resource: [blue, white, blue, blue],
        clash: [graft, withdraw, ally, fast],
      },
    });
    const id = g.playerOne.at(graft, "clash").instanceId;
    const play = {
      type: "activateAbility",
      cardId: id,
      playerId: "player-one",
      abilityIndex: 0,
      targetId: g.playerOne.at(ally, "clash").instanceId,
    } as const;
    expect(g.fail({ ...play, targetId: id })).toBeTruthy();
    g.run({ ...play, ...(decline ? { declineGraftTemper: true } : {}) });
    triggers(g);
    expect(spent(g)).toHaveLength(decline ? 2 : 1);
    expect(g.state.cards[id].counters.temper ?? 0).toBe(decline ? 0 : 1);
    g.playerOne.activate(withdraw, 0, fast);
    triggers(g);
    expect(g.playerOne.at(withdraw, "clash").counters.temper ?? 0).toBe(0);
    expect(spent(g)).toHaveLength(decline ? 4 : 3);
  },
);
it("34 sends a Synthorian on attack, creates one on Challenge and adds attack only to the token", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { contender: attack, health: 12, hand: [spawn], clash: [ally] },
    playerTwo: { contender: guardian },
  });
  g.playerOne.play(spawn);
  triggers(g);
  const before = tokens(g, "Synthorian")[0].instanceId;
  expect(g.playerOne.atk(tokens(g, "Synthorian")[0])).toBe(1);
  g.playerOne.attack(g.playerOne.contender(), g.playerTwo.contender());
  triggers(g);
  select(g, "Synthorian");
  triggers(g);
  expect(g.playerOne.atk(g.playerOne.contender())).toBe(2);
  expect(g.state.cards[before]).toBeUndefined();
  expect(tokens(g, "Synthorian")).toHaveLength(0);
  g.clashToDamage();
  triggers(g);
  resolve(g, "no");
  triggers(g);
  expect(tokens(g, "Synthorian")).toHaveLength(1);
  expect(tokens(g, "Synthorian")[0].instanceId).not.toBe(before);
  expect(g.playerOne.atk(ally)).toBe(2);
});
it("45 only rejects an obstruction by a card with fewer keywords", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { clash: [fast] },
    playerTwo: { clash: [entity, graft] },
  });
  g.playerOne.attack(fast, g.playerTwo.contender());
  g.playerTwo.passRound();
  expect(g.playerTwo.obstructFail([entity])).toBeTruthy();
  g.playerTwo.obstruct([graft]);
  expect(g.state.clash?.obstructors).toContain(g.playerTwo.at(graft, "clash").instanceId);
});
it("47 counts actual clash damage to the opponent this turn, including this hit", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { clash: [fast, irritated], oblivion: [entity, heavy, path] },
    playerTwo: { contender: guardian },
  });
  g.playerOne.attack(fast, g.playerTwo.contender());
  g.clashToDamage();
  triggers(g);
  g.playerOne.attack(irritated, g.playerTwo.contender());
  g.clashToDamage();
  g.resolveTriggerOrder();
  const target = g.state.pendingChoices[0];
  if (target?.kind !== "target") throw Error("Expected Synthoria target");
  const id = g.playerOne.at(entity, "oblivion").instanceId;
  expect(target.candidates).toEqual([id]);
  resolve(g, id);
  triggers(g);
  resolve(g, "yes");
  triggers(g);
  expect(g.state.deckOrder["player-one"][0]).toBe(id);
});
it("48 only the next Amalgamight Clash consumes the blue discount", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { hand: [threat, irritated, graft, graft], resource: [green, green, green] },
  });
  g.playerOne.play(threat);
  triggers(g);
  g.playerOne.play(irritated);
  triggers(g);
  g.playerOne.play(graft);
  triggers(g);
  expect(spent(g)).toHaveLength(3);
  expect(g.playerOne.playFail(graft)).toBeTruthy();
});
