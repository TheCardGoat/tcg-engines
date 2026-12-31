import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type {
  AcActionCard,
  AcAccessoryCard,
  AcClashCard,
  AcContenderCard,
} from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const confiscate = getCard("ac-ac2-045");
const hero: AcContenderCard = {
  id: "confiscate-hero",
  name: "Hero",
  cardType: "contender",
  colors: [],
  health: 30,
  attack: 0,
  defense: 0,
};
const body: AcClashCard = {
  id: "confiscate-body",
  name: "Body",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 2,
  defense: 10,
};
const resource: AcActionCard = {
  id: "confiscate-resource",
  name: "Resource",
  cardType: "action",
  subtype: "basic",
  colors: ["green"],
  cost: { total: 0 },
  effects: [],
};
const weapon: AcAccessoryCard = {
  id: "confiscate-weapon",
  name: "Weapon",
  cardType: "accessory",
  subtype: "weapon",
  colors: [],
  cost: { total: 0 },
  attachCost: {},
  abilities: [
    {
      kind: "triggered",
      text: "Enter: Draw one",
      trigger: { event: "enterPlay" },
      effects: [{ type: "draw", controller: "friendly", amount: 1 }],
    },
  ],
};
const contenderWeapon: AcAccessoryCard = {
  ...weapon,
  id: "confiscate-contender-weapon",
  name: "Contender Weapon",
  subtype: "contender-weapon",
};
const irrefutable: AcAccessoryCard = {
  ...weapon,
  id: "confiscate-irrefutable",
  name: "Irrefutable Weapon",
  keywords: ["irrefutable"],
};
const freeAttach: AcActionCard = {
  ...resource,
  id: "confiscate-free-attach",
  name: "Free Attach",
  effects: [
    {
      type: "attach",
      weapon: {
        type: "declared",
        index: 0,
        selector: {
          type: "card",
          cardTypes: ["accessory"],
          controller: "friendly",
          zones: ["accessory"],
        },
      },
      host: {
        type: "declared",
        index: 1,
        selector: { type: "card", cardTypes: ["clash"], zones: ["clash"], controller: "friendly" },
      },
    },
  ],
};
const counter: AcActionCard = {
  ...resource,
  id: "confiscate-counter",
  name: "Counter",
  subtype: "quick",
  counterTags: ["counter-play"],
};
const negate: AcActionCard = {
  ...counter,
  id: "confiscate-negate",
  name: "Negate",
  effects: [{ type: "negate" }],
};
function game(open = false, card = weapon) {
  return Spec.fromFixture({
    definitions: [hero, body, resource, card, freeAttach, counter, negate],
    portalOpen: open,
    playerOne: {
      contender: hero,
      clash: [body],
      hand: [card, freeAttach, resource, negate, counter],
      deck: [resource, resource],
    },
    playerTwo: {
      contender: hero,
      hand: [confiscate, card],
      resource: [resource],
      deck: [resource, resource],
    },
  });
}
function settle(g: Spec) {
  while (g.state.responseWindow && !g.state.pendingChoices.length)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function respond(g: Spec, card = weapon) {
  g.playerOne.play(card);
  g.playerTwo.respond(confiscate);
  settle(g);
}
it("Confiscate returns the Weapon instead of entering and does not trigger Enter", () => {
  const g = game(true),
    before = g.playerOne.handCount();
  respond(g);
  expect(g.playerOne.zone(weapon)).toBe("hand");
  expect(g.playerOne.handCount()).toBe(before);
  expect(g.playerTwo.zone(confiscate)).toBe("oblivion");
});
it("closed-Portal Confiscate allows entry and Enter but blocks manual attachment atomically", () => {
  const g = game(),
    before = g.playerOne.handCount();
  respond(g);
  expect(g.playerOne.zone(weapon)).toBe("accessory");
  expect(g.playerOne.handCount()).toBe(before);
  const state = structuredClone(g.state);
  expect(g.playerOne.attachFail(weapon, g.playerOne.at(body, "clash"))).toBeTruthy();
  expect(g.state).toEqual(state);
});
it("closed-Portal Confiscate also blocks free attachment effects", () => {
  const g = game();
  respond(g);
  g.playerOne.playAndResolve(freeAttach, g.playerOne.at(weapon, "accessory"), undefined, [
    g.playerOne.at(body, "clash"),
  ]);
  expect(g.playerOne.zone(weapon)).toBe("accessory");
  expect(g.playerOne.at(weapon, "accessory").attachedTo).toBeUndefined();
});
it("Confiscate's attachment restriction expires at turn end", () => {
  const g = game();
  respond(g);
  g.playerOne.endTurn();
  g.playerTwo.passRound();
  g.playerTwo.endTurn();
  g.playerOne.passRound();
  g.playerOne.attach(weapon, g.playerOne.at(body, "clash"));
  expect(g.playerOne.at(weapon, "clash").attachedTo).toBe(g.playerOne.at(body, "clash").instanceId);
});
it("a copied Confiscate restriction blocks the same Weapon", () => {
  const original = game();
  respond(original);
  const g = Spec.fromState(structuredClone(original.state)),
    before = structuredClone(g.state);
  expect(g.playerOne.attachFail(weapon, g.playerOne.at(body, "clash"))).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("a copied entry replacement returns its incoming Weapon without Enter", () => {
  const original = game(true);
  original.playerOne.play(weapon);
  original.playerTwo.respond(confiscate);
  const g = Spec.fromState(structuredClone(original.state)),
    before = g.playerOne.handCount();
  settle(g);
  expect(g.playerOne.zone(weapon)).toBe("hand");
  expect(g.playerOne.handCount()).toBe(before + 1);
});
it("closed-Portal Confiscate does not prevent a Contender Weapon from attaching to a Contender", () => {
  const g = game(false, contenderWeapon);
  respond(g, contenderWeapon);
  g.playerOne.attach(contenderWeapon, g.playerOne.contender());
  expect(g.playerOne.at(contenderWeapon, "accessory").attachedTo).toBe(
    g.playerOne.contender().instanceId,
  );
});
it("Irrefutable prevents the open-Portal entry replacement", () => {
  const g = game(true, irrefutable),
    before = g.playerOne.handCount();
  respond(g, irrefutable);
  expect(g.playerOne.zone(irrefutable)).toBe("accessory");
  expect(g.playerOne.handCount()).toBe(before);
});
it("negating Confiscate permits entry and attachment", () => {
  const g = game();
  g.playerOne.play(weapon);
  g.playerTwo.respond(confiscate);
  g.playerOne.respond(negate);
  settle(g);
  g.playerOne.attach(weapon, g.playerOne.at(body, "clash"));
  expect(g.playerOne.zone(weapon)).toBe("clash");
});
it("Confiscate rejects a non-Weapon play without mutation", () => {
  const g = game();
  g.playerOne.play(resource);
  const before = structuredClone(g.state);
  expect(g.playerTwo.respondFail(confiscate)).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("Confiscate rejects its controller's Weapon play", () => {
  const g = game();
  g.playerOne.endTurn();
  g.playerTwo.passRound();
  g.playerTwo.play(weapon);
  g.playerOne.respond(counter);
  const before = structuredClone(g.state);
  expect(g.playerTwo.respondFail(confiscate)).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("a stored entry replacement survives a save after Confiscate has resolved", () => {
  const original = game(true);
  original.playerOne.play(weapon);
  original.playerTwo.respond(confiscate);
  for (let n = 0; n < 12 && !original.state.standby.some((s) => s.returnInsteadOfEntering); n++) {
    if (!original.state.responseWindow) throw new Error("Missing entry response window");
    original.asPlayer(original.state.responseWindow.openFor).passRound();
  }
  expect(original.state.standby.some((s) => s.returnInsteadOfEntering)).toBe(true);
  const g = Spec.fromState(structuredClone(original.state));
  settle(g);
  expect(g.playerOne.zone(weapon)).toBe("hand");
  expect(original.playerOne.zone(weapon)).toBe("standby");
});
it("the declared free-attachment path attaches normally without Confiscate", () => {
  const g = game();
  g.playerOne.playAndResolve(weapon);
  g.playerOne.playAndResolve(freeAttach, g.playerOne.at(weapon, "accessory"), undefined, [
    g.playerOne.at(body, "clash"),
  ]);
  expect(g.playerOne.at(weapon, "clash").attachedTo).toBe(g.playerOne.at(body, "clash").instanceId);
});
