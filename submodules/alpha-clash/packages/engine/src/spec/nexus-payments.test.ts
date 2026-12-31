import { expect, it } from "vite-plus/test";
import { action, hawk, titan } from "@tcg/alpha-clash-cards";
import { stagedCardData } from "@tcg/alpha-clash-cards/review";
import { Spec } from "../testing/index.ts";
import { effectiveKeywords } from "../index.ts";
import { alphaClashExpertCandidates } from "../automation/candidates.ts";
import {
  staged,
  green,
  black,
  blue,
  white,
  red,
  settle,
  resolve,
  select,
  roundTrip,
  spent,
} from "./nexus-helpers.ts";

const phone = staged(195),
  shield = staged(29),
  moxie = staged("ac-ac2-130"),
  holder = staged(80);

it("305.5 charges both black resources and grants both bonuses only to the holder", () => {
  const g = Spec.fromFixture({
    definitions: stagedCardData,
    playerOne: { clash: [holder], accessory: [shield], resource: [black, black, black, black] },
  });
  const host = g.playerOne.at(holder, "clash"),
    weapon = g.playerOne.at(shield, "accessory");
  expect(g.playerOne.attachFail(shield, holder, "alternate")).toMatch(/cost/);
  expect(spent(g)).toHaveLength(0);
  g.playerOne.attach(shield, holder);
  expect(spent(g)).toEqual([black.id, black.id]);
  expect(g.playerOne.dfn(holder)).toBe(6);
  expect(effectiveKeywords(g.state, host.instanceId)).toContain("interception");
  g.playerOne.detach(weapon);
  expect(spent(g)).toHaveLength(4);
  expect(g.playerOne.dfn(holder)).toBe(4);
  expect(effectiveKeywords(g.state, host.instanceId)).not.toContain("interception");
});
it("Interception on a holder makes an otherwise illegal Flight obstruction legal", () => {
  const g = Spec.fromFixture({
    definitions: stagedCardData,
    playerOne: { clash: [holder], accessory: [shield], resource: [black, black] },
    playerTwo: { clash: [hawk] },
  });
  g.playerOne.attach(shield, holder);
  g.playerTwo.turn();
  g.playerTwo.attack(hawk, g.playerOne.contender());
  g.playerOne.passRound();
  g.playerOne.obstruct([holder]);
  settle(g);
  expect(g.state.pendingChoices).toHaveLength(1);
  resolve(g, "yes");
  expect(g.playerOne.at(shield, "clash").counters.temper).toBe(1);
  expect(g.playerOne.atk(holder)).toBe(3);
});

it.each(["main", "alternate"] as const)(
  "310.5 uses the selected %s full price, including after reload",
  (option) => {
    const g = Spec.fromFixture({
      definitions: stagedCardData,
      playerOne: { contender: moxie, accessory: [phone], resource: [black, black, blue, blue] },
    });
    const commands = alphaClashExpertCandidates(g.state, "player-one");
    for (const costOption of ["main", "alternate"])
      expect(commands).toContainEqual(
        expect.objectContaining({
          type: "attachWeapon",
          costOption,
          targetId: g.playerOne.contender().instanceId,
        }),
      );
    g.playerOne.attach(phone, g.playerOne.contender(), option);
    const first = option === "main" ? black : blue;
    expect(spent(g)).toEqual([first.id, first.id]);
    const copy = roundTrip(g);
    copy.playerOne.detach(phone, option === "main" ? "alternate" : "main");
    expect(spent(copy)).toHaveLength(4);
    expect(copy.playerOne.at(phone, "accessory").attachedTo).toBeUndefined();
  },
);
it("does not mix one resource of each color or substitute a different price for a declared one", () => {
  for (const resource of [
    [black, blue],
    [black, black],
  ]) {
    const g = Spec.fromFixture({
      definitions: stagedCardData,
      playerOne: { contender: moxie, accessory: [phone], resource },
    });
    expect(g.playerOne.attachFail(phone, g.playerOne.contender(), "alternate")).toMatch(/resource/);
    if (resource[1] === blue)
      expect(g.playerOne.attachFail(phone, g.playerOne.contender())).toMatch(/resource/);
    expect(spent(g)).toEqual([]);
    expect(g.playerOne.at(phone, "accessory").attachedTo).toBeUndefined();
  }
});
it("rejects a non-Hunter before spending anything", () => {
  const g = Spec.fromFixture({
    definitions: stagedCardData,
    playerOne: { contender: titan, accessory: [phone], resource: [blue, blue] },
  });
  expect(g.playerOne.attachFail(phone, g.playerOne.contender())).toMatch(/printed host/);
  expect(spent(g)).toEqual([]);
});
it.each([0, 1, 2, 3])("only opposing Bounties reduce the blue price (%i)", (amount) => {
  const g = Spec.fromFixture({
    definitions: stagedCardData,
    playerOne: {
      contender: moxie,
      clash: [{ card: holder, counters: { bounty: 3 } }],
      accessory: [phone],
      resource: [blue, blue],
    },
    playerTwo: { clash: [{ card: hawk, counters: { bounty: amount } }] },
  });
  expect(g.playerOne.attachFail(phone, g.playerOne.contender(), "main")).toMatch(/resource/);
  g.playerOne.attach(phone, g.playerOne.contender());
  expect(spent(g)).toHaveLength(Math.max(0, 2 - amount));
});
it("engages the attached phone, draws and returns three in the chosen order", () => {
  const g = Spec.fromFixture({
    definitions: stagedCardData,
    playerOne: {
      contender: moxie,
      accessory: [phone],
      hand: [white],
      deck: [red, green, blue],
      resource: [black, black],
    },
  });
  g.playerOne.attach(phone, g.playerOne.contender());
  g.playerOne.activate(phone, 1);
  settle(g);
  expect(g.playerOne.handCount()).toBe(4);
  for (const card of [blue, white, green]) select(g, card.name);
  expect(g.playerOne.at(phone, "accessory").ready).toBe(false);
  expect(g.playerOne.contender().ready).toBe(true);
  expect(g.playerOne.handCount()).toBe(1);
  expect(g.playerOne.hand(red)).toBeDefined();
  expect(g.state.deckOrder["player-one"].map((id) => g.state.cards[id].definitionId)).toEqual([
    green.id,
    white.id,
    blue.id,
  ]);
});
const spell = action({
  id: "nexus-x",
  name: "Test X",
  colors: ["green"],
  subtype: "basic",
  cost: { total: 0, x: true, pips: { green: 1 } },
  effects: [],
});
it.each([0, 1, 2])("107.3j and 202.1c permit X=%i with the green pip", (x) => {
  const g = Spec.fromFixture({
    definitions: [spell],
    playerOne: { hand: [spell], resource: [black, green] },
  });
  const id = g.playerOne.hand(spell).instanceId;
  expect(g.playerOne.playFail(spell)).toMatch(/Declare/);
  g.playerOne.play(spell, undefined, x);
  expect(g.state.standby.find((item) => item.cardId === id)?.xValue).toBe(x);
  expect(spent(g)).toContain(green.id);
  expect(spent(g)).toHaveLength(Math.max(1, x));
});
it("requires the specific color for X=0 with explicit resource choices", () => {
  const g = Spec.fromFixture({
    definitions: [spell],
    playerOne: { hand: [spell], resource: [black, green] },
  });
  const command = {
    type: "playCard",
    playerId: "player-one",
    cardId: g.playerOne.hand(spell).instanceId,
    xValue: 0,
  } as const;
  expect(g.fail({ ...command, resourcePayment: [] })).toMatch(/exactly/);
  expect(
    g.fail({
      ...command,
      resourcePayment: [{ cardId: g.playerOne.at(black, "resource").instanceId, color: "black" }],
    }),
  ).toMatch(/specific/);
  expect(spent(g)).toEqual([]);
  g.run({
    ...command,
    resourcePayment: [{ cardId: g.playerOne.at(green, "resource").instanceId, color: "green" }],
  });
  expect(spent(g)).toEqual([green.id]);
});

