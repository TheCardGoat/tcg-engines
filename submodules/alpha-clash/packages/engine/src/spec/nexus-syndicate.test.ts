import { expect, it } from "vite-plus/test";
import { getCard, hawk, action } from "@tcg/alpha-clash-cards";
import { stagedCardData } from "@tcg/alpha-clash-cards/review";
import { Spec } from "../testing/index.ts";
import {
  roundTrip,
  staged,
  white,
  blue,
  black,
  red,
  settle,
  triggers,
  select,
  resolve,
} from "./nexus-helpers.ts";

const outskirts = staged(2),
  attendant = staged(11),
  finance = staged(12),
  politician = staged(13),
  profiteer = staged(14),
  perspective = staged(187);
const path = staged(27),
  relic = getCard("ac-ac2-089"),
  heavy = staged(190),
  ally = staged(42),
  cheap = staged(112),
  boosted = staged("ac-st2-001"),
  guard = staged(33);
const bounce = action({
  id: "bounce",
  name: "Test recall",
  colors: [],
  cost: { total: 0 },
  subtype: "basic",
  effects: [
    {
      type: "returnToHand",
      target: {
        type: "card",
        zones: ["clash"],
        controller: "friendly",
        cardTypes: ["clash"],
        chosen: true,
      },
    },
  ],
});
const away = action({
  id: "away",
  name: "Test leave",
  colors: [],
  cost: { total: 0 },
  subtype: "basic",
  effects: [
    {
      type: "sendToOblivion",
      target: { type: "card", zones: ["clashground"], controller: "friendly" },
    },
  ],
});
const issue = action({
  id: "issue",
  name: "Test goods",
  colors: [],
  cost: { total: 0 },
  subtype: "basic",
  effects: [
    {
      type: "createTokens",
      token: {
        name: "Goods",
        cardType: "accessory",
        subtype: "relic",
        cost: { total: 1 },
        colors: [],
      },
      controller: "friendly",
      amount: 2,
    },
  ],
});
const definitions = [...stagedCardData, away, bounce, issue];
it("2 removes counters across several objects at the same time and draws that many", () => {
  let g = Spec.fromFixture({
    definitions,
    playerOne: {
      hand: [outskirts, guard],
      resource: [black, black, black, black, white],
      accessory: [relic],
      clash: [{ card: ally, counters: { bounty: 3 } }],
    },
    playerTwo: { clash: [{ card: heavy, counters: { collection: 3 } }] },
  });
  g.playerOne.play(guard);
  triggers(g);
  select(g, relic.name);
  triggers(g);
  const id = g.playerOne.at(relic, "clash").instanceId;
  g.playerOne.play(outskirts);
  triggers(g);
  select(g, relic.name);
  select(g, relic.name);
  expect(g.state.cards[id].zone).toBe("clash");
  expect(g.state.cards[id].counters.collection).toBe(2);
  g = roundTrip(g);
  const c = g.state.pendingChoices[0];
  if (c?.kind !== "modal") throw Error("Expected third selection");
  expect(c.options.some((o) => o.label.includes(heavy.name) || o.label.includes(relic.name))).toBe(
    false,
  );
  select(g, ally.name);
  triggers(g);
  expect(g.state.cards[id].zone).toBe("hand");
  expect(g.playerOne.at(ally, "clash").counters.bounty).toBe(2);
  expect(g.state.deckOrder["player-one"]).toHaveLength(5);
});
it("2 leaves play and each player discards independently in APNAP order", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { hand: [away, relic, path], clashground: [outskirts] },
    playerTwo: { hand: [ally, hawk] },
  });
  g.playerOne.play(away);
  triggers(g);
  expect(g.state.pendingChoices[0]?.playerId).toBe("player-one");
  resolve(g, g.playerOne.hand(relic).instanceId);
  expect(g.state.pendingChoices[0]?.playerId).toBe("player-two");
  resolve(g, g.playerTwo.hand(ally).instanceId);
  triggers(g);
  expect(g.playerOne.zone(relic)).toBe("oblivion");
  expect(g.playerTwo.zone(ally)).toBe("oblivion");
  expect(g.playerTwo.zone(hawk)).toBe("hand");
});
it.each([true, false])(
  "11 counts each English name once and Victory may put a cheap Relic into play from hand or Oblivion (%s)",
  (hand) => {
    const g = Spec.fromFixture({
      definitions,
      playerOne: {
        clash: [attendant],
        hand: hand ? [path] : [],
        oblivion: hand ? [] : [path],
        accessory: [relic, relic],
      },
      playerTwo: { clash: [{ card: ally, ready: false }] },
    });
    expect(g.playerOne.atk(attendant)).toBe(7);
    g.playerOne.attack(attendant, ally);
    g.clashToDamage();
    triggers(g);
    select(g, path.name);
    triggers(g);
    expect(g.playerOne.at(path, "accessory").counters.collection).toBe(1);
    expect(g.playerOne.dfn(attendant)).toBe(8);
  },
);
it.each([0, 2, 3])(
  "12 removes only the chosen Collection Counters and draws only at three (%i)",
  (amount) => {
    const g = Spec.fromFixture({
      definitions,
      playerOne: {
        clash: [finance],
        accessory: [
          { card: path, counters: { collection: 2, temper: 1 } },
          { card: relic, counters: { collection: 1 } },
        ],
      },
    });
    g.playerOne.attack(finance, g.playerTwo.contender());
    triggers(g);
    for (let i = 0; i < amount; i++) select(g, i === 2 ? relic.name : path.name);
    if (amount < 3) select(g, "Finish");
    triggers(g);
    expect(g.playerOne.atk(finance)).toBe(2 + amount);
    expect(g.playerOne.at(path, "accessory").counters.temper).toBe(1);
    expect(g.playerOne.handCount()).toBe(amount === 3 ? 1 : 0);
  },
);
it("13 compares live defense, ignores token Relics and puts the declared object at deck bottom", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { clash: [politician], accessory: [path], hand: [issue] },
    playerTwo: { clash: [ally, cheap] },
  });
  g.playerOne.play(issue);
  triggers(g);
  expect(g.playerOne.dfn(politician)).toBe(3);
  g.playerOne.attack(politician, g.playerTwo.contender());
  settle(g);
  const c = g.state.pendingChoices[0];
  if (c?.kind !== "target") throw Error("Expected attack trigger");
  const id = g.playerTwo.at(cheap, "clash").instanceId;
  expect(c.candidates).toContain(id);
  expect(c.candidates).not.toContain(g.playerTwo.at(ally, "clash").instanceId);
  resolve(g, id);
  triggers(g);
  expect(g.state.deckOrder["player-two"].at(-1)).toBe(id);
});
it.each(["decline", "none", "take"])(
  "14 reveal five and take up to one eligible Relic (%s)",
  (choice) => {
    const g = Spec.fromFixture({
      definitions,
      playerOne: {
        hand: [profiteer],
        resource: [black],
        deck: [ally, perspective, cheap, path, white, relic, red],
      },
    });
    const before = g.state.deckOrder["player-one"].slice();
    g.playerOne.play(profiteer);
    triggers(g);
    resolve(g, choice === "decline" ? "no" : "yes");
    if (choice === "decline") {
      expect(g.state.deckOrder["player-one"]).toEqual(before);
      return;
    }
    const c = g.state.pendingChoices[0];
    if (c?.kind !== "modal") throw Error("Expected optional pick");
    expect(c.options.map((o) => o.label)).toEqual([path.name, "Take no card"]);
    select(g, choice === "take" ? path.name : "Take no card");
    const remaining = [white, cheap, perspective, ally];
    if (choice === "none") remaining.push(path);
    for (const d of remaining) select(g, d.name);
    expect(g.state.deckOrder["player-one"]).toEqual([
      ...before.slice(5),
      ...remaining.map((d) => g.playerOne.at(d, "deck").instanceId),
    ]);
    expect(g.playerOne.handCount()).toBe(choice === "take" ? 1 : 0);
  },
);
it.each([1, 2])(
  "187 snapshots all counter types on a departing card, taps to draw at two (%i)",
  (amount) => {
    const g = Spec.fromFixture({
      definitions,
      playerOne: {
        accessory: [perspective],
        clash: [{ card: ally, counters: { streak: 1, bounty: amount - 1 } }, cheap],
        hand: [bounce],
      },
    });
    expect(g.playerOne.atk(ally)).toBe(3);
    expect(g.playerOne.atk(cheap)).toBe(1);
    g.playerOne.play(bounce, ally);
    triggers(g);
    expect(g.playerOne.ready(perspective)).toBe(amount === 1);
    expect(g.playerOne.handCount()).toBe(amount);
  },
);
it("187 does not let a player activate the Action with just one Collection Counter", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { accessory: [{ card: perspective, counters: { collection: 1, bounty: 1 } }] },
  });
  expect(g.playerOne.activateFail(perspective, 3)).toMatch(/counters/);
  expect(g.playerOne.at(perspective, "accessory").counters.collection).toBe(1);
  expect(g.playerOne.handCount()).toBe(0);
});
it("187 Action costs two Collection Counters, once per turn", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { accessory: [{ card: perspective, counters: { collection: 4 } }] },
  });
  g.playerOne.activate(perspective, 3);
  triggers(g);
  expect(g.playerOne.at(perspective, "accessory").counters.collection).toBe(2);
  expect(g.playerOne.handCount()).toBe(1);
  expect(g.playerOne.activateFail(perspective, 3)).toBeTruthy();
});
it("ST2 Mean-Streak grants a counter only to a card with no Streak and spends two across cards", () => {
  let g = Spec.fromFixture({
    definitions,
    playerOne: {
      contender: boosted,
      health: 15,
      clash: [ally, { card: cheap, counters: { streak: 1 } }],
    },
    playerTwo: { contender: staged(35), clash: [heavy] },
  });
  const host = g.playerOne.contender();
  expect(g.playerTwo.atk(heavy)).toBe(3);
  expect(g.playerOne.activateFail(host, 1)).toBeTruthy();
  g.playerOne.attack(cheap, g.playerTwo.contender());
  g.clashToDamage();
  triggers(g);
  expect(g.playerOne.at(cheap, "clash").counters.streak).toBe(1);
  g.playerOne.attack(ally, g.playerTwo.contender());
  g.clashToDamage();
  triggers(g);
  expect(g.playerOne.at(ally, "clash").counters.streak).toBe(1);
  g.playerOne.activate(g.playerOne.contender(), 1);
  triggers(g);
  select(g, ally.name);
  g = roundTrip(g);
  select(g, cheap.name);
  triggers(g);
  expect(g.playerOne.contender().ready).toBe(false);
  expect(g.playerOne.handCount()).toBe(1);
  expect(g.playerOne.at(ally, "clash").counters.streak).toBe(0);
  expect(g.playerOne.at(cheap, "clash").counters.streak).toBe(0);
});

