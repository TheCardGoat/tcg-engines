import { black } from "../nexus-helpers.ts";
import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type {
  AcActionCard,
  AcAccessoryCard,
  AcClashCard,
  AcContenderCard,
} from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const beyond = getCard("ac-ac2-022");
const hero: AcContenderCard = {
  id: "beyond-hero",
  name: "Hero",
  cardType: "contender",
  colors: [],
  health: 30,
  attack: 0,
  defense: 0,
};
const body: AcClashCard = {
  id: "beyond-body",
  name: "Body",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 1,
  defense: 10,
};
const gift: AcClashCard = {
  ...body,
  id: "beyond-gift",
  name: "Gift",
  cost: { total: 1 },
  keywords: ["safeguard"],
};
const foreign: AcClashCard = {
  ...gift,
  id: "beyond-foreign",
  name: "Foreign",
  abilities: [
    {
      kind: "triggered",
      text: "Enter: Draw one",
      trigger: { event: "enterPlay" },
      effects: [{ type: "draw", controller: "friendly", amount: 1 }],
    },
  ],
};
const expensive: AcClashCard = {
  ...gift,
  id: "beyond-expensive",
  name: "Expensive",
  cost: { total: 2 },
};
const resource: AcActionCard = {
  id: "beyond-resource",
  name: "Resource",
  cardType: "action",
  subtype: "basic",
  colors: ["white"],
  cost: { total: 0 },
  effects: [],
};
const accessory: AcAccessoryCard = {
  id: "beyond-accessory",
  name: "Accessory",
  cardType: "accessory",
  subtype: "relic",
  colors: [],
  cost: { total: 0 },
};
const cancel: AcActionCard = {
  ...resource,
  id: "beyond-cancel",
  name: "Cancel",
  subtype: "quick",
  counterTags: ["counter-play"],
  effects: [{ type: "negate" }],
};
const portalSwitch: AcActionCard = {
  ...cancel,
  id: "beyond-portal-switch",
  name: "Portal Switch",
  effects: [{ type: "activatePortal" }],
};
function fixture(resources = 2, portal = true, attack = true, payment = black) {
  const g = Spec.fromFixture({
    turnNumber: 3,
    portalOpen: portal,
    definitions: [hero, body, gift, foreign, expensive, resource, accessory, cancel, portalSwitch],
    playerOne: {
      contender: hero,
      clash: [body],
      hand: [cancel, resource, portalSwitch],
      oblivion: [foreign, expensive, accessory, resource],
      resource: [resource],
      deck: [resource, resource],
    },
    playerTwo: {
      contender: hero,
      hand: [beyond, gift, resource],
      oblivion: [gift],
      resource: Array.from({ length: resources }, () => payment),
      deck: [resource, resource],
    },
  });
  if (attack) g.playerOne.attack(body, g.playerTwo.contender());
  return g;
}
function settle(g: Spec) {
  for (let i = 0; i < 40 && g.state.responseWindow && !g.state.pendingChoices.length; i++)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function respond(g: Spec, discardCostIds: readonly string[] = []) {
  g.run({
    type: "respond",
    playerId: "player-two",
    cardId: g.playerTwo.at(beyond, "hand").instanceId,
    discardCostIds,
  });
}
function choose(g: Spec, name: string) {
  const c = g.state.pendingChoices[0];
  if (!c || c.kind !== "modal") throw new Error("Missing selection");
  const option = c.options.find((o) => o.label === name);
  if (!option) throw new Error("Missing " + name);
  g.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId: option.id });
  settle(g);
}
function ready(g: Spec) {
  return Object.values(g.state.cards).filter(
    (c) => c.controller === "player-two" && c.zone === "resource" && c.ready,
  ).length;
}
it.each([true, false])(
  "off-color resources cannot replace the remaining black requirement (discount: %s)",
  (discount) => {
    const g = fixture(discount ? 1 : 2, true, true, resource);
    const discardCostIds = discount ? [g.playerTwo.hand(gift).instanceId] : [];
    const before = structuredClone(g.state);
    expect(
      g.fail({
        type: "respond",
        playerId: "player-two",
        cardId: g.playerTwo.hand(beyond).instanceId,
        discardCostIds,
      }),
    ).toMatch(/resources/);
    expect(g.state).toEqual(before);
  },
);
it("the full cost can be paid without discarding", () => {
  const g = fixture();
  respond(g);
  settle(g);
  choose(g, "Gift");
  expect(ready(g)).toBe(0);
  expect(g.playerTwo.at(gift, "hand").zone).toBe("hand");
  expect(g.playerTwo.at(gift, "clash").zone).toBe("clash");
});
it("a declared discard pays one of the two black requirements before resolution", () => {
  const g = fixture(1);
  const paid = g.playerTwo.at(resource, "hand");
  respond(g, [paid.instanceId]);
  expect(g.zone(paid)).toBe("oblivion");
  expect(ready(g)).toBe(0);
  settle(g);
  choose(g, "Gift");
  expect(g.playerTwo.at(beyond, "oblivion").zone).toBe("oblivion");
});
it("the discarded one-cost Clash card can be recovered in the same resolution", () => {
  const g = fixture(1);
  const paid = g.playerTwo.at(gift, "hand");
  respond(g, [paid.instanceId]);
  settle(g);
  // Both eligible copies have the same name; choose the paid object's option by its declaration order.
  const c = g.state.pendingChoices[0];
  if (!c || c.kind !== "modal") throw new Error("Missing selection");
  const option = c.options.find((o) =>
    o.effects.some((e) => e.type === "selectCards" && e.selected?.includes(paid.instanceId)),
  );
  if (!option) throw new Error("Paid card is not eligible");
  g.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId: option.id });
  settle(g);
  expect(g.zone(paid)).toBe("clash");
  expect(g.state.cards[paid.instanceId]).toMatchObject({
    controller: "player-two",
    owner: "player-two",
    ready: true,
    enteredPlayOnTurn: 3,
  });
});
it("recovery from an opposing Oblivion preserves ownership and resolves Enter under the new controller", () => {
  const g = fixture();
  const selected = g.playerOne.at(foreign, "oblivion");
  respond(g);
  settle(g);
  const before = g.playerTwo.handCount();
  choose(g, "Foreign");
  expect(g.state.cards[selected.instanceId]).toMatchObject({
    zone: "clash",
    owner: "player-one",
    controller: "player-two",
    ready: true,
  });
  expect(g.playerTwo.handCount()).toBe(before + 1);
  expect(g.playerOne.handCount()).toBe(3);
});
it("recovery offers only Clash cards of initial cost at most one", () => {
  const g = fixture();
  respond(g);
  settle(g);
  const c = g.state.pendingChoices[0];
  expect(c.kind).toBe("modal");
  if (c.kind !== "modal") throw new Error("Missing selection");
  expect(c.options.map((o) => o.label).sort()).toEqual(["Foreign", "Gift"]);
});
it("saved recovery choices retain ownership, controller and selection", () => {
  const g = fixture();
  respond(g);
  settle(g);
  const selected = g.playerOne.at(foreign, "oblivion");
  const saved = Spec.fromState(structuredClone(g.state));
  choose(saved, "Foreign");
  expect(saved.state.cards[selected.instanceId].zone).toBe("clash");
  expect(g.zone(selected)).toBe("oblivion");
});
it.each([false, true])("closed Portal resolves without recovery with discard=%s", (discount) => {
  const g = fixture(discount ? 1 : 2, false);
  respond(g, discount ? [g.playerTwo.at(resource, "hand").instanceId] : []);
  settle(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerTwo.at(gift, "oblivion").zone).toBe("oblivion");
  expect(ready(g)).toBe(0);
});
it("negation does not refund the resource or discard", () => {
  const g = fixture(1);
  const paid = g.playerTwo.at(gift, "hand");
  respond(g, [paid.instanceId]);
  g.playerOne.respond(cancel);
  settle(g);
  expect(g.zone(paid)).toBe("oblivion");
  expect(ready(g)).toBe(0);
  expect(g.state.pendingChoices).toHaveLength(0);
});
it.each(["self", "opposing hand", "resource", "two cards", "duplicate"])(
  "invalid discount discard %s rejects without mutation",
  (scope) => {
    const g = fixture(2);
    const payment = g.playerTwo.at(resource, "hand").instanceId;
    const ids =
      scope === "self"
        ? [g.playerTwo.at(beyond, "hand").instanceId]
        : scope === "opposing hand"
          ? [g.playerOne.at(cancel, "hand").instanceId]
          : scope === "resource"
            ? [g.playerTwo.at(black, "resource").instanceId]
            : scope === "two cards"
              ? [payment, g.playerTwo.at(gift, "hand").instanceId]
              : [payment, payment];
    const before = structuredClone(g.state);
    expect(
      g.fail({
        type: "respond",
        playerId: "player-two",
        cardId: g.playerTwo.at(beyond, "hand").instanceId,
        discardCostIds: ids,
      }),
    ).toBeTruthy();
    expect(g.state).toEqual(before);
  },
);
it.each([false, true])(
  "an unpayable declaration with discount=%s keeps hand and resources",
  (discount) => {
    const g = fixture(discount ? 0 : 1);
    const before = structuredClone(g.state);
    expect(
      g.fail({
        type: "respond",
        playerId: "player-two",
        cardId: g.playerTwo.at(beyond, "hand").instanceId,
        discardCostIds: discount ? [g.playerTwo.at(gift, "hand").instanceId] : [],
      }),
    ).toBeTruthy();
    expect(g.state).toEqual(before);
  },
);
it("Enter from Beyond cannot respond to a card-play window", () => {
  const g = fixture(2, true, false);
  g.playerOne.play(resource);
  const before = structuredClone(g.state);
  expect(
    g.fail({
      type: "respond",
      playerId: "player-two",
      cardId: g.playerTwo.at(beyond, "hand").instanceId,
    }),
  ).toBeTruthy();
  expect(g.state).toEqual(before);
});

