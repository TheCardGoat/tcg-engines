import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type {
  AcActionCard,
  AcAccessoryCard,
  AcClashCard,
  AcContenderCard,
  AcCardDefinition,
} from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";

const armored = getCard("ac-ac4-139");
const resource: AcActionCard = {
  id: "armored-resource",
  name: "Red",
  cardType: "action",
  subtype: "basic",
  colors: ["red"],
  cost: { total: 0 },
  effects: [],
};
const hero: AcContenderCard = {
  id: "armored-hero",
  name: "Hero",
  cardType: "contender",
  colors: ["red"],
  health: 30,
  attack: 1,
  defense: 0,
};
const body: AcClashCard = {
  id: "armored-host",
  name: "Host",
  cardType: "clash",
  colors: ["red"],
  cost: { total: 0 },
  attack: 3,
  defense: 10,
};
const attacker = { ...body, id: "armored-attacker", name: "Attacker", attack: 4 };
const weapon: AcAccessoryCard = {
  id: "armored-weapon",
  name: "Weapon",
  cardType: "accessory",
  subtype: "weapon",
  colors: ["red"],
  cost: { total: 0 },
  attachCost: { red: 2 },
  abilities: [
    {
      kind: "static",
      text: "Attached card +1 ATK",
      statMod: { target: { type: "self" }, attack: 1 },
    },
  ],
};
const negate: AcActionCard = {
  ...resource,
  id: "armored-negate",
  subtype: "quick",
  counterTags: ["counter-trap"],
  effects: [{ type: "negate" }],
};
const nextReduction: AcActionCard = {
  ...resource,
  id: "armored-next-reduction",
  effects: [
    {
      type: "playerChoice",
      controller: "opponent",
      effects: [{ type: "nextAttachCostReduction", color: "red", amount: 2 }],
    },
  ],
};
const remove: AcActionCard = {
  ...resource,
  id: "armored-remove",
  subtype: "quick",
  counterTags: ["counter-trap"],
  effects: [{ type: "banish", target: { type: "card", zones: ["oblivion"], chosen: true } }],
};
const reducer: AcAccessoryCard = {
  id: "armored-reducer",
  name: "Reducer",
  cardType: "accessory",
  subtype: "relic",
  colors: ["red"],
  cost: { total: 0 },
  abilities: [
    {
      kind: "static",
      text: "Reduce R attach costs by two",
      attachCostReduction: {
        color: "red",
        amount: 2,
        target: {
          type: "card",
          controller: "friendly",
          cardTypes: ["accessory"],
          subtypes: ["weapon"],
        },
      },
    },
  ],
};
function fixture(
  resources: readonly AcCardDefinition[] = [resource, resource, resource, resource],
  recovered = weapon,
  hosts: readonly AcClashCard[] = [body],
  extras: readonly AcAccessoryCard[] = [],
  setTurn = 1,
) {
  return Spec.fromFixture({
    turnNumber: 3,
    definitions: [
      resource,
      hero,
      body,
      attacker,
      weapon,
      recovered,
      negate,
      remove,
      reducer,
      nextReduction,
      ...resources,
      ...hosts,
      ...extras,
    ],
    playerOne: { contender: hero, hand: [negate, remove, nextReduction], clash: [attacker] },
    playerTwo: {
      contender: hero,
      health: 20,
      clash: hosts,
      resource: resources,
      oblivion: [recovered],
      accessory: [{ card: armored, faceDown: true, setOnTurn: setTurn }, ...extras],
    },
  });
}
function settle(g: Spec) {
  g.resolveTriggerOrder();
  while (g.state.responseWindow && !g.state.pendingChoices.length) {
    g.asPlayer(g.state.responseWindow.openFor).passRound();
    g.resolveTriggerOrder();
  }
  g.resolveTriggerOrder();
}
function attack(g: Spec) {
  g.playerOne.attack(g.playerOne.at(attacker, "clash"), g.playerTwo.contender());
}
function respond(g: Spec, recovered = weapon) {
  g.playerTwo.respond(armored, g.playerTwo.at(recovered, "oblivion"));
  settle(g);
}
function choose(g: Spec, label = "Weapon to Host") {
  const c = g.state.pendingChoices[0];
  if (c?.kind !== "modal") throw new Error("Missing attachment choice");
  const option = c.options.find((o) => o.label === label);
  if (!option) throw new Error(`Missing ${label}`);
  g.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId: option.id });
  settle(g);
}
it("recovers, pays the attach cost and gives the host +2/+0", () => {
  const g = fixture();
  attack(g);
  respond(g);
  expect(g.playerTwo.at(weapon, "accessory")).toBeDefined();
  expect(g.playerTwo.atk(g.playerTwo.at(body, "clash"))).toBe(3);
  choose(g);
  const w = g.playerTwo.at(weapon, "clash");
  expect(w.attachedTo).toBe(g.playerTwo.at(body, "clash").instanceId);
  expect(g.playerTwo.atk(g.playerTwo.at(body, "clash"))).toBe(6);
  expect(
    g.playerTwo.instances(resource).filter((c) => c.zone === "resource" && c.ready),
  ).toHaveLength(0);
  expect(
    g.state.moveLog.some((e) => e.type === "effect.attach" && e.message.includes("after paying")),
  ).toBe(true);
});
it("declining leaves the recovered Weapon in the Accessory Zone", () => {
  const g = fixture();
  attack(g);
  respond(g);
  choose(g, "Do not attach");
  expect(g.playerTwo.at(weapon, "accessory").attachedTo).toBeUndefined();
  expect(g.playerTwo.atk(g.playerTwo.at(body, "clash"))).toBe(3);
  expect(
    g.playerTwo.instances(resource).filter((c) => c.zone === "resource" && c.ready),
  ).toHaveLength(2);
});
it("unpayable attachment does not prevent recovery or grant the bonus", () => {
  const g = fixture([resource, resource]);
  attack(g);
  respond(g);
  expect(g.playerTwo.at(weapon, "accessory")).toBeDefined();
  expect(g.state.pendingChoices).toEqual([]);
  expect(g.playerTwo.atk(g.playerTwo.at(body, "clash"))).toBe(3);
});
it("the attachment still requires its colored pips", () => {
  const blue = { ...resource, id: "armored-blue", colors: ["blue"] as const };
  const g = fixture([resource, resource, blue, blue]);
  attack(g);
  respond(g);
  expect(g.playerTwo.at(weapon, "accessory")).toBeDefined();
  expect(g.state.pendingChoices).toEqual([]);
});
it("static attach reductions apply to the recovered Weapon", () => {
  const g = fixture([resource, resource], weapon, [body], [reducer]);
  attack(g);
  respond(g);
  choose(g);
  expect(g.playerTwo.at(weapon, "clash").attachedTo).toBe(g.playerTwo.at(body, "clash").instanceId);
  expect(g.playerTwo.atk(g.playerTwo.at(body, "clash"))).toBe(6);
});
it("normal alternate attach-payment colors apply", () => {
  const white = { ...resource, id: "armored-white", colors: ["white"] as const };
  const substitute: AcAccessoryCard = {
    ...reducer,
    id: "armored-substitute",
    abilities: [
      { kind: "static", text: "Pay attach costs with white", attachPaymentColor: "white" },
    ],
  };
  const g = fixture([resource, white, white, white], weapon, [body], [substitute]);
  attack(g);
  respond(g);
  choose(g);
  expect(g.playerTwo.at(weapon, "clash")).toBeDefined();
});
it("no Clash host still permits recovery", () => {
  const g = fixture(undefined, weapon, []);
  attack(g);
  respond(g);
  expect(g.playerTwo.at(weapon, "accessory")).toBeDefined();
  expect(g.state.pendingChoices).toEqual([]);
});
it("a Weapon's attachment restriction is enforced", () => {
  const restricted: AcAccessoryCard = {
    ...weapon,
    id: "armored-restricted",
    attachRestriction: {
      text: "Attach only to an Alpha Clash card.",
      host: { type: "card", cardTypes: ["clash"], affiliations: ["alpha"] } as const,
    },
  };
  const g = fixture(undefined, restricted);
  attack(g);
  respond(g, restricted);
  expect(g.playerTwo.at(restricted, "accessory")).toBeDefined();
  expect(g.state.pendingChoices).toEqual([]);
});
it("a Contender Weapon is recovered but cannot attach to a Clash host", () => {
  const cw: AcAccessoryCard = {
    ...weapon,
    id: "armored-contender-weapon",
    subtype: "contender-weapon",
  };
  const g = fixture(undefined, cw);
  attack(g);
  respond(g, cw);
  expect(g.playerTwo.at(cw, "accessory")).toBeDefined();
  expect(g.state.pendingChoices).toEqual([]);
});
it("negation prevents recovery and attachment", () => {
  const g = fixture();
  attack(g);
  g.playerTwo.respond(armored, g.playerTwo.at(weapon, "oblivion"));
  g.playerOne.respond(negate);
  settle(g);
  expect(g.playerTwo.at(weapon, "oblivion")).toBeDefined();
  expect(g.state.pendingChoices).toEqual([]);
});
it("the original Weapon leaving Oblivion prevents recovery and attachment", () => {
  const g = fixture();
  attack(g);
  g.playerTwo.respond(armored, g.playerTwo.at(weapon, "oblivion"));
  g.playerOne.respond(remove, g.playerTwo.at(weapon, "oblivion"));
  settle(g);
  expect(g.playerTwo.at(weapon, "banished")).toBeDefined();
  expect(g.state.pendingChoices).toEqual([]);
});
it("preserves the recovered Weapon and paid attachment choice in a saved state", () => {
  const g = fixture();
  attack(g);
  respond(g);
  const copy = Spec.fromState(structuredClone(g.state));
  choose(copy);
  expect(copy.playerTwo.at(weapon, "clash")).toBeDefined();
  expect(g.playerTwo.at(weapon, "accessory")).toBeDefined();
});
it("only the temporary attack bonus expires at turn end", () => {
  const g = fixture();
  attack(g);
  respond(g);
  choose(g);
  g.clashToDamage();
  settle(g);
  g.playerOne.endTurn();
  g.playerTwo.pass();
  expect(g.playerTwo.atk(g.playerTwo.at(body, "clash"))).toBe(4);
  expect(g.playerTwo.at(weapon, "clash").attachedTo).toBeDefined();
});
it("cannot activate on the turn the Trap was set", () => {
  const g = fixture(undefined, weapon, undefined, undefined, 3);
  attack(g);
  const before = structuredClone(g.state);
  expect(g.playerTwo.respondFail(armored, g.playerTwo.at(weapon, "oblivion"))).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("requires a declared Weapon target before payment", () => {
  const g = fixture();
  attack(g);
  const before = structuredClone(g.state);
  expect(g.playerTwo.respondFail(armored)).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("consumes the next-attachment reduction only after attaching", () => {
  const g = fixture([resource, resource]);
  g.playerOne.playAndResolve(nextReduction);
  g.resolveTriggerOrder();
  attack(g);
  respond(g);
  choose(g);
  expect(g.playerTwo.at(weapon, "clash")).toBeDefined();
  expect(g.state.nextAttachReduction["player-two"]).toBeUndefined();
});
it("declining preserves the next-attachment reduction", () => {
  const g = fixture([resource, resource]);
  g.playerOne.playAndResolve(nextReduction);
  g.resolveTriggerOrder();
  attack(g);
  respond(g);
  choose(g, "Do not attach");
  expect(g.state.nextAttachReduction["player-two"]).toEqual({ red: 2 });
  expect(g.playerTwo.at(weapon, "accessory")).toBeDefined();
});
it("only the selected host receives the temporary attack bonus", () => {
  const other = { ...body, id: "armored-other-host", name: "Other Host" };
  const g = fixture(undefined, weapon, [body, other]);
  attack(g);
  respond(g);
  choose(g, "Weapon to Other Host");
  expect(g.playerTwo.atk(g.playerTwo.at(body, "clash"))).toBe(3);
  expect(g.playerTwo.atk(g.playerTwo.at(other, "clash"))).toBe(6);
});
it("recovery fires Enter and successful attachment fires Attached", () => {
  const triggers: AcAccessoryCard = {
    ...weapon,
    id: "armored-trigger-weapon",
    abilities: [
      {
        kind: "triggered",
        text: "Enter gain two",
        trigger: { event: "enterPlay" },
        effects: [{ type: "gainHealth", controller: "friendly", amount: 2 }],
      },
      {
        kind: "triggered",
        text: "Attached gain three",
        trigger: { event: "attached" },
        effects: [{ type: "gainHealth", controller: "friendly", amount: 3 }],
      },
    ],
  };
  const g = fixture(undefined, triggers);
  attack(g);
  respond(g, triggers);
  // Triggered abilities wait until the current Trap has finished resolving.
  expect(g.playerTwo.health()).toBe(20);
  choose(g);
  expect(g.playerTwo.health()).toBe(25);
});