it("119.2e.2 spends a Temper counter only by choice and only on a matching pip", () => {
  const g = Spec.fromFixture({
    definitions: stagedCardData,
    playerOne: {
      clash: [holder],
      accessory: [{ card: shield, counters: { temper: 1 } }],
      resource: [black, blue],
    },
  });
  expect(g.playerOne.attachFail(shield, holder)).toMatch(/resource/);
  expect(g.playerOne.attachFail(shield, holder, "main", "blue")).toMatch(/cost/);
  expect(g.playerOne.at(shield, "accessory").counters.temper).toBe(1);
  expect(spent(g)).toHaveLength(0);
  g.playerOne.attach(shield, holder, "main", "black");
  expect(g.playerOne.at(shield, "clash").counters.temper).toBe(0);
  expect(g.playerOne.atk(holder)).toBe(2);
  expect(spent(g)).toEqual([black.id]);
});
it("offers each payable price on a paid attachment effect and honors the choice after JSON", () => {
  const effect = action({
    id: "attach",
    name: "Test attach",
    colors: [],
    cost: { total: 0 },
    subtype: "basic",
    effects: [
      {
        type: "optionalAttach",
        payAttachCost: true,
        weapon: { type: "card", zones: ["accessory"], controller: "friendly" },
        host: { type: "card", zones: ["contender"], controller: "friendly" },
      },
    ],
  });
  const g = Spec.fromFixture({
    definitions: [...stagedCardData, effect],
    playerOne: {
      contender: moxie,
      hand: [effect],
      accessory: [phone],
      resource: [black, black, blue, blue],
    },
  });
  g.playerOne.play(effect);
  settle(g);
  const next = roundTrip(g);
  select(next, "blue");
  expect(spent(next)).toEqual([blue.id, blue.id]);
  expect(next.playerOne.at(phone, "accessory").attachedTo).toBe(
    next.playerOne.contender().instanceId,
  );
});
it("Webber's Cell Phone marks the chosen rival on entry and spends only one blue", () => {
  const g = Spec.fromFixture({
    definitions: stagedCardData,
    playerOne: { contender: moxie, hand: [phone], resource: [black, blue] },
    playerTwo: { clash: [holder, hawk] },
  });
  g.playerOne.play(phone, g.playerTwo.at(holder, "clash"));
  settle(g);
  g.resolveTriggerTargets();
  settle(g);
  expect(g.playerTwo.at(holder, "clash").counters.bounty).toBe(1);
  expect(g.playerTwo.at(hawk, "clash").counters.bounty).toBeUndefined();
  g.playerOne.attach(phone, g.playerOne.contender());
  expect(spent(g)).toEqual([black.id, blue.id]);
});
