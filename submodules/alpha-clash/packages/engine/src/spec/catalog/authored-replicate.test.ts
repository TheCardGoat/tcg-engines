import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type {
  AcActionCard,
  AcClashCard,
  AcContenderCard,
  AcAccessoryCard,
} from "@tcg/alpha-clash-types";
import { projectState } from "../../index.ts";
import { Spec } from "../../testing/index.ts";
const replicate = getCard("ac-ac2-120");
const hero: AcContenderCard = {
  id: "copy-hero",
  name: "Hero",
  cardType: "contender",
  colors: [],
  health: 30,
  attack: 0,
  defense: 0,
};
const body: AcClashCard = {
  id: "copy-body",
  name: "Body",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 1,
  defense: 10,
};
const red: AcActionCard = {
  id: "copy-red",
  name: "Red",
  cardType: "action",
  subtype: "basic",
  colors: ["red"],
  cost: { total: 0 },
  effects: [],
};
const damage: AcActionCard = {
  ...red,
  id: "copy-damage",
  name: "Damage",
  effects: [
    {
      type: "dealDamage",
      target: { type: "card", zones: ["clash"], chosen: true },
      amount: 3,
      damageType: "non-clash",
    },
  ],
};
const draw: AcActionCard = {
  ...red,
  id: "copy-draw",
  name: "Draw",
  effects: [{ type: "draw", controller: "friendly", amount: 1 }],
};
const close: AcActionCard = {
  ...red,
  id: "copy-close",
  name: "Close",
  subtype: "quick",
  counterTags: ["counter-play"],
  effects: [{ type: "activatePortal" }],
};
function fixture(action = damage, open = true) {
  return Spec.fromFixture({
    turnNumber: 3,
    portalOpen: open,
    definitions: [hero, body, red, action, close],
    playerOne: {
      contender: hero,
      clash: [body],
      hand: [action],
      resource: [red, red, red, red],
      deck: [red, red, red],
    },
    playerTwo: {
      contender: hero,
      clash: [body],
      hand: [replicate],
      resource: [red, red],
      deck: [red, red, red],
    },
  });
}
function settle(g: Spec) {
  for (let i = 0; i < 30 && g.state.responseWindow && !g.state.pendingChoices.length; i++)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function option(g: Spec, id: string) {
  const choice = g.state.pendingChoices[0];
  if (!choice) throw new Error("Missing copy choice");
  g.run({ type: "resolveChoice", playerId: choice.playerId, choiceId: choice.id, optionId: id });
}
function respond(g: Spec, original: ReturnType<Spec["playerOne"]["play"]>) {
  g.playerTwo.respond(replicate, original);
  settle(g);
}
it("copies an Action under the responding player's control with a new legal target", () => {
  const g = fixture();
  const original = g.playerOne.play(damage, g.playerTwo.at(body, "clash"));
  respond(g, original);
  const proposal = Object.values(g.state.cards).find((c) => c.isActionCopy);
  if (!proposal) throw new Error("Missing proposal");
  expect(proposal.copyProposed).toBe(true);
  expect(g.state.standby.some((item) => item.cardId === proposal.instanceId)).toBe(false);
  expect(
    projectState(g.state, "player-two").cards.some((c) => c.instanceId === proposal.instanceId),
  ).toBe(false);
  const target = g.playerOne.at(body, "clash");
  option(g, target.instanceId);
  expect(g.playerOne.dfn(body)).toBe(7);
  expect(g.playerTwo.dfn(body)).toBe(10);
  settle(g);
  expect(g.playerTwo.dfn(body)).toBe(7);
  expect(g.state.cardsPlayedThisTurn["player-two"].action).toBe(1);
});
it("keeps the original target when requested", () => {
  const g = fixture();
  const original = g.playerOne.play(damage, g.playerTwo.at(body, "clash"));
  respond(g, original);
  option(g, "keep");
  settle(g);
  expect(g.playerTwo.dfn(body)).toBe(4);
  expect(g.playerOne.dfn(body)).toBe(10);
});
it("a nontargeted copy draws for its new controller without paying the original cost", () => {
  const costly = { ...draw, cost: { total: 4 } };
  const g = fixture(costly);
  const original = g.playerOne.play(costly);
  respond(g, original);
  expect(g.playerTwo.handCount()).toBe(1);
  settle(g);
  expect(g.playerOne.handCount()).toBe(1);
  expect(
    Object.values(g.state.cards).filter(
      (c) => c.controller === "player-two" && c.zone === "resource" && c.ready,
    ),
  ).toHaveLength(0);
});
it("Portal closed on resolution produces no copy", () => {
  const g = fixture(draw, false);
  const original = g.playerOne.play(draw);
  respond(g, original);
  settle(g);
  expect(g.playerTwo.handCount()).toBe(0);
  expect(g.playerOne.handCount()).toBe(1);
  expect(g.state.moveLog.some((l) => l.type === "effect.copy")).toBe(false);
});
it("a copy ceases instead of becoming a card in Oblivion", () => {
  const g = fixture(draw);
  const original = g.playerOne.play(draw);
  respond(g, original);
  settle(g);
  const copies = Object.values(g.state.cards).filter((c) => c.isActionCopy);
  expect(copies).toHaveLength(1);
  expect(copies[0].copyCeased).toBe(true);
  expect(g.state.oblivionOrder["player-two"]).not.toContain(copies[0].instanceId);
  expect(
    projectState(g.state, "player-two").cards.some((c) => c.instanceId === copies[0].instanceId),
  ).toBe(false);
});
it("copying a modal Action retains its chosen mode", () => {
  const modal: AcActionCard = {
    ...damage,
    modes: [
      { label: "Damage", effects: damage.effects },
      { label: "Draw", effects: draw.effects },
    ],
    effects: [],
  };
  const g = fixture(modal);
  const original = g.playerOne.play(
    modal,
    g.playerTwo.at(body, "clash"),
    undefined,
    undefined,
    undefined,
    0,
  );
  respond(g, original);
  option(g, "keep");
  settle(g);
  expect(g.playerTwo.dfn(body)).toBe(4);
  expect(g.playerTwo.handCount()).toBe(0);
});
it("the copy retains the declared value of X", () => {
  const x: AcActionCard = {
    ...damage,
    cost: { total: 0, x: true },
    effects: [
      {
        ...damage.effects[0],
        type: "dealDamage",
        target: { type: "card", zones: ["clash"], chosen: true },
        amount: "x",
        damageType: "non-clash",
      },
    ],
  };
  const g = fixture(x);
  const original = g.playerOne.play(x, g.playerTwo.at(body, "clash"), 4);
  respond(g, original);
  option(g, "keep");
  settle(g);
  expect(g.playerTwo.dfn(body)).toBe(2);
});
it("a new target must be legal and a rejected choice leaves state intact", () => {
  const g = fixture();
  const original = g.playerOne.play(damage, g.playerTwo.at(body, "clash"));
  respond(g, original);
  const choice = g.state.pendingChoices[0];
  const before = structuredClone(g.state);
  expect(
    g.fail({
      type: "resolveChoice",
      playerId: choice.playerId,
      choiceId: choice.id,
      optionId: g.playerOne.contender().instanceId,
    }),
  ).toContain("not a legal");
  expect(g.state).toEqual(before);
});
it("saved copy target choices retain the copied declaration", () => {
  let g = fixture();
  const original = g.playerOne.play(damage, g.playerTwo.at(body, "clash"));
  respond(g, original);
  g = Spec.fromState(structuredClone(g.state));
  option(g, g.playerOne.at(body, "clash").instanceId);
  settle(g);
  expect(g.playerOne.dfn(body)).toBe(7);
  expect(g.playerTwo.dfn(body)).toBe(7);
});
it("Replicate rejects a Clash play before payment", () => {
  const g = Spec.fromFixture({
    turnNumber: 3,
    portalOpen: true,
    definitions: [hero, body, red],
    playerOne: { contender: hero, hand: [body] },
    playerTwo: { contender: hero, hand: [replicate], resource: [red, red] },
  });
  const original = g.playerOne.play(body);
  const before = structuredClone(g.state);
  expect(g.playerTwo.respondFail(replicate, original)).toContain("condition");
  expect(g.state).toEqual(before);
});

it.each([true, false])("uses the live Portal state after a response toggles it: %s", (open) => {
  const g = Spec.fromFixture({
    turnNumber: 3,
    portalOpen: open,
    definitions: [hero, red, draw, close],
    playerOne: { contender: hero, hand: [draw, close], deck: [red, red] },
    playerTwo: { contender: hero, hand: [replicate], resource: [red, red], deck: [red, red] },
  });
  const original = g.playerOne.play(draw);
  g.playerTwo.respond(replicate, original);
  g.playerOne.respond(close);
  settle(g);
  expect(g.playerTwo.handCount()).toBe(open ? 0 : 1);
  expect(g.playerOne.handCount()).toBe(1);
});
it("keeps a target that is illegal under the copy's new controller", () => {
  const friendly: AcActionCard = {
    ...damage,
    effects: [
      {
        type: "dealDamage",
        target: { type: "card", controller: "friendly", zones: ["clash"], chosen: true },
        amount: 3,
        damageType: "non-clash",
      },
    ],
  };
  const g = fixture(friendly);
  const original = g.playerOne.play(friendly, g.playerOne.at(body, "clash"));
  respond(g, original);
  option(g, "keep");
  settle(g);
  expect(g.playerOne.dfn(body)).toBe(7);
  expect(g.playerTwo.dfn(body)).toBe(10);
});
it("can replace that illegal target with a legal friendly target", () => {
  const friendly: AcActionCard = {
    ...damage,
    effects: [
      {
        type: "dealDamage",
        target: { type: "card", controller: "friendly", zones: ["clash"], chosen: true },
        amount: 3,
        damageType: "non-clash",
      },
    ],
  };
  const g = fixture(friendly);
  const original = g.playerOne.play(friendly, g.playerOne.at(body, "clash"));
  respond(g, original);
  option(g, g.playerTwo.at(body, "clash").instanceId);
  settle(g);
  expect(g.playerOne.dfn(body)).toBe(7);
  expect(g.playerTwo.dfn(body)).toBe(7);
});
it("a new target cannot bypass opposing Safeguard", () => {
  const safe: AcClashCard = { ...body, id: "copy-safe", keywords: ["safeguard"] };
  const g = Spec.fromFixture({
    turnNumber: 3,
    portalOpen: true,
    definitions: [hero, safe, body, red, damage],
    playerOne: { contender: hero, clash: [safe], hand: [damage] },
    playerTwo: { contender: hero, clash: [body], hand: [replicate], resource: [red, red] },
  });
  const original = g.playerOne.play(damage, g.playerTwo.at(body, "clash"));
  respond(g, original);
  const choice = g.state.pendingChoices[0];
  if (choice.kind !== "target") throw new Error("Missing target");
  expect(choice.candidates).not.toContain(g.playerOne.at(safe, "clash").instanceId);
  option(g, "keep");
  settle(g);
});
it("two declared targets may be swapped while remaining distinct", () => {
  const multi: AcActionCard = {
    ...damage,
    targetDeclaration: {
      target: { type: "card", cardTypes: ["clash"], zones: ["clash"] },
      min: 2,
      max: 2,
    },
    effects: [0, 1].map((index) => ({
      type: "dealDamage",
      target: {
        type: "declared",
        index,
        selector: { type: "card", cardTypes: ["clash"], zones: ["clash"] },
      },
      amount: 1,
      damageType: "non-clash",
    })),
  };
  const g = fixture(multi);
  const own = g.playerOne.at(body, "clash"),
    opposing = g.playerTwo.at(body, "clash");
  const original = g.playerOne.play(multi, own, undefined, [opposing]);
  respond(g, original);
  option(g, opposing.instanceId);
  const choice = g.state.pendingChoices[0];
  if (choice.kind !== "target") throw new Error("Missing second target");
  expect(choice.candidates).not.toContain("keep");
  option(g, own.instanceId);
  settle(g);
  expect(g.playerOne.dfn(body)).toBe(8);
  expect(g.playerTwo.dfn(body)).toBe(8);
});
it("the copy preserves the original number of optional targets", () => {
  const multi: AcActionCard = {
    ...damage,
    targetDeclaration: {
      target: { type: "card", cardTypes: ["clash"], zones: ["clash"] },
      min: 1,
      max: 2,
    },
    effects: [
      {
        type: "dealDamage",
        target: { type: "declared", index: 0, selector: { type: "card", zones: ["clash"] } },
        amount: 1,
        damageType: "non-clash",
      },
      {
        type: "dealDamage",
        target: {
          type: "declared",
          index: 1,
          optional: true,
          selector: { type: "card", zones: ["clash"] },
        },
        amount: 2,
        damageType: "non-clash",
      },
    ],
  };
  const g = fixture(multi);
  const original = g.playerOne.play(multi, g.playerTwo.at(body, "clash"));
  respond(g, original);
  option(g, "keep");
  expect(g.state.pendingChoices).toHaveLength(0);
  settle(g);
  expect(g.playerTwo.dfn(body)).toBe(8);
});
it("the copy keeps all selected modes and their common effects", () => {
  const modal: AcActionCard = {
    ...damage,
    modeCount: 2,
    modes: [
      {
        label: "One",
        effects: [
          {
            type: "dealDamage",
            target: { type: "card", zones: ["clash"], chosen: true },
            amount: 1,
            damageType: "non-clash",
          },
        ],
      },
      {
        label: "Two",
        effects: [
          {
            type: "dealDamage",
            target: { type: "card", zones: ["clash"], chosen: true },
            amount: 2,
            damageType: "non-clash",
          },
        ],
      },
    ],
    effects: draw.effects,
  };
  const g = fixture(modal);
  const original = g.playerOne.hand(modal);
  g.run({
    type: "playCard",
    playerId: "player-one",
    cardId: original.instanceId,
    targetId: g.playerTwo.at(body, "clash").instanceId,
    modeIndices: [1, 0],
  });
  respond(g, original);
  option(g, "keep");
  settle(g);
  expect(g.playerTwo.dfn(body)).toBe(4);
  expect(g.playerOne.handCount()).toBe(1);
  expect(g.playerTwo.handCount()).toBe(1);
});
it("copying does not pay the original additional discard cost again", () => {
  const costly: AcActionCard = { ...draw, additionalDiscard: 1 };
  const g = Spec.fromFixture({
    turnNumber: 3,
    portalOpen: true,
    definitions: [hero, red, costly],
    playerOne: { contender: hero, hand: [costly, red], deck: [red, red] },
    playerTwo: { contender: hero, hand: [replicate], resource: [red, red], deck: [red, red] },
  });
  const original = g.playerOne.hand(costly);
  g.run({
    type: "playCard",
    playerId: "player-one",
    cardId: original.instanceId,
    discardCostIds: [g.playerOne.hand(red).instanceId],
  });
  respond(g, original);
  settle(g);
  expect(g.playerOne.handCount()).toBe(1);
  expect(g.playerTwo.handCount()).toBe(1);
});
it("a copy returning itself to hand ceases instead of making a hand card", () => {
  const returning: AcActionCard = {
    ...red,
    id: "copy-returning",
    effects: [{ type: "returnToHand", target: { type: "self" } }],
  };
  const g = fixture(returning);
  const original = g.playerOne.play(returning);
  respond(g, original);
  settle(g);
  expect(g.playerOne.handCount()).toBe(1);
  expect(g.playerTwo.handCount()).toBe(0);
  expect(
    Object.values(g.state.cards)
      .filter((c) => c.isActionCopy)
      .every((c) => c.copyCeased),
  ).toBe(true);
});

function removeAndReturnBeforeCopy(
  g: Spec,
  original: ReturnType<Spec["playerOne"]["play"]>,
  bounce: AcActionCard,
  restore: AcActionCard,
) {
  g.playerTwo.respond(replicate, original);
  const target = g.playerTwo.at(body, "clash");
  g.playerOne.respond(bounce, target);
  g.playerTwo.pass();
  g.playerOne.pass();
  g.playerOne.respond(restore, g.playerTwo.at(body, "hand"));
  g.playerTwo.pass();
  g.playerOne.pass();
  settle(g);
}
const bounce: AcActionCard = {
  ...close,
  id: "copy-bounce",
  effects: [{ type: "returnToHand", target: { type: "card", zones: ["clash"], chosen: true } }],
};
const restore: AcActionCard = {
  ...close,
  id: "copy-restore",
  effects: [
    {
      type: "tutor",
      controller: "opponent",
      target: {
        type: "card",
        controller: "any",
        zones: ["hand"],
        cardTypes: ["clash"],
        chosen: true,
      },
      destination: "clash",
    },
  ],
};
function lifetimeFixture(action = damage) {
  return Spec.fromFixture({
    turnNumber: 3,
    portalOpen: true,
    definitions: [hero, body, red, action, bounce, restore],
    playerOne: { contender: hero, clash: [body], hand: [action, bounce, restore] },
    playerTwo: { contender: hero, clash: [body], hand: [replicate], resource: [red, red] },
  });
}
it.each(["keep", "replace"])(
  "a removed and returned target uses the copied object version: %s",
  (choice) => {
    const g = lifetimeFixture();
    const original = g.playerOne.play(damage, g.playerTwo.at(body, "clash"));
    removeAndReturnBeforeCopy(g, original, bounce, restore);
    option(g, choice === "keep" ? "keep" : g.playerTwo.at(body, "clash").instanceId);
    settle(g);
    expect(g.playerTwo.dfn(body)).toBe(choice === "keep" ? 10 : 7);
  },
);
it("keeping an old object in one target position does not follow a new choice in another", () => {
  const multi: AcActionCard = {
    ...damage,
    effects: [0, 1].map((index) => ({
      type: "dealDamage",
      target: { type: "declared", index, selector: { type: "card", zones: ["clash"] } },
      amount: 1,
      damageType: "non-clash",
    })),
  };
  let g = lifetimeFixture(multi);
  const target = g.playerTwo.at(body, "clash");
  const original = g.playerOne.play(multi, target, undefined, [target]);
  removeAndReturnBeforeCopy(g, original, bounce, restore);
  option(g, "keep");
  g = Spec.fromState(structuredClone(g.state));
  option(g, g.playerTwo.at(body, "clash").instanceId);
  settle(g);
  expect(g.playerTwo.dfn(body)).toBe(9);
});

it("a copied two-target attachment can choose a new Weapon and host", () => {
  const weapon: AcAccessoryCard = {
    id: "copy-weapon",
    name: "Weapon",
    cardType: "accessory",
    subtype: "weapon",
    colors: [],
    cost: { total: 0 },
    attachCost: {},
  };
  const attach: AcActionCard = {
    ...red,
    id: "copy-attach",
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
  const g = Spec.fromFixture({
    turnNumber: 3,
    portalOpen: true,
    definitions: [hero, body, red, weapon, attach],
    playerOne: { contender: hero, clash: [body], accessory: [weapon], hand: [attach] },
    playerTwo: {
      contender: hero,
      clash: [body],
      accessory: [weapon],
      hand: [replicate],
      resource: [red, red],
    },
  });
  const ownWeapon = g.playerOne.at(weapon, "accessory"),
    ownHost = g.playerOne.at(body, "clash"),
    copyWeapon = g.playerTwo.at(weapon, "accessory"),
    copyHost = g.playerTwo.at(body, "clash");
  const original = g.playerOne.play(attach, ownWeapon, undefined, [ownHost]);
  respond(g, original);
  option(g, copyWeapon.instanceId);
  option(g, copyHost.instanceId);
  settle(g);
  expect(g.state.cards[copyWeapon.instanceId].attachedTo).toBe(copyHost.instanceId);
  expect(g.state.cards[ownWeapon.instanceId].attachedTo).toBe(ownHost.instanceId);
});

it("negating Replicate prevents the copy and does not refund its paid cost", () => {
  const negate: AcActionCard = { ...close, id: "copy-negate", effects: [{ type: "negate" }] };
  const g = Spec.fromFixture({
    turnNumber: 3,
    portalOpen: true,
    definitions: [hero, red, draw, negate],
    playerOne: { contender: hero, hand: [draw, negate], deck: [red] },
    playerTwo: { contender: hero, hand: [replicate], resource: [red, red], deck: [red] },
  });
  const original = g.playerOne.play(draw);
  g.playerTwo.respond(replicate, original);
  g.playerOne.respond(negate);
  settle(g);
  expect(g.playerOne.handCount()).toBe(1);
  expect(g.playerTwo.handCount()).toBe(0);
  expect(Object.values(g.state.cards).some((c) => c.isActionCopy)).toBe(false);
  expect(
    Object.values(g.state.cards).filter(
      (c) => c.controller === "player-two" && c.zone === "resource" && c.ready,
    ),
  ).toHaveLength(0);
});
it("an Action that leaves Standby before Replicate resolves is not copied", () => {
  const remove: AcActionCard = {
    ...close,
    id: "copy-remove-original",
    effects: [
      {
        type: "sendToOblivion",
        target: { type: "card", cardTypes: ["action"], zones: ["standby"], chosen: true },
      },
    ],
  };
  const g = Spec.fromFixture({
    turnNumber: 3,
    portalOpen: true,
    definitions: [hero, red, draw, remove],
    playerOne: { contender: hero, hand: [draw, remove], deck: [red] },
    playerTwo: { contender: hero, hand: [replicate], resource: [red, red], deck: [red] },
  });
  const original = g.playerOne.play(draw);
  g.playerTwo.respond(replicate, original);
  g.playerOne.respond(remove, original);
  settle(g);
  expect(g.playerOne.handCount()).toBe(0);
  expect(g.playerTwo.handCount()).toBe(0);
  expect(Object.values(g.state.cards).some((c) => c.isActionCopy)).toBe(false);
});
it("Replicate can target an earlier friendly Action while answering an opposing Action", () => {
  const response: AcActionCard = { ...close, id: "copy-response-draw", effects: draw.effects };
  const g = Spec.fromFixture({
    turnNumber: 3,
    portalOpen: true,
    definitions: [hero, body, red, damage, response],
    playerOne: { contender: hero, clash: [body], hand: [damage, replicate], resource: [red, red] },
    playerTwo: { contender: hero, clash: [body], hand: [response], deck: [red] },
  });
  const original = g.playerOne.play(damage, g.playerTwo.at(body, "clash"));
  g.playerTwo.respond(response);
  g.playerOne.respond(replicate, original);
  settle(g);
  option(g, "keep");
  settle(g);
  expect(g.playerTwo.dfn(body)).toBe(4);
  expect(g.playerTwo.handCount()).toBe(1);
});
it("resolution choices are made separately for the copy and the original", () => {
  const choices: AcActionCard = {
    ...red,
    id: "copy-resolution-choice",
    effects: [
      {
        type: "chooseOne",
        options: [
          { label: "One", effects: [{ type: "draw", controller: "friendly", amount: 1 }] },
          { label: "Two", effects: [{ type: "draw", controller: "friendly", amount: 2 }] },
        ],
      },
    ],
  };
  let g = fixture(choices);
  const original = g.playerOne.play(choices);
  respond(g, original);
  expect(g.state.pendingChoices[0].playerId).toBe("player-two");
  g = Spec.fromState(structuredClone(g.state));
  const copyChoice = g.state.pendingChoices[0];
  if (copyChoice.kind !== "modal") throw new Error("Missing modal");
  option(g, copyChoice.options.find((o) => o.label === "Two")!.id);
  settle(g);
  const originalChoice = g.state.pendingChoices[0];
  expect(originalChoice.playerId).toBe("player-one");
  if (originalChoice.kind !== "modal") throw new Error("Missing original modal");
  option(g, originalChoice.options.find((o) => o.label === "One")!.id);
  settle(g);
  expect(g.playerTwo.handCount()).toBe(2);
  expect(g.playerOne.handCount()).toBe(1);
});
it("a copy does not trigger an Action-play watcher", () => {
  const watcher: AcClashCard = {
    ...body,
    id: "copy-watcher",
    abilities: [
      {
        kind: "triggered",
        text: "When you play an Action, draw one card.",
        trigger: { event: "cardPlayed" },
        observer: { controller: "friendly", cardTypes: ["action"] },
        effects: draw.effects,
      },
    ],
  };
  const g = Spec.fromFixture({
    turnNumber: 3,
    portalOpen: true,
    definitions: [hero, watcher, red, draw],
    playerOne: { contender: hero, hand: [draw], deck: [red] },
    playerTwo: {
      contender: hero,
      clash: [watcher],
      hand: [replicate],
      resource: [red, red],
      deck: [red, red, red],
    },
  });
  const original = g.playerOne.play(draw);
  respond(g, original);
  settle(g);
  expect(g.playerTwo.handCount()).toBe(2);
  expect(g.state.cardsPlayedThisTurn["player-two"].action).toBe(1);
});

it("a copy of Replicate cannot choose its currently resolving parent as a new Standby target", () => {
  const g = Spec.fromFixture({
    turnNumber: 3,
    portalOpen: true,
    definitions: [hero, red, draw],
    playerOne: { contender: hero, hand: [draw, replicate], resource: [red, red], deck: [red, red] },
    playerTwo: { contender: hero, hand: [replicate], resource: [red, red], deck: [red, red] },
  });
  const original = g.playerOne.play(draw);
  g.playerTwo.respond(replicate, original);
  const parent = g.playerOne.hand(replicate);
  g.playerOne.respond(replicate, g.playerTwo.at(replicate, "standby"));
  settle(g);
  const choice = g.state.pendingChoices[0];
  if (choice.kind !== "target") throw new Error("Missing copy target");
  expect(choice.candidates).not.toContain(parent.instanceId);
  option(g, "keep");
  settle(g);
  expect(g.playerOne.handCount()).toBe(2);
  expect(g.playerTwo.handCount()).toBe(1);
});

it("Replicate copies BOOM without target prompts and pays two red resources", () => {
  const boom = getCard("ac-ac1-119");
  const blue: AcActionCard = { ...red, id: "copy-blue", name: "Blue", colors: ["blue"] };
  const g = Spec.fromFixture({
    portalOpen: true,
    definitions: [hero, body, red, blue],
    playerOne: { contender: hero, clash: [body], hand: [boom], resource: [red, red, red, red] },
    playerTwo: {
      contender: hero,
      clash: [body],
      hand: [replicate],
      resource: [blue, blue, red, red],
    },
  });
  const original = g.playerOne.play(boom);
  g.playerTwo.respond(replicate, original);
  const saved = Spec.fromState(JSON.parse(JSON.stringify(g.state)));
  settle(saved);
  expect(saved.state.pendingChoices).toHaveLength(0);
  expect(saved.playerOne.zone(body)).toBe("oblivion");
  expect(saved.playerTwo.zone(body)).toBe("oblivion");
  expect(saved.playerOne.health()).toBe(30);
  expect(saved.playerTwo.health()).toBe(30);
  expect(
    saved.playerTwo.instances(blue).filter((c) => c.zone === "resource" && c.ready),
  ).toHaveLength(2);
  expect(
    saved.playerTwo.instances(red).filter((c) => c.zone === "resource" && !c.ready),
  ).toHaveLength(2);
  expect(saved.playerOne.zone(boom)).toBe("oblivion");
  expect(Object.values(saved.state.cards).filter((c) => c.isActionCopy)).toMatchObject([
    { copyCeased: true },
  ]);
});
