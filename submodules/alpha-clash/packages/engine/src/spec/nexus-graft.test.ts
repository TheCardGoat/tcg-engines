import { expect, it } from "vite-plus/test";
import { action, hawk, getCard } from "@tcg/alpha-clash-cards";
import { stagedCardData } from "@tcg/alpha-clash-cards/review";
import { alphaClashExpertCandidates } from "../automation/candidates.ts";
import { Spec } from "../testing/index.ts";
import { effectiveDefense, effectiveKeywords, keywordValue, getDefinition } from "../index.ts";
import { hasPlanet } from "../state.ts";
import {
  staged,
  blue,
  black,
  red,
  green,
  white,
  settle,
  roundTrip,
  spent,
  triggers,
  select,
} from "./nexus-helpers.ts";

import { resolve, tokens } from "./nexus-helpers.ts";
const forming = staged(41),
  entity = staged(42),
  speedy = staged(43),
  closing = staged(46),
  close = staged(112),
  determined = staged(113),
  revenge = staged(115),
  withdraw = staged(123),
  accrue = staged(132);
const detach = action({
  id: "separate",
  name: "Unhook",
  colors: [],
  subtype: "basic",
  cost: { total: 0 },
  effects: [
    {
      type: "detach",
      target: {
        type: "card",
        zones: ["clash"],
        cardTypes: ["accessory"],
        subtypes: ["weapon"],
        chosen: true,
      },
    },
  ],
});
const defeat = action({
  id: "kill",
  name: "Defeat",
  colors: [],
  subtype: "basic",
  cost: { total: 0 },
  effects: [
    {
      type: "defeat",
      target: { type: "card", zones: ["clash"], cardTypes: ["clash"], chosen: true },
    },
  ],
});

