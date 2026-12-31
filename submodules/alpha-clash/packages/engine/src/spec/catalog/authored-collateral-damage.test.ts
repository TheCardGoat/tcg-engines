import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcClashCard, AcContenderCard } from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const collateral = getCard("ac-ac2-118");
const hero: AcContenderCard = {
  id: "collateral-hero",
  name: "Hero",
  cardType: "contender",
  colors: [],
  health: 30,
  attack: 0,
  defense: 0,
};
const attacker: AcClashCard = {
  id: "collateral-attacker",
  name: "Attacker",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 1,
  defense: 8,
};
const other: AcClashCard = { ...attacker, id: "collateral-other", name: "Other" };
const white: AcActionCard = {
  id: "collateral-white",
  name: "White",
  cardType: "action",
  subtype: "basic",
  colors: ["white"],
  cost: { total: 0 },
  effects: [],
};
const red: AcActionCard = { ...white, id: "collateral-red", name: "Red", colors: ["red"] };
const cancel: AcActionCard = {
  ...white,
  id: "collateral-cancel",
  name: "Cancel",
  subtype: "quick",
  counterTags: ["counter-play"],
  effects: [{ type: "negate" }],
};
const bounce: AcActionCard = {
  ...cancel,
  id: "collateral-bounce",
  name: "Bounce",
  effects: [{ type: "returnToHand", target: { type: "card", zones: ["clash"], chosen: true } }],
};
const portalSwitch: AcActionCard = {
  ...cancel,
  id: "collateral-portal",
  name: "Portal",
  effects: [{ type: "activatePortal" }],
};
const reenter: AcActionCard = {
  ...bounce,
  id: "collateral-reenter",
  effects: [
    { type: "returnToHand", target: { type: "card", chosen: true, zones: ["clash"] } },
    {
      type: "tutor",
      controller: "friendly",
      target: { type: "card", zones: ["hand"], exactNames: ["Other"] },
      destination: "clash",
    },
  ],
};
function fixture(open = true, reds = 2, attackerDefense = 8, target = other) {
  const actualAttacker: AcClashCard = { ...attacker, defense: attackerDefense };
  const g = Spec.fromFixture({
    turnNumber: 3,
    portalOpen: open,
    definitions: [hero, actualAttacker, target, white, red, cancel, bounce, portalSwitch, reenter],
    playerOne: {
      contender: hero,
      clash: [actualAttacker, target],
      hand: [cancel, bounce, portalSwitch, white, reenter],
    },
    playerTwo: {
      contender: hero,
      clash: [target],
      hand: [collateral],
      resource: [white, red, ...Array.from({ length: reds }, () => red)],
    },
  });
  g.playerOne.attack(attacker, g.playerTwo.contender());
  return g;
}
function settle(g: Spec) {
  for (let i = 0; i < 40 && g.state.responseWindow && !g.state.pendingChoices.length; i++)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function respond(g: Spec, second?: string) {
  g.run({
    type: "respond",
    playerId: "player-two",
    cardId: g.playerTwo.at(collateral, "hand").instanceId,
    targetId: g.playerOne.at(attacker, "clash").instanceId,
    targetIds: second ? [second] : [],
  });
}
function answer(g: Spec, yes = true) {
  const c = g.state.pendingChoices[0];
  if (!c) throw new Error("Missing optional payment");
  g.run({
    type: "resolveChoice",
    playerId: c.playerId,
    choiceId: c.id,
    optionId: yes ? "yes" : "no",
  });
  settle(g);
}
function ready(g: Spec) {
  return Object.values(g.state.cards).filter(
    (c) => c.controller === "player-two" && c.zone === "resource" && c.ready,
  ).length;
}
it("deals three non-clash damage without declaring an optional target", () => {
  const g = fixture();
  respond(g);
  settle(g);
  expect(g.playerOne.dfn(attacker)).toBe(5);
  expect(g.playerOne.dfn(other)).toBe(8);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(ready(g)).toBe(2);
});
it.each(["friendly", "opposing"])("paid Portal damage can hit another %s Clash card", (scope) => {
  const g = fixture();
  const selected = (scope === "friendly" ? g.playerTwo : g.playerOne).at(other, "clash");
  respond(g, selected.instanceId);
  settle(g);
  expect(g.playerOne.dfn(attacker)).toBe(5);
  expect(g.state.pendingChoices).toHaveLength(1);
  expect(ready(g)).toBe(2);
  answer(g);
  expect(g.asPlayer(selected.controller).dfn(selected)).toBe(6);
  expect(ready(g)).toBe(0);
});
it("the optional payment may be declined after the first damage", () => {
  const g = fixture();
  respond(g, g.playerOne.at(other, "clash").instanceId);
  settle(g);
  answer(g, false);
  expect(g.playerOne.dfn(attacker)).toBe(5);
  expect(g.playerOne.dfn(other)).toBe(8);
  expect(ready(g)).toBe(2);
});
it.each([0, 1])("the extra damage does not happen with only %i red resources", (reds) => {
  const g = fixture(true, reds);
  respond(g, g.playerOne.at(other, "clash").instanceId);
  settle(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerOne.dfn(attacker)).toBe(5);
  expect(g.playerOne.dfn(other)).toBe(8);
  expect(ready(g)).toBe(reds);
});
it("saved optional payment keeps both declared targets and red cost", () => {
  const g = fixture();
  respond(g, g.playerTwo.at(other, "clash").instanceId);
  settle(g);
  const saved = Spec.fromState(structuredClone(g.state));
  answer(saved);
  expect(saved.playerOne.dfn(attacker)).toBe(5);
  expect(saved.playerTwo.dfn(other)).toBe(6);
  expect(ready(saved)).toBe(0);
  expect(g.playerTwo.dfn(other)).toBe(8);
});
it("the closed Portal omits optional payment and preserves extra resources", () => {
  const g = fixture(false);
  respond(g, g.playerOne.at(other, "clash").instanceId);
  settle(g);
  expect(g.playerOne.dfn(attacker)).toBe(5);
  expect(g.playerOne.dfn(other)).toBe(8);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(ready(g)).toBe(2);
});
it.each([false, true])(
  "the Portal is checked at resolution after a response, initially open=%s",
  (open) => {
    const g = fixture(open);
    respond(g, g.playerOne.at(other, "clash").instanceId);
    g.playerOne.respond(portalSwitch);
    settle(g);
    expect(g.state.portalOpen).toBe(!open);
    if (!open) {
      answer(g);
      expect(g.playerOne.dfn(other)).toBe(6);
    } else {
      expect(g.state.pendingChoices).toHaveLength(0);
      expect(g.playerOne.dfn(other)).toBe(8);
    }
  },
);
it("negating the Action preserves both targets and does not charge the follow-up", () => {
  const g = fixture();
  respond(g, g.playerOne.at(other, "clash").instanceId);
  g.playerOne.respond(cancel);
  settle(g);
  expect(g.playerOne.dfn(attacker)).toBe(8);
  expect(g.playerOne.dfn(other)).toBe(8);
  expect(ready(g)).toBe(2);
  expect(g.state.pendingChoices).toHaveLength(0);
});
it("a removed second target prevents payment for the extra damage", () => {
  const g = fixture();
  const selected = g.playerOne.at(other, "clash");
  respond(g, selected.instanceId);
  g.playerOne.respond(bounce, selected);
  settle(g);
  expect(g.playerOne.dfn(attacker)).toBe(5);
  expect(g.zone(selected)).toBe("hand");
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(ready(g)).toBe(2);
});
it("the second instruction still resolves when first damage defeats the attacker", () => {
  const g = fixture(true, 2, 3);
  const first = g.playerOne.at(attacker, "clash");
  respond(g, g.playerTwo.at(other, "clash").instanceId);
  settle(g);
  expect(g.zone(first)).toBe("oblivion");
  answer(g);
  expect(g.playerTwo.dfn(other)).toBe(6);
  expect(ready(g)).toBe(0);
});
it.each([
  "missing",
  "nonattacker",
  "Contender",
  "duplicate",
  "third",
  "second Contender",
  "second hand",
])("an invalid %s target declaration rejects before payment", (scope) => {
  const g = fixture();
  const first = g.playerOne.at(attacker, "clash").instanceId;
  const second = g.playerOne.at(other, "clash").instanceId;
  const targetId =
    scope === "missing"
      ? undefined
      : scope === "nonattacker"
        ? second
        : scope === "Contender"
          ? g.playerOne.contender().instanceId
          : first;
  const targetIds =
    scope === "duplicate"
      ? [first]
      : scope === "third"
        ? [second, g.playerTwo.at(other, "clash").instanceId]
        : scope === "second Contender"
          ? [g.playerTwo.contender().instanceId]
          : scope === "second hand"
            ? [g.playerOne.at(white, "hand").instanceId]
            : [];
  const before = structuredClone(g.state);
  expect(
    g.fail({
      type: "respond",
      playerId: "player-two",
      cardId: g.playerTwo.at(collateral, "hand").instanceId,
      targetId,
      targetIds,
    }),
  ).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("the optional second target must obey Safeguard before payment", () => {
  const protectedCard: AcClashCard = { ...other, keywords: ["safeguard"] };
  const g = fixture(true, 2, 8, protectedCard);
  const before = structuredClone(g.state);
  expect(
    g.fail({
      type: "respond",
      playerId: "player-two",
      cardId: g.playerTwo.at(collateral, "hand").instanceId,
      targetId: g.playerOne.at(attacker, "clash").instanceId,
      targetIds: [g.playerOne.at(other, "clash").instanceId],
    }),
  ).toBeTruthy();
  expect(g.state).toEqual(before);
});

it.each([0, 1, 2])(
  "optional Enter resource payment offers a choice only with %i ready white resources",
  (count) => {
    const entering: AcClashCard = {
      ...other,
      id: "collateral-paid-enter",
      abilities: [
        {
          kind: "triggered",
          text: "Enter: You may pay W to gain one health",
          trigger: { event: "enterPlay" },
          optional: true,
          cost: { kind: "resources", cost: { total: 1, pips: { white: 1 } } },
          effects: [{ type: "gainHealth", controller: "friendly", amount: 1 }],
        },
      ],
    };
    const g = Spec.fromFixture({
      definitions: [hero, white, entering],
      playerOne: {
        contender: hero,
        health: 29,
        hand: [entering],
        resource: Array.from({ length: count }, () => white),
      },
      playerTwo: { contender: hero },
    });
    g.playerOne.play(entering);
    settle(g);
    if (count) {
      answer(g);
      expect(g.state.players["player-one"].health).toBe(30);
      expect(
        Object.values(g.state.cards).filter(
          (c) => c.controller === "player-one" && c.zone === "resource" && c.ready,
        ),
      ).toHaveLength(count - 1);
    } else {
      expect(g.state.pendingChoices).toHaveLength(0);
      expect(g.state.players["player-one"].health).toBe(29);
    }
  },
);
it("optional Enter payment rejects resources of the wrong color without prompting", () => {
  const entering: AcClashCard = {
    ...other,
    id: "collateral-colored-enter",
    abilities: [
      {
        kind: "triggered",
        text: "Enter: You may pay W to gain one health",
        trigger: { event: "enterPlay" },
        optional: true,
        cost: { kind: "resources", cost: { total: 1, pips: { white: 1 } } },
        effects: [{ type: "gainHealth", controller: "friendly", amount: 1 }],
      },
    ],
  };
  const g = Spec.fromFixture({
    definitions: [hero, red, entering],
    playerOne: { contender: hero, hand: [entering], resource: [red, red] },
    playerTwo: { contender: hero },
  });
  g.playerOne.play(entering);
  settle(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.state.players["player-one"].health).toBe(30);
  expect(
    Object.values(g.state.cards).filter(
      (c) => c.controller === "player-one" && c.zone === "resource" && c.ready,
    ),
  ).toHaveLength(2);
});

it("the independent second instruction can resolve after the attacker leaves before damage", () => {
  const g = fixture();
  const first = g.playerOne.at(attacker, "clash");
  respond(g, g.playerTwo.at(other, "clash").instanceId);
  g.playerOne.respond(bounce, first);
  settle(g);
  expect(g.zone(first)).toBe("hand");
  answer(g);
  expect(g.playerTwo.dfn(other)).toBe(6);
  expect(ready(g)).toBe(0);
});
it("a second target that leaves and re-enters is a different object and cannot grant the payment option", () => {
  const g = fixture();
  const selected = g.playerOne.at(other, "clash");
  const version = selected.objectVersion ?? 0;
  respond(g, selected.instanceId);
  g.playerOne.respond(reenter, selected);
  settle(g);
  expect(g.zone(selected)).toBe("clash");
  expect(g.state.cards[selected.instanceId].objectVersion).toBeGreaterThan(version);
  expect(g.playerOne.dfn(other)).toBe(8);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(ready(g)).toBe(2);
});
it("the paid second instruction can defeat its target", () => {
  const frail: AcClashCard = { ...other, defense: 2 };
  const g = fixture(true, 2, 8, frail);
  const selected = g.playerTwo.at(other, "clash");
  respond(g, selected.instanceId);
  settle(g);
  answer(g);
  expect(g.zone(selected)).toBe("oblivion");
  expect(ready(g)).toBe(0);
});
