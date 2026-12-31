import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcClashCard, AcContenderCard } from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";

const strategy = getCard("ac-ac4-092"),
  iconic = getCard("ac-ac4-161");
const hero: AcContenderCard = {
  id: "sadistic-hero",
  name: "Blue Hero",
  cardType: "contender",
  colors: ["blue"],
  health: 30,
  attack: 1,
  defense: 0,
};
const resource: AcActionCard = {
  id: "sadistic-resource",
  name: "Resource",
  cardType: "action",
  subtype: "basic",
  colors: ["blue"],
  cost: { total: 0 },
  effects: [],
};
const body: AcClashCard = {
  id: "sadistic-body",
  name: "Body",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 3,
  defense: 10,
};
const other: AcClashCard = { ...body, id: "sadistic-other", name: "Other" };
const quick: AcActionCard = {
  ...resource,
  id: "sadistic-quick",
  subtype: "quick",
  counterTags: ["counter-play"],
};
const negate: AcActionCard = { ...quick, id: "sadistic-negate", effects: [{ type: "negate" }] };
const bounce: AcActionCard = {
  ...quick,
  id: "sadistic-bounce",
  effects: [{ type: "returnToHand", target: { type: "card", zones: ["clash"], chosen: true } }],
};
const borrow: AcActionCard = {
  ...resource,
  id: "sadistic-borrow",
  effects: [
    {
      type: "takeControl",
      target: { type: "card", zones: ["clash"], chosen: true },
    },
  ],
};
const guard: AcActionCard = {
  ...resource,
  id: "sadistic-guard",
  effects: [
    {
      type: "banishOnLeave",
      target: { type: "card", zones: ["clash"], chosen: true },
      duration: "endOfTurn",
    },
  ],
};
function fixture(
  card = strategy,
  host = body,
  face = hero,
  resources = [resource, resource],
  duplicates: AcClashCard[] = [],
) {
  return Spec.fromFixture({
    turnNumber: 3,
    definitions: [
      hero,
      face,
      resource,
      host,
      other,
      negate,
      bounce,
      borrow,
      guard,
      ...duplicates,
      ...resources,
    ],
    playerOne: {
      contender: face,
      hand: [card, borrow, guard],
      resource: resources,
      clash: [host, other],
    },
    playerTwo: { contender: hero, hand: [negate, bounce], clash: [host], resource: duplicates },
  });
}
function settle(g: Spec) {
  while (g.state.responseWindow && !g.state.pendingChoices.length)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function attack(g: Spec, host = body, obstruct = true) {
  g.playerOne.attack(g.playerOne.at(host, "clash"), g.playerTwo.contender());
  g.playerTwo.passRound();
  if (obstruct) g.playerTwo.obstruct([g.playerTwo.at(host, "clash")]);
  else g.playerTwo.passRound();
  settle(g);
}
it.each([strategy, iconic])(
  "$name moves the obstructing Clash to its owner's Resource Zone engaged",
  (card) => {
    const g = fixture(card);
    attack(g);
    const target = g.playerTwo.at(body, "clash");
    g.playerOne.play(card, target);
    settle(g);
    expect(g.zone(target)).toBe("resource");
    expect(g.state.cards[target.instanceId].controller).toBe("player-two");
    expect(g.state.cards[target.instanceId].ready).toBe(false);
    expect(g.playerOne.at(card, "oblivion")).toBeDefined();
    expect(g.state.sentToOblivionThisTurn["player-two"]).toBe(0);
    g.clashToDamage();
    expect(g.playerTwo.health()).toBe(30);
  },
);
it.each([strategy, iconic])(
  "$name can move the attacking friendly Clash and end the Clash",
  (card) => {
    const g = fixture(card);
    attack(g);
    const target = g.playerOne.at(body, "clash");
    g.playerOne.play(card, target);
    settle(g);
    expect(g.zone(target)).toBe("resource");
    expect(g.state.cards[target.instanceId].ready).toBe(false);
    expect(g.state.clash).toBeNull();
    expect(g.playerTwo.health()).toBe(30);
  },
);
it("rejects a Clash that is neither attacking nor obstructing", () => {
  const g = fixture();
  attack(g);
  const before = structuredClone(g.state);
  g.playerOne.playFail(strategy, g.playerOne.at(other, "clash"));
  expect(g.state).toEqual(before);
});
it("rejects a Contender even when it is attacking", () => {
  const g = fixture();
  g.playerOne.attack(g.playerOne.contender(), g.playerTwo.contender());
  g.playerTwo.passRound();
  g.playerTwo.passRound();
  const before = structuredClone(g.state);
  g.playerOne.playFail(strategy, g.playerOne.contender());
  expect(g.state).toEqual(before);
});
it("requires a blue Contender", () => {
  const red: AcContenderCard = { ...hero, id: "sadistic-red-hero", colors: ["red"] };
  const g = fixture(strategy, body, red);
  attack(g);
  const before = structuredClone(g.state);
  g.playerOne.playFail(strategy, g.playerTwo.at(body, "clash"));
  expect(g.state).toEqual(before);
});
it("accepts a multicolor Contender that includes blue", () => {
  const face: AcContenderCard = { ...hero, id: "sadistic-multi", colors: ["red", "blue"] };
  const g = fixture(strategy, body, face);
  attack(g);
  g.playerOne.play(strategy, g.playerTwo.at(body, "clash"));
  settle(g);
  expect(g.playerTwo.at(body, "resource")).toBeDefined();
});
it("requires two total resources", () => {
  const g = fixture(strategy, body, hero, [resource]);
  attack(g);
  const before = structuredClone(g.state);
  g.playerOne.playFail(strategy, g.playerTwo.at(body, "clash"));
  expect(g.state).toEqual(before);
});
it("requires a blue resource", () => {
  const red: AcActionCard = { ...resource, id: "sadistic-red", colors: ["red"] };
  const g = fixture(strategy, body, hero, [red, red]);
  attack(g);
  const before = structuredClone(g.state);
  g.playerOne.playFail(strategy, g.playerTwo.at(body, "clash"));
  expect(g.state).toEqual(before);
});
it("Bound with an existing duplicate is an illegal target before payment", () => {
  const host: AcClashCard = { ...body, id: "sadistic-bound", keywords: ["bound"] };
  const g = fixture(strategy, host, hero, undefined, [host]);
  attack(g, host);
  const before = structuredClone(g.state);
  g.playerOne.playFail(strategy, g.playerTwo.at(host, "clash"));
  expect(g.state).toEqual(before);
});
it("Bound can enter an owner's Resource Zone without a duplicate", () => {
  const host: AcClashCard = { ...body, id: "sadistic-bound-single", keywords: ["bound"] };
  const g = fixture(strategy, host);
  attack(g, host);
  g.playerOne.play(strategy, g.playerTwo.at(host, "clash"));
  settle(g);
  expect(g.playerTwo.at(host, "resource")).toBeDefined();
});
it("Rivaled cannot enter its owner's Resource Zone", () => {
  const host: AcClashCard = { ...body, id: "sadistic-rivaled", keywords: ["rivaled"] };
  const g = fixture(strategy, host);
  attack(g, host);
  const before = structuredClone(g.state);
  g.playerOne.playFail(strategy, g.playerTwo.at(host, "clash"));
  expect(g.state).toEqual(before);
});
it("negation leaves the target obstructing", () => {
  const g = fixture();
  attack(g);
  const target = g.playerTwo.at(body, "clash");
  g.playerOne.play(strategy, target);
  g.playerTwo.respond(negate);
  settle(g);
  expect(g.zone(target)).toBe("clash");
  expect(g.state.clash?.obstructors).toContain(target.instanceId);
});
it("a removed target is not moved again", () => {
  const g = fixture();
  attack(g);
  const target = g.playerTwo.at(body, "clash");
  g.playerOne.play(strategy, target);
  g.playerTwo.respond(bounce, target);
  settle(g);
  expect(g.zone(target)).toBe("hand");
});
it("a saved response retains the owner and participating target", () => {
  const g = fixture();
  attack(g);
  const target = g.playerTwo.at(body, "clash");
  g.playerOne.play(strategy, target);
  const copy = Spec.fromState(structuredClone(g.state));
  settle(copy);
  expect(copy.state.cards[target.instanceId].zone).toBe("resource");
  expect(copy.state.cards[target.instanceId].ready).toBe(false);
  expect(g.zone(target)).toBe("clash");
});
it("a borrowed attacker returns to its owner's resources", () => {
  const g = fixture();
  const target = g.playerTwo.at(body, "clash");
  g.playerOne.play(borrow, target);
  settle(g);
  g.playerOne.attack(target, g.playerTwo.contender());
  g.playerTwo.passRound();
  g.playerTwo.passRound();
  g.playerOne.play(strategy, target);
  settle(g);
  expect(g.zone(target)).toBe("resource");
  expect(g.state.cards[target.instanceId].controller).toBe("player-two");
  expect(g.state.cards[target.instanceId].ready).toBe(false);
});
it("moving to resources does not fire Enter, Leaves Play or Defeat", () => {
  const host: AcClashCard = {
    ...body,
    id: "sadistic-events",
    abilities: [
      {
        kind: "triggered",
        text: "Enter probe",
        trigger: { event: "enterPlay" },
        effects: [{ type: "gainHealth", controller: "friendly", amount: 5 }],
      },
      {
        kind: "triggered",
        text: "Leave probe",
        trigger: { event: "leavesPlay" },
        effects: [{ type: "gainHealth", controller: "friendly", amount: 5 }],
      },
      {
        kind: "triggered",
        text: "Defeat probe",
        trigger: { event: "defeated" },
        effects: [{ type: "gainHealth", controller: "friendly", amount: 5 }],
      },
    ],
  };
  const g = fixture(strategy, host);
  attack(g, host);
  g.playerOne.play(strategy, g.playerTwo.at(host, "clash"));
  settle(g);
  expect(g.playerTwo.at(host, "resource")).toBeDefined();
  expect(g.playerTwo.health()).toBe(30);
});
it("banish-on-leave does not replace a move to resources because the Clash remains in play", () => {
  const g = fixture();
  const target = g.playerOne.at(body, "clash");
  g.playerOne.play(guard, target);
  settle(g);
  attack(g);
  g.playerOne.play(strategy, target);
  settle(g);
  expect(g.zone(target)).toBe("resource");
  expect(g.state.cards[target.instanceId].ready).toBe(false);
});
it("a Bound duplicate arriving during the response makes the original target illegal", () => {
  const host: AcClashCard = { ...body, id: "sadistic-response-bound", keywords: ["bound"] };
  const seed: AcActionCard = {
    ...quick,
    id: "sadistic-seed",
    effects: [
      {
        type: "putIntoOwnerResource",
        target: { type: "card", zones: ["clash"], chosen: true },
        engaged: true,
      },
    ],
  };
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [host, body, seed, resource, hero],
    playerOne: { contender: hero, clash: [body], hand: [strategy], resource: [resource, resource] },
    playerTwo: { contender: hero, clash: [host, host], hand: [seed] },
  });
  g.playerOne.attack(body, g.playerTwo.contender());
  g.playerTwo.passRound();
  const targets = Object.values(g.state.cards).filter(
    (c) => c.controller === "player-two" && c.zone === "clash",
  );
  g.playerTwo.obstruct([targets[0]]);
  settle(g);
  g.playerOne.play(strategy, targets[0]);
  g.playerTwo.respond(seed, targets[1]);
  settle(g);
  expect(g.zone(targets[0])).toBe("clash");
  expect(g.zone(targets[1])).toBe("resource");
  expect(g.playerOne.at(strategy, "oblivion")).toBeDefined();
});
it("a borrowed Bound Clash checks the owner's resources before payment", () => {
  const host: AcClashCard = { ...body, id: "sadistic-borrow-bound", keywords: ["bound"] };
  const g = fixture(strategy, host, hero, undefined, [host]);
  const target = g.playerTwo.at(host, "clash");
  g.playerOne.play(borrow, target);
  settle(g);
  g.playerOne.attack(target, g.playerTwo.contender());
  g.playerTwo.passRound();
  g.playerTwo.passRound();
  const before = structuredClone(g.state);
  g.playerOne.playFail(strategy, target);
  expect(g.state).toEqual(before);
});
it("the second player can move its own attacker into resources", () => {
  const g = Spec.fromFixture({
    activePlayer: "player-two",
    turnNumber: 4,
    definitions: [hero, resource, body],
    playerOne: { contender: hero },
    playerTwo: { contender: hero, clash: [body], hand: [iconic], resource: [resource, resource] },
  });
  const target = g.playerTwo.at(body, "clash");
  g.playerTwo.attack(target, g.playerOne.contender());
  g.playerOne.passRound();
  g.playerOne.passRound();
  g.playerTwo.play(iconic, target);
  settle(g);
  expect(g.zone(target)).toBe("resource");
  expect(g.state.cards[target.instanceId].ready).toBe(false);
  expect(g.state.clash).toBeNull();
});
it("the moved resource readies on its owner's next Ready Step", () => {
  const g = fixture();
  attack(g);
  const target = g.playerTwo.at(body, "clash");
  g.playerOne.play(strategy, target);
  settle(g);
  g.clashToDamage();
  expect(g.state.cards[target.instanceId].ready).toBe(false);
  g.playerOne.endTurn();
  g.playerTwo.pass();
  expect(g.state.cards[target.instanceId].ready).toBe(true);
});
