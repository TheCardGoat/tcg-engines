import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcClashCard } from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const dark = getCard("ac-ac2-042"),
  coming = getCard("ac-ac2-018");
const body: AcClashCard = {
  id: "declared-body",
  name: "Body",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 5,
  defense: 8,
};
const harbinger: AcClashCard = {
  ...body,
  id: "declared-harbinger",
  name: "Harbinger",
  affiliation: "harbinger",
};
const protectedBody: AcClashCard = {
  ...body,
  id: "declared-protected",
  name: "Protected",
  abilities: [
    {
      kind: "static",
      text: "Cannot be sent to Oblivion.",
      moveGuard: { target: { type: "source" }, destinations: ["oblivion"] },
    },
  ],
};
const resource: AcActionCard = {
  id: "declared-resource",
  name: "Resource",
  cardType: "action",
  subtype: "basic",
  colors: ["green", "black"],
  cost: { total: 0 },
  effects: [],
};
const toggle: AcActionCard = {
  ...resource,
  id: "declared-toggle",
  name: "Toggle",
  subtype: "quick",
  counterTags: ["counter-play"],
  effects: [{ type: "activatePortal" }],
};
const bounce: AcActionCard = {
  ...toggle,
  id: "declared-bounce",
  name: "Bounce",
  counterTags: ["counter-play", "counter-trap"],
  effects: [{ type: "returnToHand", target: { type: "card", zones: ["clash"], chosen: true } }],
};
function settle(game: Spec) {
  for (let i = 0; i < 30 && game.state.responseWindow && !game.state.pendingChoices.length; i++)
    game.asPlayer(game.state.responseWindow.openFor).passRound();
}
function darkGame(portalOpen: boolean, target = body, resources = 2) {
  return Spec.fromFixture({
    portalOpen,
    definitions: [resource, body, harbinger, target, toggle, bounce],
    playerOne: {
      clash: [harbinger],
      hand: [dark],
      resource: Array.from({ length: resources }, () => resource),
      deck: [resource],
    },
    playerTwo: { clash: [target], hand: [toggle, bounce], deck: [resource] },
  });
}
function castDark(game: Spec) {
  game.playerOne.play(dark, game.playerOne.at(harbinger, "clash"), undefined, [
    game.playerTwo.at(body, "clash"),
  ]);
}
it.each([true, false])("Dark Deal keeps each target separate with Portal open=%s", (open) => {
  const game = darkGame(open);
  castDark(game);
  settle(game);
  expect(game.playerOne.atk(harbinger)).toBe(open ? 7 : 5);
  expect(game.playerOne.dfn(harbinger)).toBe(8);
  expect(game.playerTwo.atk(body)).toBe(5);
  expect(game.playerTwo.dfn(body)).toBe(open ? 8 : 6);
});
it.each([true, false])(
  "Both targeting instructions need declarations before payment: Portal open=%s",
  (open) => {
    const game = darkGame(open);
    const before = structuredClone(game.state);
    expect(game.playerOne.playFail(dark, game.playerOne.at(harbinger, "clash"))).toContain(
      "every target",
    );
    expect(game.state).toEqual(before);
  },
);
it("A non-Harbinger is illegal for the first instruction even while the Portal is closed", () => {
  const game = darkGame(false);
  const target = game.playerTwo.at(body, "clash");
  const before = structuredClone(game.state);
  expect(
    game.fail({
      type: "playCard",
      playerId: game.playerOne.playerId,
      cardId: game.playerOne.hand(dark).instanceId,
      targetId: target.instanceId,
      targetIds: [target.instanceId],
    }),
  ).toContain("legal target");
  expect(game.state).toEqual(before);
});
it.each([true, false])(
  "The same Harbinger may be declared once for each target instruction: %s",
  (open) => {
    const game = darkGame(open);
    const target = game.playerOne.at(harbinger, "clash");
    game.playerOne.playAndResolve(dark, target, undefined, [target]);
    expect(game.playerOne.atk(harbinger)).toBe(open ? 7 : 5);
    expect(game.playerOne.dfn(harbinger)).toBe(open ? 8 : 6);
  },
);
it.each([true, false])(
  "The Portal state is checked again at resolution: originally open=%s",
  (open) => {
    const game = darkGame(open);
    castDark(game);
    game.playerTwo.respond(toggle);
    settle(game);
    expect(game.playerOne.atk(harbinger)).toBe(open ? 5 : 7);
    expect(game.playerTwo.dfn(body)).toBe(open ? 6 : 8);
  },
);
it("The closed-Portal target can leave without affecting the open-Portal target", () => {
  const game = darkGame(true);
  castDark(game);
  game.playerTwo.respond(bounce, game.playerTwo.at(body, "clash"));
  settle(game);
  expect(game.playerTwo.at(body, "hand").temporaryMods).toHaveLength(0);
  expect(game.playerOne.atk(harbinger)).toBe(7);
});
it("The open-Portal target can leave without affecting the closed-Portal target", () => {
  const game = darkGame(false);
  castDark(game);
  game.playerTwo.respond(bounce, game.playerOne.at(harbinger, "clash"));
  settle(game);
  expect(game.playerOne.at(harbinger, "hand").temporaryMods).toHaveLength(0);
  expect(game.playerTwo.dfn(body)).toBe(6);
});
it("Dark Deal still pays its printed cost", () => {
  const game = darkGame(false, body, 1);
  const before = structuredClone(game.state);
  expect(
    game.fail({
      type: "playCard",
      playerId: game.playerOne.playerId,
      cardId: game.playerOne.hand(dark).instanceId,
      targetId: game.playerOne.at(harbinger, "clash").instanceId,
      targetIds: [game.playerTwo.at(body, "clash").instanceId],
    }),
  ).toContain("resources");
  expect(game.state).toEqual(before);
});
it("Copied Standby preserves each declared target", () => {
  const game = darkGame(false);
  castDark(game);
  const copy = Spec.fromState(structuredClone(game.state));
  settle(game);
  settle(copy);
  expect(copy.state).toEqual(game.state);
});
it("Dark Deal effects expire at turn end", () => {
  const game = darkGame(false);
  castDark(game);
  settle(game);
  expect(game.playerTwo.dfn(body)).toBe(6);
  game.playerOne.endTurn();
  expect(game.playerTwo.dfn(body)).toBe(8);
});
function trapGame(friend = body, attacker = harbinger, resources = 3) {
  return Spec.fromFixture({
    definitions: [resource, body, harbinger, friend, attacker, protectedBody, bounce],
    playerOne: { clash: [attacker], hand: [bounce] },
    playerTwo: {
      clash: [friend],
      accessory: [{ card: coming, faceDown: true, setOnTurn: 1 }],
      resource: Array.from({ length: resources }, () => resource),
    },
  });
}
function respondComing(game: Spec, friend = body, attacker = harbinger) {
  game.playerTwo.respond(coming, game.playerTwo.at(friend, "clash"), [
    game.playerOne.at(attacker, "clash"),
  ]);
}
it("You're Coming with Me sends the friendly card first, then the declared attacker", () => {
  const game = trapGame();
  game.playerOne.attack(harbinger, game.playerTwo.contender());
  respondComing(game);
  settle(game);
  expect(game.playerTwo.at(body, "oblivion").zone).toBe("oblivion");
  expect(game.playerOne.at(harbinger, "oblivion").zone).toBe("oblivion");
  expect(game.state.defeatedThisTurn).toHaveLength(0);
  expect(game.state.clash).toBeNull();
});
it("A protected friendly target is not sent and the attacker survives", () => {
  const game = trapGame(protectedBody);
  game.playerOne.attack(harbinger, game.playerTwo.contender());
  respondComing(game, protectedBody);
  settle(game);
  expect(game.playerTwo.at(protectedBody, "clash").zone).toBe("clash");
  expect(game.playerOne.at(harbinger, "clash").zone).toBe("clash");
});
it("A protected attacker survives after the friendly send succeeds", () => {
  const game = trapGame(body, protectedBody);
  game.playerOne.attack(protectedBody, game.playerTwo.contender());
  respondComing(game, body, protectedBody);
  settle(game);
  expect(game.playerTwo.at(body, "oblivion").zone).toBe("oblivion");
  expect(game.playerOne.at(protectedBody, "clash").zone).toBe("clash");
});
it("Both Trap targets must be declared before paying resources", () => {
  const game = trapGame();
  game.playerOne.attack(harbinger, game.playerTwo.contender());
  const before = structuredClone(game.state);
  expect(game.playerTwo.respondFail(coming, game.playerTwo.at(body, "clash"))).toContain(
    "every target",
  );
  expect(game.state).toEqual(before);
});
it("Swapping the Trap's declared targets is illegal", () => {
  const game = trapGame();
  game.playerOne.attack(harbinger, game.playerTwo.contender());
  const before = structuredClone(game.state);
  expect(
    game.playerTwo.respondFail(coming, game.playerOne.at(harbinger, "clash"), [
      game.playerTwo.at(body, "clash"),
    ]),
  ).toContain("legal target");
  expect(game.state).toEqual(before);
});
it("The friendly target leaving during Counter–Trap prevents the attacker send", () => {
  const game = trapGame();
  game.playerOne.attack(harbinger, game.playerTwo.contender());
  respondComing(game);
  game.playerOne.respond(bounce, game.playerTwo.at(body, "clash"));
  settle(game);
  expect(game.playerTwo.at(body, "hand").zone).toBe("hand");
  expect(game.playerOne.at(harbinger, "clash").zone).toBe("clash");
});
it("The attacker leaving during Counter–Trap does not prevent the friendly send", () => {
  const game = trapGame();
  game.playerOne.attack(harbinger, game.playerTwo.contender());
  respondComing(game);
  game.playerOne.respond(bounce, game.playerOne.at(harbinger, "clash"));
  settle(game);
  expect(game.playerTwo.at(body, "oblivion").zone).toBe("oblivion");
  expect(game.playerOne.at(harbinger, "hand").zone).toBe("hand");
});
it("The Trap still needs its printed three resources", () => {
  const game = trapGame(body, harbinger, 2);
  game.playerOne.attack(harbinger, game.playerTwo.contender());
  const before = structuredClone(game.state);
  expect(
    game.playerTwo.respondFail(coming, game.playerTwo.at(body, "clash"), [
      game.playerOne.at(harbinger, "clash"),
    ]),
  ).toContain("resources");
  expect(game.state).toEqual(before);
});
it("A copied Trap Standby preserves both targets", () => {
  const game = trapGame();
  game.playerOne.attack(harbinger, game.playerTwo.contender());
  respondComing(game);
  const copy = Spec.fromState(structuredClone(game.state));
  settle(game);
  settle(copy);
  expect(copy.state).toEqual(game.state);
});
it("Declared targets survive a resolution choice and its copied continuation", () => {
  if (dark.cardType !== "action") throw new Error("Wrong card type");
  const delayed: AcActionCard = {
    ...resource,
    id: "declared-delayed",
    name: "Delayed",
    effects: [
      {
        type: "optional",
        prompt: "Gain one health?",
        effects: [{ type: "gainHealth", controller: "friendly", amount: 1 }],
      },
      ...dark.effects,
    ],
  };
  const game = Spec.fromFixture({
    definitions: [resource, body, harbinger, delayed],
    playerOne: { clash: [harbinger], hand: [delayed] },
    playerTwo: { clash: [body] },
  });
  game.playerOne.playAndResolve(delayed, game.playerOne.at(harbinger, "clash"), undefined, [
    game.playerTwo.at(body, "clash"),
  ]);
  const copy = Spec.fromState(structuredClone(game.state));
  for (const current of [game, copy]) {
    const choice = current.state.pendingChoices[0];
    current.run({
      type: "resolveChoice",
      playerId: choice.playerId,
      choiceId: choice.id,
      optionId: "no",
    });
    settle(current);
    expect(current.playerOne.atk(harbinger)).toBe(5);
    expect(current.playerTwo.dfn(body)).toBe(6);
  }
  expect(copy.state).toEqual(game.state);
});
it("Safeguard makes either declared opposing target illegal before payment", () => {
  const safe: AcClashCard = { ...body, id: "declared-safe", name: "Safe", keywords: ["safeguard"] };
  const game = darkGame(true, safe);
  const before = structuredClone(game.state);
  expect(
    game.fail({
      type: "playCard",
      playerId: game.playerOne.playerId,
      cardId: game.playerOne.hand(dark).instanceId,
      targetId: game.playerOne.at(harbinger, "clash").instanceId,
      targetIds: [game.playerTwo.at(safe, "clash").instanceId],
    }),
  ).toContain("legal target");
  expect(game.state).toEqual(before);
});
it("Extra declarations beyond the card's target instructions are rejected", () => {
  const game = darkGame(false);
  const first = game.playerOne.at(harbinger, "clash"),
    second = game.playerTwo.at(body, "clash");
  const before = structuredClone(game.state);
  expect(
    game.fail({
      type: "playCard",
      playerId: game.playerOne.playerId,
      cardId: game.playerOne.hand(dark).instanceId,
      targetId: first.instanceId,
      targetIds: [second.instanceId, second.instanceId],
    }),
  ).toContain("every target");
  expect(game.state).toEqual(before);
});