function synthetic(
  subtype: "basic" | "quick" | "clash-buff",
  discount: boolean,
  mandatory = false,
  reduction = 1,
) {
  const card: AcActionCard = {
    ...resource,
    id: "beyond-synthetic-" + subtype,
    name: "Discard Discount",
    subtype,
    cost: { total: 3, pips: { white: 2 } },
    counterTags: subtype === "quick" ? ["counter-attack"] : undefined,
    additionalDiscard: mandatory ? 1 : undefined,
    discardCostReduction: { amount: 1, reduction },
  };
  const count = discount ? 2 : 3;
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [hero, body, resource, card],
    playerOne: {
      contender: hero,
      clash: [body],
      hand: [card, body, body, body],
      resource: Array.from({ length: count }, () => resource),
    },
    playerTwo: {
      contender: hero,
      hand: [card, body, body, body],
      resource: Array.from({ length: count }, () => resource),
    },
  });
  if (subtype !== "basic") g.playerOne.attack(body, g.playerTwo.contender());
  if (subtype === "clash-buff") {
    g.playerTwo.passRound();
    g.playerTwo.passRound();
  }
  const actor = subtype === "quick" ? g.playerTwo : g.playerOne;
  const payments = actor
    .instances(body)
    .filter((c) => c.zone === "hand")
    .slice(0, (mandatory ? 1 : 0) + (discount ? 1 : 0));
  return { g, card, actor, payments };
}
it.each(["basic", "quick", "clash-buff"] as const)(
  "%s can accept or decline an optional discard discount",
  (subtype) => {
    for (const discount of [false, true]) {
      const { g, card, actor, payments } = synthetic(subtype, discount);
      g.run({
        type: subtype === "quick" ? "respond" : "playCard",
        playerId: actor.playerId,
        cardId: actor.at(card, "hand").instanceId,
        discardCostIds: payments.map((c) => c.instanceId),
      });
      settle(g);
      expect(actor.at(card, "oblivion").zone).toBe("oblivion");
      expect(payments.every((c) => g.zone(c) === "oblivion")).toBe(true);
      expect(
        Object.values(g.state.cards).filter(
          (c) => c.controller === actor.playerId && c.zone === "resource" && c.ready,
        ),
      ).toHaveLength(0);
      expect(actor.instances(body).filter((c) => c.zone === "hand")).toHaveLength(discount ? 2 : 3);
    }
  },
);
it.each(["basic", "quick", "clash-buff"] as const)(
  "%s keeps mandatory discard distinct from optional discount",
  (subtype) => {
    for (const discount of [false, true]) {
      const { g, card, actor, payments } = synthetic(subtype, discount, true);
      g.run({
        type: subtype === "quick" ? "respond" : "playCard",
        playerId: actor.playerId,
        cardId: actor.at(card, "hand").instanceId,
        discardCostIds: payments.map((c) => c.instanceId),
      });
      settle(g);
      expect(payments.every((c) => g.zone(c) === "oblivion")).toBe(true);
      expect(
        Object.values(g.state.cards).filter(
          (c) => c.controller === actor.playerId && c.zone === "resource" && c.ready,
        ),
      ).toHaveLength(0);
      expect(actor.instances(body).filter((c) => c.zone === "hand")).toHaveLength(discount ? 1 : 2);
    }
  },
);
it.each(["basic", "quick", "clash-buff"] as const)(
  "%s rejects a self-discard discount before payment",
  (subtype) => {
    const { g, card, actor } = synthetic(subtype, true);
    const id = actor.at(card, "hand").instanceId;
    const before = structuredClone(g.state);
    expect(
      g.fail({
        type: subtype === "quick" ? "respond" : "playCard",
        playerId: actor.playerId,
        cardId: id,
        discardCostIds: [id],
      }),
    ).toBeTruthy();
    expect(g.state).toEqual(before);
  },
);
it.each(["basic", "quick", "clash-buff"] as const)(
  "%s cannot use a generic discard discount to reduce colored requirements",
  (subtype) => {
    const { g, card, actor, payments } = synthetic(subtype, true, false, 5);
    g.run({
      type: subtype === "quick" ? "respond" : "playCard",
      playerId: actor.playerId,
      cardId: actor.at(card, "hand").instanceId,
      discardCostIds: payments.map((c) => c.instanceId),
    });
    settle(g);
    expect(
      Object.values(g.state.cards).filter(
        (c) => c.controller === actor.playerId && c.zone === "resource" && c.ready,
      ),
    ).toHaveLength(0);
  },
);

it.each([false, true])(
  "recovery checks the live Portal after its response with initial open=%s",
  (open) => {
    const g = fixture(2, open);
    respond(g);
    g.playerOne.respond(portalSwitch);
    settle(g);
    expect(g.state.portalOpen).toBe(!open);
    if (!open) {
      choose(g, "Foreign");
      expect(g.playerTwo.at(foreign, "clash").zone).toBe("clash");
    } else {
      expect(g.state.pendingChoices).toHaveLength(0);
      expect(g.playerOne.at(foreign, "oblivion").zone).toBe("oblivion");
    }
  },
);
