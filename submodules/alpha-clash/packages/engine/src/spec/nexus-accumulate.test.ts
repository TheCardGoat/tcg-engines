import { expect, it } from "vite-plus/test";
import { getCard, hawk } from "@tcg/alpha-clash-cards";
import { stagedCardData } from "@tcg/alpha-clash-cards/review";
import { Spec } from "../testing/index.ts";
import { effectiveKeywords } from "../index.ts";
import { staged, black, blue, white, select, triggers, roundTrip } from "./nexus-helpers.ts";

const show = staged(3),
  overlord = staged(15),
  elder = staged(16),
  relic = staged(26),
  path = staged(27),
  shield = staged(29),
  witness = staged(31),
  returner = staged(125),
  streak = staged(126),
  body = staged(89),
  expensive = getCard("ac-ac1-017");
it("704.40b chooses either side, increments each existing name once and then draws", () => {
  const g = Spec.fromFixture({
    definitions: stagedCardData,
    playerOne: { hand: [path], resource: [black, black, black], deck: [hawk] },
    playerTwo: {
      accessory: [{ card: shield, counters: { temper: 1, streak: 3, bounty: 1, collection: 0 } }],
    },
  });
  g.playerOne.play(path);
  triggers(g);
  expect(g.playerOne.at(path, "accessory").counters.collection).toBe(1);
  g.playerOne.activate(path, 1);
  triggers(g);
  expect(g.playerOne.handCount()).toBe(0);
  const next = roundTrip(g);
  select(next, shield.name);
  expect(next.playerTwo.at(shield, "accessory").counters).toMatchObject({
    temper: 1,
    streak: 4,
    bounty: 2,
    collection: 0,
  });
  expect(next.playerOne.hand(hawk)).toBeDefined();
});
it("704.40b permits choosing an object with no counters", () => {
  const g = Spec.fromFixture({
    definitions: stagedCardData,
    playerOne: { accessory: [path], resource: [black, black], deck: [hawk] },
  });
  g.playerOne.activate(path, 1);
  triggers(g);
  select(g, path.name);
  expect(g.playerOne.handCount()).toBe(1);
  expect(g.playerOne.at(path, "accessory").counters).toEqual({});
});
it.each([true, false])(
  "Unexpected Showdown offers only Relics in hand and the follow-up requires a move (%s)",
  (take) => {
    const g = Spec.fromFixture({
      definitions: stagedCardData,
      playerOne: {
        hand: [show, shield, relic],
        resource: [black, black],
        clash: [{ card: hawk, counters: { streak: 1 } }],
      },
    });
    g.playerOne.play(show);
    triggers(g);
    const choice = g.state.pendingChoices[0];
    if (choice?.kind !== "modal") throw Error("Expected a selection");
    expect(choice.options.map((o) => o.label)).toEqual([relic.name, "Done"]);
    select(g, take ? relic.name : "Done");
    if (take) select(g, hawk.name);
    expect(g.playerOne.zone(relic)).toBe(take ? "accessory" : "hand");
    expect(g.playerOne.at(hawk, "clash").counters.streak).toBe(take ? 2 : 1);
    expect(g.state.pendingChoices).toHaveLength(0);
  },
);
it.each([true, false])("703.9b may fail to find an eligible Accessory (%s)", (take) => {
  const g = Spec.fromFixture({
    definitions: stagedCardData,
    playerOne: {
      hand: [overlord],
      resource: [black, black, black, black],
      deck: [expensive, relic, hawk],
    },
  });
  g.playerOne.play(overlord);
  triggers(g);
  const choice = g.state.pendingChoices[0];
  if (choice?.kind !== "modal") throw Error("Expected a deck search");
  expect(choice.options.map((o) => o.label)).toEqual([relic.name, "Done"]);
  select(g, take ? relic.name : "Done");
  expect(g.playerOne.zone(relic)).toBe(take ? "accessory" : "deck");
  expect(g.playerOne.zone(expensive)).toBe("deck");
});
it("counts Relics for the Elder, then Accumulates after its defeat", () => {
  const g = Spec.fromFixture({
    definitions: stagedCardData,
    playerOne: {
      accessory: [staged(96), staged(98), { card: path, counters: { collection: 1 } }],
      clash: [elder],
    },
    playerTwo: { clash: [{ card: overlord, ready: false }] },
  });
  expect(g.playerOne.dfn(elder)).toBe(3);
  g.playerOne.attack(elder, g.playerTwo.at(overlord, "clash"));
  g.clashToDamage();
  triggers(g);
  select(g, path.name);
  triggers(g);
  expect(g.playerOne.zone(elder)).toBe("oblivion");
  expect(g.playerOne.at(path, "accessory").counters.collection).toBe(2);
  expect(g.state.pendingChoices).toHaveLength(0);
});
it("Kheprius can return itself and still Accumulate", () => {
  const g = Spec.fromFixture({
    definitions: stagedCardData,
    playerOne: {
      clash: [returner],
      resource: [blue],
      accessory: [{ card: path, counters: { collection: 2 } }],
    },
  });
  g.playerOne.activate(returner);
  triggers(g);
  select(g, returner.name);
  select(g, path.name);
  expect(g.playerOne.zone(returner)).toBe("hand");
  expect(g.playerOne.at(path, "accessory").counters.collection).toBe(3);
});
it("Mean-Streak counts counters across different friendly cards after its entry", () => {
  const g = Spec.fromFixture({
    definitions: stagedCardData,
    playerOne: {
      hand: [streak],
      resource: Array(5).fill(blue),
      clash: [body],
      accessory: [{ card: path, counters: { streak: 1 } }],
    },
  });
  g.playerOne.play(streak, body);
  triggers(g);
  expect(g.playerOne.at(body, "clash").counters.streak).toBe(2);
  expect(effectiveKeywords(g.state, g.playerOne.at(streak, "clash").instanceId)).toContain(
    "superspeed",
  );
});
it.each([0, 1])("Witnessing Defeat requires a removed counter before Accumulate (%s)", (amount) => {
  const g = Spec.fromFixture({
    definitions: stagedCardData,
    playerOne: { hand: [body], resource: [white, white] },
    playerTwo: {
      hand: [witness],
      accessory: [
        { card: relic, counters: { bounty: amount } },
        { card: path, counters: { collection: 1 } },
      ],
      resource: [black],
    },
  });
  g.playerOne.play(body);
  g.playerTwo.respond(witness, g.playerTwo.at(relic, "accessory"));
  triggers(g);
  if (amount) select(g, path.name);
  expect(g.playerTwo.at(relic, "accessory").counters.bounty).toBe(0);
  expect(g.playerTwo.at(path, "accessory").counters.collection).toBe(1 + amount);
});
