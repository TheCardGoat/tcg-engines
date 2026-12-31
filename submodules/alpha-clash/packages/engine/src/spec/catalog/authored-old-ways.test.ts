import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcAccessoryCard, AcClashCard } from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const action = getCard("ac-ac6-037");
const black: AcActionCard = {
  id: "old-black",
  name: "Black",
  cardType: "action",
  subtype: "basic",
  colors: ["black"],
  cost: { total: 0 },
  effects: [],
};
const body: AcClashCard = {
  id: "old-body",
  name: "Body",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 1,
  defense: 8,
};
const weapon: AcAccessoryCard = {
  id: "old-weapon",
  name: "Weapon",
  cardType: "accessory",
  subtype: "weapon",
  colors: [],
  cost: { total: 0 },
  attachCost: {},
  abilities: [
    {
      kind: "static",
      text: "Host +2/+0",
      statMod: { target: { type: "self" }, attack: 2, defense: 0 },
    },
  ],
};
const cw: AcAccessoryCard = { ...weapon, id: "old-cw", subtype: "contender-weapon" };
const relic: AcAccessoryCard = {
  id: "old-relic",
  name: "Relic",
  cardType: "accessory",
  subtype: "relic",
  colors: [],
  cost: { total: 0 },
};
const chosen = { type: "card", zones: ["accessory", "clash"], chosen: true } as const;
const detach: AcActionCard = {
  ...black,
  id: "old-detach",
  subtype: "quick",
  counterTags: ["counter-play"],
  effects: [{ type: "detach", target: chosen }],
};
const bounce: AcActionCard = {
  ...detach,
  id: "old-bounce",
  effects: [{ type: "returnToHand", target: chosen }],
};
const negate: AcActionCard = { ...detach, id: "old-negate", effects: [{ type: "negate" }] };
const protect: AcActionCard = {
  ...black,
  id: "old-protect",
  effects: [{ type: "preventSendingToOblivion", target: chosen, duration: "endOfTurn" }],
};
function fixture(def = weapon, own = false, attach = true, host = body) {
  const g = Spec.fromFixture({
    turnNumber: 2,
    activePlayer: "player-two",
    definitions: [black, body, host, def, relic, detach, bounce, negate, protect],
    playerOne: {
      hand: [action, protect],
      clash: [host],
      accessory: own ? [def, relic] : [relic],
      resource: [black, black],
      deck: [black, black],
    },
    playerTwo: {
      hand: [detach, bounce, negate],
      clash: [host],
      accessory: own ? [] : [def],
      deck: [black, black],
    },
  });
  if (!own && attach)
    g.playerTwo.attach(
      def,
      def.subtype === "contender-weapon" ? g.playerTwo.contender() : g.playerTwo.at(host, "clash"),
    );
  g.playerTwo.endTurn();
  g.playerOne.turn("skip");
  if (own && attach)
    g.playerOne.attach(
      def,
      def.subtype === "contender-weapon" ? g.playerOne.contender() : g.playerOne.at(host, "clash"),
    );
  return g;
}
function settle(g: Spec) {
  while (
    g.state.responseWindow &&
    !g.state.pendingChoices.length &&
    g.state.phase.name !== "complete"
  )
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function target(g: Spec, def = weapon, own = false) {
  return (own ? g.playerOne : g.playerTwo).at(def, "clash");
}
it("matches its printed Basic cost and reprint", () => {
  expect(action).toMatchObject({
    cardType: "action",
    subtype: "basic",
    cost: { total: 2, pips: { black: 1 } },
    text: "Send target attached Weapon to Oblivion.",
  });
  expect(getCard("ac-vtd1-017-p-black").id).toBe(action.id);
});
it.each([false, true])(
  "sends an attached Weapon with friendly=%s to its owner's Oblivion",
  (own) => {
    const g = fixture(weapon, own);
    const id = target(g, weapon, own).instanceId;
    const driver = own ? g.playerOne : g.playerTwo;
    expect(driver.atk(body)).toBe(3);
    g.playerOne.play(action, target(g, weapon, own));
    settle(g);
    expect(g.state.cards[id].zone).toBe("oblivion");
    expect(g.state.cards[id].attachedTo).toBeUndefined();
    expect(driver.atk(body)).toBe(1);
    expect(driver.at(body, "clash")).toBeDefined();
  },
);
it.each([false, true])("includes an attached Contender Weapon with friendly=%s", (own) => {
  const g = fixture(cw, own);
  const id = (own ? g.playerOne : g.playerTwo).at(cw, "accessory").instanceId;
  g.playerOne.play(action, g.state.cards[id]);
  settle(g);
  expect(g.state.cards[id].zone).toBe("oblivion");
  expect(g.state.cards[id].attachedTo).toBeUndefined();
});
it("rejects an unattached Weapon before payment", () => {
  const g = fixture(weapon, false, false);
  const before = structuredClone(g.state);
  g.playerOne.playFail(action, g.playerTwo.at(weapon, "accessory"));
  expect(g.state).toEqual(before);
});
it("rejects a Relic before payment", () => {
  const g = fixture();
  const before = structuredClone(g.state);
  g.playerOne.playFail(action, g.playerOne.at(relic, "accessory"));
  expect(g.state).toEqual(before);
});
it("rejects a Clash host rather than its attached Weapon", () => {
  const g = fixture();
  const before = structuredClone(g.state);
  g.playerOne.playFail(action, g.playerTwo.at(body, "clash"));
  expect(g.state).toEqual(before);
});
it("rejects a missing target before payment", () => {
  const g = fixture();
  const before = structuredClone(g.state);
  g.playerOne.playFail(action);
  expect(g.state).toEqual(before);
});
it("response detachment invalidates the target", () => {
  const g = fixture();
  const id = target(g).instanceId;
  g.playerOne.play(action, target(g));
  g.playerTwo.respond(detach, g.state.cards[id]);
  settle(g);
  expect(g.state.cards[id].zone).toBe("accessory");
  expect(g.state.cards[id].attachedTo).toBeUndefined();
  expect(g.playerTwo.atk(body)).toBe(1);
});
it("response bounce invalidates the target", () => {
  const g = fixture();
  const id = target(g).instanceId;
  g.playerOne.play(action, target(g));
  g.playerTwo.respond(bounce, g.state.cards[id]);
  settle(g);
  expect(g.state.cards[id].zone).toBe("hand");
});
it("negation leaves the Weapon attached", () => {
  const g = fixture();
  const id = target(g).instanceId;
  g.playerOne.play(action, target(g));
  g.playerTwo.respond(negate);
  settle(g);
  expect(g.state.cards[id].zone).toBe("clash");
  expect(g.state.cards[id].attachedTo).toBeDefined();
});
it("a send prohibition prevents removal", () => {
  const g = fixture();
  const id = target(g).instanceId;
  g.playerOne.play(protect, target(g));
  settle(g);
  g.playerOne.play(action, target(g));
  settle(g);
  expect(g.state.cards[id].zone).toBe("clash");
  expect(g.state.cards[id].attachedTo).toBeDefined();
});
it("saved Standby retains the declared Weapon", () => {
  const g = fixture();
  const id = target(g).instanceId;
  g.playerOne.play(action, target(g));
  const saved = Spec.fromState(structuredClone(g.state));
  settle(saved);
  expect(saved.state.cards[id].zone).toBe("oblivion");
});
it("Safeguard on the host does not protect its Weapon", () => {
  const safe = { ...body, keywords: ["safeguard"] as const };
  const g = fixture(weapon, false, true, safe);
  const id = target(g).instanceId;
  g.playerOne.play(action, target(g));
  settle(g);
  expect(g.state.cards[id].zone).toBe("oblivion");
});
it("Safeguard on the opposing Weapon blocks declaration", () => {
  const safe = { ...weapon, keywords: ["safeguard"] as const };
  const g = fixture(safe);
  const before = structuredClone(g.state);
  g.playerOne.playFail(action, target(g));
  expect(g.state).toEqual(before);
});

it("can send an attached token Weapon and the token ceases to exist", () => {
  const factory: AcActionCard = {
    ...black,
    id: "old-factory",
    effects: [
      {
        type: "createTokens",
        controller: "friendly",
        amount: 1,
        token: { name: "Token Weapon", cardType: "accessory", subtype: "weapon", attachCost: {} },
      },
    ],
  };
  const g = Spec.fromFixture({
    definitions: [black, body, factory],
    playerOne: { hand: [factory, action], resource: [black, black], clash: [body] },
  });
  g.playerOne.play(factory);
  settle(g);
  const token = Object.values(g.state.cards).find((c) => c.isToken && c.zone === "accessory");
  if (!token) throw new Error("Missing token");
  g.playerOne.attach(token, g.playerOne.at(body, "clash"));
  g.playerOne.play(action, token);
  settle(g);
  expect(g.state.cards[token.instanceId]).toBeUndefined();
  expect(g.playerOne.at(body, "clash")).toBeDefined();
});
