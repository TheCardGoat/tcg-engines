import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type {
  AcAccessoryCard,
  AcActionCard,
  AcClashCard,
  AcContenderCard,
} from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
import { getDefinition } from "../../state.ts";
const moxie = getCard("ac-ac4-128");
const red: AcActionCard = {
  id: "badge-red",
  name: "Red",
  cardType: "action",
  subtype: "basic",
  colors: ["red"],
  cost: { total: 0 },
  effects: [],
};
const hero: AcContenderCard = {
  id: "badge-hero",
  name: "Hero",
  cardType: "contender",
  colors: ["red"],
  health: 30,
  attack: 0,
  defense: 0,
};
const host: AcClashCard = {
  id: "badge-host",
  name: "Host",
  cardType: "clash",
  colors: ["red"],
  cost: { total: 0 },
  attack: 2,
  defense: 5,
};
const other = { ...host, id: "badge-other", name: "Other" };
const weapon: AcAccessoryCard = {
  id: "badge-weapon",
  name: "Weapon",
  cardType: "accessory",
  subtype: "weapon",
  colors: ["red"],
  cost: { total: 0 },
  attachCost: { red: 1 },
};
const second: AcAccessoryCard = { ...weapon, id: "badge-second", name: "Second" };
const send: AcActionCard = {
  ...red,
  id: "badge-send",
  effects: [
    {
      type: "sendToOblivion",
      target: { type: "card", zones: ["clash", "accessory"], chosen: true },
    },
  ],
};
const suppress: AcActionCard = {
  ...red,
  id: "badge-suppress",
  effects: [
    {
      type: "suppressAbilities",
      target: { type: "card", zones: ["clash", "accessory"], chosen: true },
    },
  ],
};
const freeAttach: AcActionCard = {
  ...red,
  id: "badge-free-attach",
  effects: [
    {
      type: "attach",
      weapon: {
        type: "card",
        cardTypes: ["accessory"],
        subtypes: ["weapon"],
        zones: ["accessory"],
        chosen: true,
      },
      host: { type: "card", cardTypes: ["clash"], zones: ["clash"], chosen: true },
    },
  ],
};
const negate: AcActionCard = {
  ...red,
  id: "badge-negate",
  subtype: "quick",
  counterTags: ["counter-play"],
  effects: [{ type: "negate" }],
};
function fixture(wide = false, resources = 8) {
  const main: AcClashCard = wide
    ? { ...host, abilities: [{ kind: "static", text: "Attach two Weapons", clashWeaponLimit: 2 }] }
    : host;
  return Spec.fromFixture({
    turnNumber: 3,
    definitions: [red, hero, main, other, weapon, second, send, suppress, freeAttach, negate],
    playerOne: {
      contender: hero,
      hand: [moxie, moxie, send, suppress, freeAttach],
      clash: [main, other],
      accessory: [weapon, second],
      resource: Array.from({ length: resources }, () => red),
      deck: [red, red],
    },
    playerTwo: {
      contender: hero,
      hand: [negate],
      clash: [host],
      resource: [red, red],
      deck: [red, red],
    },
  });
}
function settle(g: Spec) {
  while (g.state.responseWindow && !g.state.pendingChoices.length)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function enter(g: Spec) {
  g.playerOne.play(g.playerOne.at(moxie, "hand"));
  settle(g);
}
function badges(g: Spec) {
  return Object.values(g.state.cards).filter(
    (c) => c.isToken && getDefinition(g.state, c.instanceId).name === "Badge",
  );
}
function attach(g: Spec, weaponId: string, hostId = g.playerOne.at(host, "clash").instanceId) {
  g.run({ type: "attachWeapon", playerId: "player-one", weaponId, targetId: hostId });
  settle(g);
}
it("Moxie creates the official red Badge Weapon token with its rules and R attach cost", () => {
  const g = fixture();
  enter(g);
  const badge = badges(g)[0];
  const definition = getDefinition(g.state, badge.instanceId);
  expect(badges(g)).toHaveLength(1);
  expect(badge.zone).toBe("accessory");
  expect(badge.controller).toBe("player-one");
  expect(definition).toMatchObject({
    cardType: "accessory",
    subtype: "weapon",
    colors: ["red"],
    cost: { total: 0 },
    attachCost: { red: 1 },
  });
  expect(definition.text).toContain("additional non-token Weapon");
  expect(g.playerOne.dfn(g.playerOne.at(host, "clash"))).toBe(5);
});
it("paid Badge attachment adds defense to only its host", () => {
  const g = fixture();
  enter(g);
  attach(g, badges(g)[0].instanceId);
  expect(g.playerOne.dfn(g.playerOne.at(host, "clash"))).toBe(6);
  expect(g.playerOne.atk(g.playerOne.at(host, "clash"))).toBe(2);
  expect(g.playerOne.dfn(g.playerOne.at(other, "clash"))).toBe(5);
  expect(g.playerOne.instances(red).filter((c) => c.zone === "resource" && c.ready)).toHaveLength(
    5,
  );
});
it("Badge permits one additional non-token Weapon and rejects a third Weapon", () => {
  const g = fixture();
  enter(g);
  attach(g, badges(g)[0].instanceId);
  attach(g, g.playerOne.at(weapon, "accessory").instanceId);
  const before = structuredClone(g.state);
  expect(
    g.fail({
      type: "attachWeapon",
      playerId: "player-one",
      weaponId: g.playerOne.at(second, "accessory").instanceId,
      targetId: g.playerOne.at(host, "clash").instanceId,
    }),
  ).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("a second Badge cannot use the extra non-token slot", () => {
  const g = fixture();
  enter(g);
  enter(g);
  attach(g, badges(g)[0].instanceId);
  const before = structuredClone(g.state);
  expect(
    g.fail({
      type: "attachWeapon",
      playerId: "player-one",
      weaponId: badges(g)[1].instanceId,
      targetId: g.playerOne.at(host, "clash").instanceId,
    }),
  ).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("two ordinary host slots can hold two Badges and their two non-token additions", () => {
  const g = fixture(true);
  enter(g);
  enter(g);
  attach(g, badges(g)[0].instanceId);
  attach(g, badges(g)[1].instanceId);
  attach(g, g.playerOne.at(weapon, "accessory").instanceId);
  attach(g, g.playerOne.at(second, "accessory").instanceId);
  expect(g.playerOne.dfn(g.playerOne.at(host, "clash"))).toBe(7);
  expect(
    Object.values(g.state.cards).filter(
      (c) => c.attachedTo === g.playerOne.at(host, "clash").instanceId,
    ),
  ).toHaveLength(4);
});
it("non-token additions do not occupy a token's remaining ordinary slot", () => {
  const g = fixture(true);
  enter(g);
  enter(g);
  attach(g, badges(g)[0].instanceId);
  attach(g, g.playerOne.at(weapon, "accessory").instanceId);
  attach(g, badges(g)[1].instanceId);
  expect(g.playerOne.dfn(g.playerOne.at(host, "clash"))).toBe(7);
});
it("free attachment uses the same Badge capacity", () => {
  const g = fixture();
  enter(g);
  attach(g, badges(g)[0].instanceId);
  g.playerOne.play(freeAttach, g.playerOne.at(weapon, "accessory"), undefined, [
    g.playerOne.at(host, "clash"),
  ]);
  settle(g);
  expect(g.playerOne.at(weapon, "clash").attachedTo).toBe(g.playerOne.at(host, "clash").instanceId);
});
it("paid unattachment removes the defense and additional capacity", () => {
  const g = fixture();
  enter(g);
  const badge = badges(g)[0];
  attach(g, badge.instanceId);
  g.run({ type: "detachWeapon", playerId: "player-one", weaponId: badge.instanceId });
  expect(g.state.cards[badge.instanceId].zone).toBe("accessory");
  expect(g.playerOne.dfn(g.playerOne.at(host, "clash"))).toBe(5);
  attach(g, g.playerOne.at(weapon, "accessory").instanceId);
  const before = structuredClone(g.state);
  expect(
    g.fail({
      type: "attachWeapon",
      playerId: "player-one",
      weaponId: g.playerOne.at(second, "accessory").instanceId,
      targetId: g.playerOne.at(host, "clash").instanceId,
    }),
  ).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("reattachment moves the defense and capacity to the new host", () => {
  const g = fixture();
  enter(g);
  const badge = badges(g)[0];
  attach(g, badge.instanceId);
  attach(g, badge.instanceId, g.playerOne.at(other, "clash").instanceId);
  expect(g.playerOne.dfn(g.playerOne.at(host, "clash"))).toBe(5);
  expect(g.playerOne.dfn(g.playerOne.at(other, "clash"))).toBe(6);
});
it("suppressed Badge grants neither stats nor extra capacity", () => {
  const g = fixture();
  enter(g);
  const badge = badges(g)[0];
  attach(g, badge.instanceId);
  g.playerOne.play(suppress, g.state.cards[badge.instanceId]);
  settle(g);
  expect(g.playerOne.dfn(g.playerOne.at(host, "clash"))).toBe(5);
  const before = structuredClone(g.state);
  expect(
    g.fail({
      type: "attachWeapon",
      playerId: "player-one",
      weaponId: g.playerOne.at(weapon, "accessory").instanceId,
      targetId: g.playerOne.at(host, "clash").instanceId,
    }),
  ).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("host leaving play returns the Badge to Accessories without ceasing the token", () => {
  const g = fixture();
  enter(g);
  const badge = badges(g)[0];
  attach(g, badge.instanceId);
  g.playerOne.play(send, g.playerOne.at(host, "clash"));
  settle(g);
  expect(g.state.cards[badge.instanceId]).toMatchObject({ zone: "accessory", isToken: true });
  expect(g.state.cards[badge.instanceId].attachedTo).toBeUndefined();
  expect(g.state.cards[badge.instanceId].tokenLeftPlay).toBeFalsy();
});
it("Badge itself leaving play ceases and removes its effects", () => {
  const g = fixture();
  enter(g);
  const badge = badges(g)[0];
  attach(g, badge.instanceId);
  g.playerOne.play(send, g.state.cards[badge.instanceId]);
  settle(g);
  expect(g.state.cards[badge.instanceId]).toBeUndefined();
  expect(g.playerOne.dfn(g.playerOne.at(host, "clash"))).toBe(5);
});
it("saved attached Badge preserves both token statics", () => {
  const g = fixture();
  enter(g);
  attach(g, badges(g)[0].instanceId);
  const saved = Spec.fromState(structuredClone(g.state));
  expect(saved.playerOne.dfn(saved.playerOne.at(host, "clash"))).toBe(6);
  attach(saved, saved.playerOne.at(weapon, "accessory").instanceId);
  expect(g.playerOne.at(weapon, "accessory")).toBeDefined();
});
it("negated Moxie creates no Badge", () => {
  const g = fixture();
  g.playerOne.play(g.playerOne.at(moxie, "hand"));
  g.playerTwo.respond(negate);
  settle(g);
  expect(badges(g)).toEqual([]);
});
it("an occupied ordinary host cannot accept Badge before its attached ability applies", () => {
  const g = fixture();
  enter(g);
  attach(g, g.playerOne.at(weapon, "accessory").instanceId);
  const before = structuredClone(g.state);
  expect(
    g.fail({
      type: "attachWeapon",
      playerId: "player-one",
      weaponId: badges(g)[0].instanceId,
      targetId: g.playerOne.at(host, "clash").instanceId,
    }),
  ).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("player two's Moxie creates a Badge under player two's control", () => {
  const g = Spec.fromFixture({
    activePlayer: "player-two",
    turnNumber: 3,
    definitions: [hero, red],
    playerOne: { contender: hero },
    playerTwo: { contender: hero, hand: [moxie], resource: [red, red, red], deck: [red, red] },
  });
  g.playerTwo.play(moxie);
  settle(g);
  const badge = badges(g)[0];
  expect(badge.controller).toBe("player-two");
  g.run({
    type: "attachWeapon",
    playerId: "player-two",
    weaponId: badge.instanceId,
    targetId: g.playerTwo.at(moxie, "clash").instanceId,
  });
  expect(g.playerTwo.dfn(g.playerTwo.at(moxie, "clash"))).toBe(2);
});
it("Badge attachment requires its printed red resource payment", () => {
  const g = fixture(false, 2);
  enter(g);
  const before = structuredClone(g.state);
  expect(
    g.fail({
      type: "attachWeapon",
      playerId: "player-one",
      weaponId: badges(g)[0].instanceId,
      targetId: g.playerOne.at(host, "clash").instanceId,
    }),
  ).toBeTruthy();
  expect(g.state).toEqual(before);
});
