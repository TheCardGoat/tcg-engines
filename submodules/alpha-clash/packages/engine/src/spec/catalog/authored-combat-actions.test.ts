import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type {
  AcActionCard,
  AcAccessoryCard,
  AcClashCard,
  AcColor,
  AcContenderCard,
} from "@tcg/alpha-clash-types";
import { hasKeyword } from "../../index.ts";
import { Spec } from "../../testing/index.ts";
const shatter = getCard("ac-ac3-033"),
  revital = getCard("ac-ac3-060"),
  down = getCard("ac-ac3-004"),
  unstoppable = getCard("ac-ac3-052");
const hero: AcContenderCard = {
  id: "combat-action-hero",
  name: "Magnate, Fixture",
  cardType: "contender",
  colors: ["green", "white", "black"],
  affiliation: "discarded",
  health: 30,
  attack: 1,
  defense: 0,
};
const body: AcClashCard = {
  id: "combat-action-body",
  name: "Magnate, Fixture",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 5,
  defense: 10,
};
const other: AcClashCard = {
  ...body,
  id: "combat-action-other",
  name: "Other",
  attack: 1,
  defense: 1,
};
const accessory: AcAccessoryCard = {
  id: "combat-action-accessory",
  name: "Accessory",
  cardType: "accessory",
  subtype: "relic",
  colors: [],
  cost: { total: 0 },
};
const resource: AcActionCard = {
  id: "combat-action-resource",
  name: "Resource",
  cardType: "action",
  subtype: "basic",
  colors: ["green", "white", "black"],
  cost: { total: 0 },
  effects: [],
};
const bounce: AcActionCard = {
  ...resource,
  id: "combat-action-bounce",
  name: "Bounce",
  subtype: "quick",
  counterTags: ["counter-play"],
  effects: [
    {
      type: "returnToHand",
      target: { type: "card", cardTypes: ["clash"], zones: ["clash"], chosen: true },
    },
  ],
};
function game(
  card = shatter,
  colors: readonly AcColor[] = hero.colors,
  portalOpen = false,
  affiliation = hero.affiliation,
) {
  const h: AcContenderCard = { ...hero, colors, affiliation };
  return Spec.fromFixture({
    definitions: [h, body, other, resource, accessory, bounce],
    portalOpen,
    playerOne: {
      contender: h,
      health: 20,
      clash: [body],
      hand: [card, resource],
      resource: Array(4).fill(resource),
      deck: Array(5).fill(resource),
      accessory: [accessory],
    },
    playerTwo: {
      contender: h,
      health: 21,
      clash: [{ card: other, ready: false }, body],
      hand: [bounce],
      deck: Array(5).fill(resource),
      accessory: [accessory],
    },
  });
}
function buff(g: Spec) {
  g.playerOne.attack(body, g.playerTwo.at(other, "clash"));
  g.playerTwo.passRound();
  g.playerTwo.passRound();
}
function settle(g: Spec) {
  while (g.state.responseWindow && !g.state.pendingChoices.length)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function answer(g: Spec, optionId: string) {
  const c = g.state.pendingChoices[0];
  if (!c) throw new Error("Missing choice");
  g.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId });
  settle(g);
}
it("Shattering Blow buffs, grants Victory and destroys the chosen opposing Accessory", () => {
  const g = game();
  buff(g);
  g.playerOne.playAndResolve(shatter, g.playerOne.at(body, "clash"));
  expect(g.playerOne.atk(body)).toBe(7);
  expect(g.playerOne.dfn(body)).toBe(12);
  g.clashToDamage();
  const target = g.playerTwo.at(accessory, "accessory");
  answer(g, target.instanceId);
  expect(g.playerTwo.zone(target)).toBe("oblivion");
  expect(g.playerOne.zone(accessory)).toBe("accessory");
  g.playerOne.endTurn();
  expect(g.playerOne.atk(body)).toBe(5);
});
it("Shattering Blow allows an opposing Clash target", () => {
  const g = game();
  buff(g);
  g.playerOne.playAndResolve(shatter, g.playerTwo.at(body, "clash"));
  expect(g.playerTwo.atk(body)).toBe(7);
  expect(g.playerOne.atk(body)).toBe(5);
});
it("Shattering Blow rejects a non-green Contender before payment", () => {
  const g = game(shatter, ["white"]);
  buff(g);
  const before = structuredClone(g.state);
  expect(g.playerOne.playFail(shatter, g.playerOne.at(body, "clash"))).toBeTruthy();
  expect(g.state).toEqual(before);
});
it.each(["own", "opposing", "same"])(
  "Triumphant Revitalization declares both targets and heals the %s Contender",
  (kind) => {
    const g = game(revital);
    buff(g);
    const target = kind === "same" ? g.playerOne.contender() : g.playerOne.at(body, "clash");
    const heal = kind === "opposing" ? g.playerTwo.contender() : g.playerOne.contender(),
      before = g.playerOne.handCount();
    g.playerOne.playAndResolve(revital, target, undefined, [heal]);
    expect(g.playerOne.handCount()).toBe(before);
    expect(g.playerOne.health()).toBe(kind === "opposing" ? 20 : 23);
    expect(g.playerTwo.health()).toBe(kind === "opposing" ? 24 : 21);
    expect(g.playerOne.atk(target)).toBe(kind === "same" ? 2 : 6);
    expect(g.playerOne.dfn(target)).toBe(kind === "same" ? 1 : 11);
  },
);
it("Triumphant Revitalization rejects a missing second target and an opposing first target", () => {
  const g = game(revital);
  buff(g);
  const before = structuredClone(g.state);
  expect(g.playerOne.playFail(revital, g.playerOne.at(body, "clash"))).toBeTruthy();
  expect(g.state).toEqual(before);
  expect(
    g.playerOne.playFail(revital, g.playerTwo.at(body, "clash"), undefined, [
      g.playerOne.contender(),
    ]),
  ).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("Triumphant Revitalization rejects a non-white Contender", () => {
  const g = game(revital, ["green"]);
  buff(g);
  const before = structuredClone(g.state);
  expect(
    g.playerOne.playFail(revital, g.playerOne.at(body, "clash"), undefined, [
      g.playerOne.contender(),
    ]),
  ).toBeTruthy();
  expect(g.state).toEqual(before);
});
it.each([false, true])(
  "You're Going Down draws, grants Necrotic, and discards only with Portal open=%s",
  (portal) => {
    const g = game(down, hero.colors, portal);
    buff(g);
    const before = g.playerOne.handCount();
    g.playerOne.playAndResolve(down, g.playerOne.at(body, "clash"));
    expect(hasKeyword(g.state, g.playerOne.at(body, "clash").instanceId, "necrotic")).toBe(true);
    if (!portal) {
      const c = g.state.pendingChoices[0];
      expect(c.kind).toBe("target");
      answer(g, g.playerOne.hand(resource).instanceId);
    }
    expect(g.playerOne.handCount()).toBe(before - (portal ? 0 : 1));
    g.clashToDamage();
    g.playerOne.endTurn();
    expect(hasKeyword(g.state, g.playerOne.at(body, "clash").instanceId, "necrotic")).toBe(false);
  },
);
it.each(["color", "affiliation"])("You're Going Down enforces its Contender %s", (missing) => {
  const g = game(
    down,
    missing === "color" ? ["green"] : hero.colors,
    false,
    missing === "affiliation" ? "alpha" : "discarded",
  );
  buff(g);
  const before = structuredClone(g.state);
  expect(g.playerOne.playFail(down, g.playerOne.at(body, "clash"))).toBeTruthy();
  expect(g.state).toEqual(before);
});
it.each([false, true])(
  "I'm Unstoppable permits optional draw=%s and prevents all obstruction",
  (draw) => {
    const g = game(unstoppable);
    const before = g.playerOne.handCount();
    g.playerOne.playAndResolve(unstoppable, g.playerOne.at(body, "clash"));
    answer(g, draw ? "yes" : "no");
    expect(g.playerOne.atk(body)).toBe(6);
    expect(g.playerOne.handCount()).toBe(before - 1 + Number(draw));
    g.playerOne.attack(body, g.playerTwo.contender());
    g.playerTwo.passRound();
    const state = structuredClone(g.state);
    expect(g.playerTwo.obstructFail([g.playerTwo.at(body, "clash")])).toBeTruthy();
    expect(g.state).toEqual(state);
    g.clashToDamage();
    g.playerOne.endTurn();
    expect(g.playerOne.atk(body)).toBe(5);
  },
);
it("I'm Unstoppable can target a friendly Magnate Contender", () => {
  const g = game(unstoppable);
  g.playerOne.playAndResolve(unstoppable, g.playerOne.contender());
  answer(g, "no");
  expect(g.playerOne.atk(g.playerOne.contender())).toBe(2);
});
it("I'm Unstoppable rejects an opposing Magnate", () => {
  const g = game(unstoppable);
  const before = structuredClone(g.state);
  expect(g.playerOne.playFail(unstoppable, g.playerTwo.at(body, "clash"))).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("I'm Unstoppable does not offer the draw after its target leaves in response", () => {
  const g = game(unstoppable);
  const before = g.playerOne.handCount();
  g.playerOne.play(unstoppable, g.playerOne.at(body, "clash"));
  g.playerTwo.respond(bounce, g.playerOne.at(body, "clash"));
  settle(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerOne.handCount()).toBe(before);
  expect(g.playerOne.atk(g.playerOne.hand(body))).toBe(5);
});
it("I'm Unstoppable's obstruction restriction expires at turn end", () => {
  const g = game(unstoppable);
  g.playerOne.playAndResolve(unstoppable, g.playerOne.at(body, "clash"));
  answer(g, "no");
  g.playerOne.endTurn();
  g.playerTwo.passRound();
  g.playerTwo.endTurn();
  g.playerOne.passRound();
  g.playerOne.attack(body, g.playerTwo.contender());
  g.playerTwo.passRound();
  g.playerTwo.obstruct([g.playerTwo.at(body, "clash")]);
  expect(g.state.clash?.obstructors).toContain(g.playerTwo.at(body, "clash").instanceId);
});
it("I'm Unstoppable rejects a friendly Clash whose name is not Magnate", () => {
  const g = Spec.fromFixture({
    definitions: [hero, other, resource],
    playerOne: {
      contender: hero,
      clash: [other],
      hand: [unstoppable],
      resource: [resource, resource],
    },
  });
  const before = structuredClone(g.state);
  expect(g.playerOne.playFail(unstoppable, g.playerOne.at(other, "clash"))).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("a copied Shattering Blow grant still triggers on the recipient's Victory", () => {
  const original = game();
  buff(original);
  original.playerOne.playAndResolve(shatter, original.playerOne.at(body, "clash"));
  const g = Spec.fromState(structuredClone(original.state));
  g.clashToDamage();
  answer(g, g.playerOne.at(accessory, "accessory").instanceId);
  expect(g.playerOne.zone(accessory)).toBe("oblivion");
  expect(original.playerOne.zone(accessory)).toBe("accessory");
});
it("Triumphant Revitalization's two-target buff expires while the heal persists", () => {
  const g = game(revital);
  buff(g);
  g.playerOne.playAndResolve(revital, g.playerOne.at(body, "clash"), undefined, [
    g.playerOne.contender(),
  ]);
  g.clashToDamage();
  g.playerOne.endTurn();
  expect(g.playerOne.atk(body)).toBe(5);
  expect(g.playerOne.dfn(body)).toBe(10);
  expect(g.playerOne.health()).toBe(23);
});

it("Triumphant Revitalization cancels its whole paragraph when the healing target gains Safeguard", () => {
  const shield: AcActionCard = {
    ...resource,
    id: "revitalization-shield",
    name: "Safeguard Contender",
    subtype: "quick",
    counterTags: ["counter-play"],
    effects: [
      {
        type: "gainKeyword",
        target: { type: "contender", controller: "friendly" },
        keyword: "safeguard",
        duration: "endOfTurn",
      },
    ],
  };
  const g = Spec.fromFixture({
    definitions: [hero, body, other, resource, shield],
    playerOne: {
      contender: hero,
      health: 20,
      clash: [body],
      hand: [revital],
      resource: [resource],
      deck: [resource],
    },
    playerTwo: {
      contender: hero,
      health: 21,
      hand: [shield],
      clash: [{ card: other, ready: false }],
    },
  });
  buff(g);
  g.playerOne.play(revital, g.playerOne.at(body, "clash"), undefined, [g.playerTwo.contender()]);
  g.playerTwo.respond(shield);
  const saved = Spec.fromState(JSON.parse(JSON.stringify(g.state)));
  settle(saved);
  expect(saved.playerOne.atk(body)).toBe(5);
  expect(saved.playerOne.dfn(body)).toBe(10);
  expect(saved.playerTwo.health()).toBe(21);
  expect(saved.playerOne.handCount()).toBe(0);
  expect(
    saved.playerOne.instances(resource).filter((c) => c.zone === "resource" && !c.ready),
  ).toHaveLength(1);
});

it("Triumphant Revitalization neither heals nor draws after its buff target leaves play during Standby", () => {
  const g = game(revital);
  buff(g);
  const count = g.playerOne.handCount();
  g.playerOne.play(revital, g.playerOne.at(body, "clash"), undefined, [g.playerOne.contender()]);
  g.playerTwo.respond(bounce, g.playerOne.at(body, "clash"));
  settle(g);
  expect(g.playerOne.zone(body)).toBe("hand");
  expect(g.playerOne.health()).toBe(20);
  expect(g.playerOne.handCount()).toBe(count);
});