const ledger = staged(1);
it("1 Relics enter with an extra Collection Counter, even token Relics, before their own Enter triggers", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { contender: ledger, hand: [path, relic, issue], resource: [black, blue] },
  });
  g.playerOne.play(path);
  triggers(g);
  expect(g.playerOne.at(path, "accessory").counters.collection).toBe(2);
  g.playerOne.play(relic);
  triggers(g);
  expect(g.playerOne.at(relic, "accessory").counters.collection).toBe(1);
  g.playerOne.play(issue);
  triggers(g);
  expect(
    Object.values(g.state.cards)
      .filter((c) => c.isToken)
      .map((c) => c.counters.collection),
  ).toEqual([1, 1]);
  g.playerOne.activate(g.playerOne.contender(), 1);
  triggers(g);
  select(g, relic.name);
  select(g, path.name);
  triggers(g);
  expect(g.playerOne.at(path, "accessory").counters.collection).toBe(1);
  expect(g.playerOne.at(relic, "accessory").counters.collection).toBe(0);
  expect(g.playerOne.handCount()).toBe(1);
});
it.each([1, 2, 3, 5])(
  "1 paying one Relic prevents exactly two damage, adding a counter only on complete prevention (%i)",
  (amount) => {
    const shock = action({
      id: "shock",
      name: "Test damage",
      colors: [],
      cost: { total: 0 },
      subtype: "basic",
      effects: [
        {
          type: "dealDamage",
          target: { type: "card", zones: ["clash"], controller: "friendly", cardTypes: ["clash"] },
          amount,
          damageType: "non-clash",
        },
      ],
    });
    let g = Spec.fromFixture({
      definitions: [...definitions, shock],
      playerOne: {
        contender: ledger,
        health: 12,
        clash: [heavy],
        accessory: [relic, path],
        hand: [shock, issue],
      },
    });
    g.playerOne.play(issue);
    triggers(g);
    g.playerOne.play(shock);
    triggers(g);
    g = roundTrip(g);
    const c = g.state.pendingChoices[0];
    if (c?.kind !== "option") throw Error("Expected payment");
    const id = g.playerOne.at(relic, "accessory").instanceId;
    expect(c.options.map((o) => o.id).sort()).toEqual(
      [id, g.playerOne.at(path, "accessory").instanceId, "no"].sort(),
    );
    resolve(g, id);
    triggers(g);
    if (amount <= 2) {
      g = roundTrip(g);
      select(g, path.name);
      triggers(g);
    }
    expect(g.state.pendingChoices).toHaveLength(0);
    expect(g.playerOne.zone(relic)).toBe("oblivion");
    expect(g.playerOne.dfn(heavy)).toBe(7 - Math.max(0, amount - 2));
    expect(g.playerOne.at(path, "accessory").counters.collection ?? 0).toBe(amount <= 2 ? 1 : 0);
  },
);
it.each([12, 13])(
  "1 caps paid prevention for a clash hit only at 12 health or less (%i)",
  (health) => {
    const g = Spec.fromFixture({
      definitions,
      playerOne: { clash: [heavy] },
      playerTwo: { contender: ledger, health, accessory: [path, relic] },
    });
    g.playerOne.attack(heavy, g.playerTwo.contender());
    g.clashToDamage();
    triggers(g);
    if (health === 12) {
      resolve(g, g.playerTwo.at(path, "accessory").instanceId);
      triggers(g);
    }
    expect(g.playerTwo.health()).toBe(health - (health === 12 ? 1 : 3));
    expect(g.playerTwo.zone(path)).toBe(health === 12 ? "oblivion" : "accessory");
    expect(g.playerTwo.at(relic, "accessory").counters.collection ?? 0).toBe(0);
  },
);
it("1 declining a Relic payment still deals damage and consumes no Relic", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { clash: [heavy] },
    playerTwo: { contender: ledger, health: 10, accessory: [path] },
  });
  g.playerOne.attack(heavy, g.playerTwo.contender());
  g.clashToDamage();
  triggers(g);
  resolve(g, "no");
  triggers(g);
  expect(g.playerTwo.health()).toBe(7);
  expect(g.playerTwo.zone(path)).toBe("accessory");
});