it.each([true, false])(
  "703.23b/e/g retypes, grants both numbers, and engages after detach %s",
  (direct) => {
    let g = Spec.fromFixture({
      definitions: [...stagedCardData, detach, defeat],
      playerOne: { resource: [green, red], clash: [forming, hawk], hand: [detach, defeat] },
    });
    const host = g.playerOne.at(hawk, "clash").instanceId,
      id = g.playerOne.at(forming, "clash").instanceId;
    expect(g.playerOne.activateFail(forming, 0, forming)).toBeTruthy();
    expect(spent(g)).toHaveLength(0);
    expect(hasPlanet(g.state, g.state.cards[host], ["Synthoria"])).toBe(false);
    g.playerOne.activate(forming, 0, hawk);
    g = roundTrip(g);
    settle(g);
    expect(spent(g)).toEqual([green.id, red.id]);
    expect(getDefinition(g.state, id)).toMatchObject({ cardType: "accessory", subtype: "weapon" });
    expect(g.state.definitions[forming.id].cardType).toBe("clash");
    expect(g.state.cards[id].attachedTo).toBe(host);
    expect(keywordValue(g.state, host, "barrage")).toBe(1);
    expect(keywordValue(g.state, host, "merge")).toBe(4);
    expect(hasPlanet(g.state, g.state.cards[host], ["Synthoria"])).toBe(true);
    expect(g.playerOne.activateFail(forming, 0, hawk)).toContain("Grafted");
    expect(g.fail({ type: "detachWeapon", playerId: "player-one", weaponId: id })).toContain(
      "no attach cost",
    );
    expect(
      g.fail({
        type: "playCard",
        playerId: "player-one",
        cardId: g.playerOne.hand(defeat).instanceId,
        targetId: id,
      }),
    ).toBeTruthy();
    if (direct) g.playerOne.play(detach, forming);
    else g.playerOne.play(defeat, hawk);
    settle(g);
    expect(g.state.cards[id]).toMatchObject({ zone: "clash", ready: false });
    expect(g.state.cards[id].attachedTo).toBeUndefined();
    expect(getDefinition(g.state, id).cardType).toBe("clash");
    expect(keywordValue(g.state, host, "barrage")).toBe(0);
    expect(hasPlanet(g.state, g.state.cards[host], ["Synthoria"])).toBe(false);
  },
);
it.each([
  [closing, green, black, "necrotic"],
  [close, blue, white, "close-combat"],
  [determined, blue, black, "fortitude"],
  [withdraw, blue, blue, "flight"],
  [accrue, blue, blue, "superspeed"],
] as const)("703.23 passes its keywords to an opposing host %s", (card, a, b, keyword) => {
  const g = Spec.fromFixture({
    definitions: [...stagedCardData, detach, defeat],
    playerOne: { clash: [card], resource: [a, b] },
    playerTwo: { clash: [hawk] },
  });
  const host = g.playerTwo.at(hawk, "clash");
  g.playerOne.activate(card, 0, host);
  settle(g);
  expect(effectiveKeywords(g.state, host.instanceId)).toContain(keyword);
  expect(g.playerOne.at(card, "clash").controller).toBe("player-one");
});
it("703.23 enforces the host limit before payment and removes suppression on detachment", () => {
  const g = Spec.fromFixture({
    definitions: [...stagedCardData, detach, defeat],
    playerOne: { clash: [revenge, withdraw], hand: [detach], resource: [blue, white, blue, blue] },
    playerTwo: { clash: [determined] },
  });
  const host = g.playerTwo.at(determined, "clash");
  g.playerOne.activate(revenge, 0, host);
  settle(g);
  expect(effectiveKeywords(g.state, host.instanceId)).toEqual([]);
  expect(g.playerOne.activateFail(withdraw, 0, host)).toContain("slot");
  expect(spent(g)).toHaveLength(2);
  g.playerOne.play(detach, revenge);
  settle(g);
  expect(effectiveKeywords(g.state, host.instanceId)).toContain("fortitude");
});
it("42 spends any colors only for Graft and restores one resource on the first successful resolution", () => {
  const g = Spec.fromFixture({
    definitions: [...stagedCardData, detach, defeat],
    playerOne: {
      clash: [entity, determined, closing, withdraw, accrue],
      resource: [white, red, red],
    },
  });
  g.playerOne.activate(withdraw, 0, entity);
  triggers(g);
  expect(spent(g)).toHaveLength(2);
  select(g, white.name);
  expect(spent(g)).toEqual([red.id]);
  g.playerOne.activate(accrue, 0, closing);
  triggers(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(spent(g)).toHaveLength(3);
});
it("43 Grafts in a Counter - Attack window and boosts only the attached host", () => {
  const g = Spec.fromFixture({
    definitions: [...stagedCardData, detach, defeat],
    playerOne: { clash: [hawk] },
    playerTwo: { clash: [speedy, closing, accrue], resource: [blue, blue] },
  });
  g.playerOne.attack(hawk, g.playerTwo.contender());
  g.playerTwo.activate(accrue, 0, closing);
  triggers(g);
  expect(g.playerTwo.atk(closing)).toBe(3);
  expect(effectiveDefense(g.state, g.playerTwo.at(closing, "clash").instanceId)).toBe(3);
  expect(g.playerTwo.atk(speedy)).toBe(3);
});
it("704.35 requires exactly three distinct friendly Synthoria Clash cards for Merge 3", () => {
  const g = Spec.fromFixture({
    definitions: [...stagedCardData, detach, defeat],
    playerOne: { hand: [determined], clash: [withdraw, close, hawk, accrue] },
    playerTwo: { clash: [speedy] },
  });
  const own = [withdraw, close, hawk, accrue].map(
    (card) => g.playerOne.at(card, "clash").instanceId,
  );
  const source = g.playerOne.hand(determined).instanceId;
  for (const ids of [
    [own[0], own[1]],
    own,
    own.slice(0, 3),
    [own[0], own[0], own[1]],
    [own[0], own[1], g.playerTwo.at(speedy, "clash").instanceId],
  ]) {
    expect(
      g.fail({
        type: "playCard",
        playerId: "player-one",
        cardId: source,
        alternateCostCardIds: ids,
      }),
    ).toBeTruthy();
  }
  g.playerOne.play(determined, undefined, undefined, undefined, [withdraw, close, accrue]);
  triggers(g);
  expect(g.playerOne.zone(determined)).toBe("clash");
  for (const card of [withdraw, close, accrue]) expect(g.playerOne.zone(card)).toBe("oblivion");
});

const air = staged(36),
  adaptive = staged(39),
  presence = staged(40),
  caves = staged(109);
it("36 reduces only the indicated attach and Graft pips", () => {
  const g = Spec.fromFixture({
    definitions: stagedCardData,
    playerOne: {
      clashground: [air],
      clash: [adaptive, hawk, close, withdraw, determined],
      resource: [blue],
    },
  });
  g.playerOne.activate(adaptive, 0, hawk);
  settle(g);
  expect(spent(g)).toHaveLength(0);
  expect(g.playerOne.activateFail(close, 0, determined)).toContain("cost");
  g.playerOne.activate(withdraw, 0, determined);
  settle(g);
  expect(spent(g)).toEqual([blue.id]);
});
it("36 responds once per turn only to your Contender flipping", () => {
  const flip = action({
    id: "turn-over",
    name: "Test flip",
    colors: [],
    subtype: "basic",
    cost: { total: 0 },
    effects: [
      { type: "flipContender", controller: "opponent" },
      { type: "flipContender", controller: "friendly" },
      { type: "flipContender", controller: "friendly" },
    ],
  });
  const light = getCard("ac-ac4-060");
  const g = Spec.fromFixture({
    definitions: [...stagedCardData, flip],
    playerOne: {
      clashground: [air],
      contender: light,
      hand: [flip],
      deck: [red, white, blue, black, green],
    },
    playerTwo: { contender: light },
  });
  g.playerOne.play(flip);
  triggers(g);
  expect(g.state.drawnThisTurn["player-one"]).toBe(1);
});
it("39 shares a slot and offers another Weapon to detach on attack", () => {
  const g = Spec.fromFixture({
    definitions: stagedCardData,
    playerOne: { clash: [adaptive, closing, withdraw], resource: [green, blue, blue, blue] },
  });
  g.playerOne.activate(adaptive, 0, closing);
  settle(g);
  g.playerOne.activate(withdraw, 0, closing);
  settle(g);
  const host = g.playerOne.at(closing, "clash").instanceId;
  expect(effectiveKeywords(g.state, host)).toContain("flight");
  g.playerOne.attack(closing, g.playerTwo.contender());
  triggers(g);
  const choice = g.state.pendingChoices[0];
  expect(choice?.kind === "modal" && choice.options.map((o) => o.label)).toEqual([
    withdraw.name,
    "Done",
  ]);
  select(g, withdraw.name);
  expect(g.playerOne.at(adaptive, "clash").attachedTo).toBe(host);
  expect(g.playerOne.at(withdraw, "clash").attachedTo).toBeUndefined();
  expect(g.playerOne.ready(withdraw)).toBe(false);
});
it.each([true, false])(
  "40 only returns an eligible card, already attached, on acceptance %s",
  (take) => {
    const g = Spec.fromFixture({
      definitions: stagedCardData,
      playerOne: {
        hand: [presence],
        resource: [green, green, blue, blue, white],
        clash: [determined],
        oblivion: [withdraw, entity],
      },
      playerTwo: { clash: [accrue] },
    });
    const host = g.playerOne.play(presence, g.playerOne.at(withdraw, "oblivion")).instanceId;
    triggers(g);
    resolve(g, take ? "yes" : "no");
    triggers(g);
    expect(g.playerOne.zone(withdraw)).toBe(take ? "clash" : "oblivion");
    expect(g.playerOne.zone(entity)).toBe("oblivion");
    const created = tokens(g, "Synthorian");
    expect(created).toHaveLength(take ? 1 : 0);
    if (!take) return;
    expect(g.playerOne.at(withdraw, "clash").attachedTo).toBe(host);
    // The host and the Synthorian token enter as Clash cards. The Weapon does not.
    expect(g.state.clashEnteredThisTurn["player-one"]).toBe(2);
    expect(effectiveKeywords(g.state, created[0].instanceId).sort()).toEqual([
      "bound",
      "flight",
      "interception",
    ]);
    expect(
      effectiveKeywords(g.state, g.playerOne.at(determined, "clash").instanceId).sort(),
    ).toEqual(["bound", "flight", "fortitude", "merge"]);
    expect(effectiveKeywords(g.state, g.playerTwo.at(accrue, "clash").instanceId)).toEqual([
      "superspeed",
    ]);
  },
);
it.each([true, false])(
  "109 tracks the departing object's type and planets before detachment %s",
  (removeHost) => {
    const send = action({
      id: "send-graft",
      name: "Test send",
      colors: [],
      subtype: "basic",
      cost: { total: 0 },
      effects: [
        { type: "sendToOblivion", target: { type: "card", zones: ["clash"], chosen: true } },
      ],
    });
    const g = Spec.fromFixture({
      definitions: [...stagedCardData, send],
      playerOne: {
        hand: [send],
        clashground: [caves],
        clash: [forming, hawk],
        resource: [green, blue],
      },
    });
    g.playerOne.activate(forming, 0, hawk);
    settle(g);
    expect(spent(g)).toEqual([green.id]);
    g.playerOne.play(send, removeHost ? hawk : forming);
    triggers(g);
    if (removeHost) resolve(g, "yes");
    expect(g.state.pendingChoices).toHaveLength(0);
    expect(tokens(g, "Synthorian")).toHaveLength(removeHost ? 1 : 0);
  },
);

const swarm = staged(116),
  species = staged(118),
  forces = staged(119),
  destructive = staged(130),
  unified = staged(190);
it.each([swarm, forces])(
  "704.35 may pay Merge 3 during a Counter - Play from hand, %s",
  (counter) => {
    const g = Spec.fromFixture({
      definitions: stagedCardData,
      playerOne: { hand: [close], resource: [blue] },
      playerTwo: { hand: [counter], clash: [closing, accrue, withdraw] },
    });
    const payment = [closing, accrue, withdraw].map(
      (card) => g.playerTwo.at(card, "clash").instanceId,
    );
    const source = g.playerTwo.hand(counter).instanceId;
    g.playerOne.play(close);
    const command = {
      type: "respond",
      playerId: "player-two",
      cardId: source,
      alternateCostCardIds: payment,
    } as const;
    expect(g.fail({ ...command, alternateCostCardIds: payment.slice(0, 2) })).toContain(
      "alternate",
    );
    expect(
      alphaClashExpertCandidates(g.state, "player-two").some(
        (c) => c.type === "respond" && c.alternateCostCardIds?.length === 3,
      ),
    ).toBe(true);
    g.run(command);
    triggers(g);
    expect(g.playerTwo.zone(counter)).toBe("clash");
    for (const id of payment) expect(g.state.cards[id].zone).toBe("oblivion");
    expect(g.playerOne.zone(close)).toBe("clash");
  },
);
it("116 counts unique friendly names and snapshots its defense for every Clash card, including itself", () => {
  const g = Spec.fromFixture({
    definitions: stagedCardData,
    playerOne: {
      hand: [swarm],
      resource: [blue, blue, blue],
      clash: [closing, closing, withdraw],
      clashground: [air],
    },
    playerTwo: { clash: [accrue] },
  });
  g.playerOne.play(swarm);
  triggers(g);
  expect(g.playerOne.atk(swarm)).toBe(4);
  expect(g.playerOne.dfn(swarm)).toBe(8);
  expect(g.playerOne.dfn(withdraw)).toBe(5);
  expect(g.playerTwo.dfn(accrue)).toBe(2);
  g.playerTwo.turn();
  expect(g.playerOne.dfn(swarm)).toBe(4);
});
it("118 shares copied numbered abilities until end of turn without propagating Resonance", () => {
  let g = Spec.fromFixture({
    definitions: stagedCardData,
    playerOne: { clash: [species, accrue, close], resource: [blue, white] },
    playerTwo: { clash: [forming] },
  });
  const recipient = g.playerOne.at(accrue, "clash").instanceId;
  g.playerOne.activate(close, 0, species);
  settle(g);
  resolve(g, g.playerTwo.at(forming, "clash").instanceId);
  triggers(g);
  g = roundTrip(g);
  expect(keywordValue(g.state, recipient, "merge")).toBe(4);
  expect(keywordValue(g.state, recipient, "barrage")).toBe(1);
  expect(effectiveKeywords(g.state, recipient).sort()).toEqual([
    "barrage",
    "close-combat",
    "merge",
    "superspeed",
  ]);
  g.playerTwo.turn();
  expect(effectiveKeywords(g.state, recipient).sort()).toEqual(["close-combat", "superspeed"]);
});
it("119 protects only your current Synthoria cards from non-clash damage this turn", () => {
  const burn = action({
    id: "burn",
    name: "Test burn",
    colors: [],
    subtype: "basic",
    cost: { total: 0 },
    effects: [
      {
        type: "dealDamage",
        amount: 2,
        damageType: "non-clash",
        target: { type: "card", zones: ["clash"], cardTypes: ["clash"] },
      },
    ],
  });
  const g = Spec.fromFixture({
    definitions: [...stagedCardData, burn],
    playerOne: { hand: [forces, burn], resource: [blue, blue, blue], clash: [accrue, hawk] },
    playerTwo: { clash: [closing] },
  });
  g.playerOne.play(forces);
  triggers(g);
  g.playerOne.play(burn);
  triggers(g);
  expect(g.playerOne.zone(accrue)).toBe("clash");
  expect(g.playerOne.zone(forces)).toBe("clash");
  expect(g.playerTwo.zone(closing)).toBe("oblivion");
});
it("130 counts unique abilities and shares the highest Merge value without cycles", () => {
  const g = Spec.fromFixture({
    definitions: stagedCardData,
    playerOne: { clash: [destructive, presence, forming, withdraw], resource: [blue, blue] },
  });
  const id = g.playerOne.at(destructive, "clash").instanceId;
  expect(effectiveKeywords(g.state, id).sort()).toEqual(["bound", "merge", "resonance"]);
  expect(g.playerOne.atk(destructive)).toBe(5);
  expect(keywordValue(g.state, g.playerOne.at(withdraw, "clash").instanceId, "merge")).toBe(4);
  g.playerOne.activate(withdraw, 0, destructive);
  triggers(g);
  expect(g.playerOne.atk(destructive)).toBe(6);
  expect(effectiveKeywords(g.state, g.playerOne.at(forming, "clash").instanceId)).toContain(
    "flight",
  );
  expect(effectiveKeywords(g.state, g.playerOne.at(forming, "clash").instanceId)).not.toContain(
    "resonance",
  );
});
it("190 evaluates Awe Factor from the live board, buffs others and limits both costs together", () => {
  const g = Spec.fromFixture({
    definitions: stagedCardData,
    playerOne: { clash: [unified, closing], resource: [blue, green, blue] },
  });
  const source = g.playerOne.at(unified, "clash").instanceId;
  expect(keywordValue(g.state, source, "awe-factor")).toBe(2);
  expect(g.playerOne.atk(unified)).toBe(4);
  expect(g.playerOne.dfn(closing)).toBe(3);
  g.playerOne.activate(unified, 2);
  triggers(g);
  g.run({
    type: "activateAbility",
    playerId: "player-one",
    cardId: source,
    abilityIndex: 2,
    costIndex: 1,
  });
  triggers(g);
  expect(tokens(g, "Synthorian")).toHaveLength(2);
  expect(keywordValue(g.state, source, "awe-factor")).toBe(4);
  expect(g.playerOne.activateFail(unified, 2)).toContain("turn");
  expect(spent(g)).toHaveLength(2);
});
