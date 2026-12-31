import { black, red } from "../nexus-helpers.ts";
import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcClashCard } from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const magnate = getCard("ac-ac1-043"),
  crisis = getCard("ac-ac2-020"),
  casualty = getCard("ac-ac2-116");
const body: AcClashCard = {
  id: "follow-body",
  name: "Body",
  cardType: "clash",
  colors: [],
  cost: { total: 2 },
  attack: 2,
  defense: 8,
};
const large: AcClashCard = { ...body, id: "follow-large", name: "Large", cost: { total: 4 } };
const protectedBody: AcClashCard = {
  ...body,
  id: "follow-protected",
  name: "Protected",
  abilities: [
    {
      kind: "static",
      text: "Protected from sends and returns.",
      moveGuard: { target: { type: "source" }, destinations: ["hand", "oblivion"] },
    },
  ],
};
const resource: AcActionCard = {
  id: "follow-resource",
  name: "Resource",
  cardType: "action",
  colors: ["green"],
  cost: { total: 0 },
  subtype: "basic",
  effects: [],
};
const second: AcActionCard = { ...resource, id: "follow-second", name: "Second" };
const borrow: AcActionCard = {
  ...resource,
  id: "follow-borrow",
  name: "Borrow",
  effects: [
    {
      type: "tutor",
      controller: "friendly",
      target: {
        type: "card",
        cardTypes: ["clash"],
        zones: ["oblivion"],
        controller: "opponent",
        chosen: true,
      },
      destination: "clash",
    },
  ],
};
const bounce: AcActionCard = {
  ...resource,
  id: "follow-bounce",
  name: "Bounce",
  subtype: "quick",
  counterTags: ["counter-play", "counter-trap"],
  effects: [
    {
      type: "returnToHand",
      target: { type: "card", cardTypes: ["clash"], zones: ["clash"], chosen: true },
    },
  ],
};
function settle(game: Spec) {
  for (let n = 0; n < 30 && game.state.responseWindow && !game.state.pendingChoices.length; n++)
    game.asPlayer(game.state.responseWindow.openFor).passRound();
}
function answer(game: Spec, optionId: string) {
  const choice = game.state.pendingChoices[0];
  if (!choice) throw new Error("Missing choice");
  game.run({ type: "resolveChoice", playerId: choice.playerId, choiceId: choice.id, optionId });
  settle(game);
}
function basic(card = crisis, target = body, portalOpen = false) {
  return Spec.fromFixture({
    portalOpen,
    definitions: [body, large, target, resource, second, borrow, bounce],
    playerOne: {
      hand: [card, borrow],
      clash: [target],
      resource: card === crisis ? [black, black] : [red, red],
      deck: [resource, second],
    },
    playerTwo: { clash: [large], oblivion: [body], hand: [bounce] },
  });
}
it.each(["yes", "no"])(
  "Crisis Averted offers optional Portal activation after a successful return: %s",
  (choice) => {
    const game = basic();
    game.playerOne.play(crisis, game.playerOne.at(body, "clash"));
    settle(game);
    expect(game.playerOne.hand(body).zone).toBe("hand");
    expect(game.state.pendingChoices[0].kind).toBe("option");
    answer(game, choice);
    expect(game.state.portalOpen).toBe(choice === "yes");
    expect(game.playerOne.at(crisis, "oblivion").zone).toBe("oblivion");
  },
);
it("Crisis Averted does not offer Portal activation when a return is blocked", () => {
  const game = basic(crisis, protectedBody);
  game.playerOne.play(crisis, game.playerOne.at(protectedBody, "clash"));
  settle(game);
  expect(game.state.pendingChoices).toHaveLength(0);
  expect(game.state.portalOpen).toBe(false);
  expect(game.playerOne.at(protectedBody, "clash").zone).toBe("clash");
});
it("Crisis Averted rejects excessive initial cost and Contenders atomically", () => {
  const game = basic();
  const before = structuredClone(game.state);
  for (const target of [game.playerTwo.at(large, "clash"), game.playerTwo.contender()]) {
    expect(game.playerOne.playFail(crisis, target)).toBeTruthy();
    expect(game.state).toEqual(before);
  }
});
it("Crisis Averted loses its follow-up if the declared card leaves before resolution", () => {
  const game = basic();
  game.playerOne.play(crisis, game.playerOne.at(body, "clash"));
  game.playerTwo.respond(bounce, game.playerOne.at(body, "clash"));
  settle(game);
  expect(game.state.pendingChoices).toHaveLength(0);
  expect(game.state.portalOpen).toBe(false);
});
it("a copied Crisis Averted choice retains successful-move state", () => {
  const original = basic(crisis, body, true);
  original.playerOne.play(crisis, original.playerOne.at(body, "clash"));
  settle(original);
  const copy = Spec.fromState(structuredClone(original.state));
  answer(copy, "yes");
  expect(copy.state.portalOpen).toBe(false);
  expect(original.state.portalOpen).toBe(true);
});
it("Crisis Averted returns a borrowed Clash card to its owner", () => {
  const game = basic();
  game.playerOne.play(borrow, game.playerTwo.at(body, "oblivion"));
  settle(game);
  const borrowed = game.playerOne.instances(body).find((card) => card.owner === "player-two");
  if (!borrowed) throw new Error("Missing borrowed card");
  game.playerOne.play(crisis, borrowed);
  settle(game);
  expect(game.playerTwo.hand(body).zone).toBe("hand");
  answer(game, "no");
});
it("Casualty of War draws two and activates the Portal only after sending its friendly target", () => {
  const game = basic(casualty);
  game.playerOne.play(casualty, game.playerOne.at(body, "clash"));
  settle(game);
  expect(game.playerOne.at(body, "oblivion").zone).toBe("oblivion");
  expect(game.playerOne.handCount()).toBe(3);
  expect(game.state.portalOpen).toBe(true);
  expect(game.state.defeatedThisTurn).toHaveLength(0);
});
it("Casualty of War does not draw or activate the Portal when its send is protected", () => {
  const game = basic(casualty, protectedBody);
  game.playerOne.play(casualty, game.playerOne.at(protectedBody, "clash"));
  settle(game);
  expect(game.playerOne.handCount()).toBe(1);
  expect(game.state.portalOpen).toBe(false);
  expect(game.playerOne.at(protectedBody, "clash").zone).toBe("clash");
});
function trap(attacker = body, hand = [resource, second]) {
  return Spec.fromFixture({
    definitions: [attacker, body, large, protectedBody, resource, second, borrow, bounce],
    playerOne: {
      clash: attacker.id === large.id ? [attacker, body] : [attacker, large],
      hand,
      deck: [resource],
    },
    playerTwo: {
      accessory: [{ card: magnate, faceDown: true, setOnTurn: 1 }],
      resource: [resource, resource],
      hand: [bounce],
    },
  });
}
it("Magnate's Trap sends the attacker and requires its controller to choose a discard", () => {
  const game = trap();
  game.playerOne.attack(body, game.playerTwo.contender());
  game.playerTwo.respond(magnate, game.playerOne.at(body, "clash"));
  settle(game);
  expect(game.playerOne.at(body, "oblivion").zone).toBe("oblivion");
  expect(game.state.pendingChoices[0].playerId).toBe("player-one");
  answer(game, game.playerOne.hand(second).instanceId);
  expect(game.playerOne.handCount()).toBe(1);
  expect(game.playerOne.at(second, "oblivion").zone).toBe("oblivion");
  expect(game.state.clash).toBeNull();
});
it("Magnate's Trap rejects a nonattacking card and an attacker over two initial cost", () => {
  const game = trap(large);
  game.playerOne.attack(large, game.playerTwo.contender());
  const before = structuredClone(game.state);
  for (const target of [
    game.playerOne.at(large, "clash"),
    game.playerOne.at(body, "clash"),
    game.playerTwo.contender(),
  ]) {
    expect(game.playerTwo.respondFail(magnate, target)).toBeTruthy();
    expect(game.state).toEqual(before);
  }
});
it("Magnate's discard still occurs when a legal attacker is protected from the send", () => {
  const game = trap(protectedBody);
  game.playerOne.attack(protectedBody, game.playerTwo.contender());
  game.playerTwo.respond(magnate, game.playerOne.at(protectedBody, "clash"));
  settle(game);
  expect(game.playerOne.at(protectedBody, "clash").zone).toBe("clash");
  answer(game, game.playerOne.hand(resource).instanceId);
  expect(game.playerOne.handCount()).toBe(1);
});
it("a copied Magnate discard choice keeps the selected player's continuation", () => {
  const original = trap();
  original.playerOne.attack(body, original.playerTwo.contender());
  original.playerTwo.respond(magnate, original.playerOne.at(body, "clash"));
  settle(original);
  const copy = Spec.fromState(structuredClone(original.state));
  answer(copy, copy.playerOne.hand(second).instanceId);
  expect(copy.playerOne.handCount()).toBe(1);
  expect(original.playerOne.handCount()).toBe(2);
  expect(copy.state.clash).toBeNull();
});
it("Magnate's Trap discards from a borrowed attacker's controller, not its owner", () => {
  const game = Spec.fromFixture({
    definitions: [body, resource, second, borrow],
    playerOne: { hand: [borrow, resource, second], deck: [resource] },
    playerTwo: {
      oblivion: [body],
      hand: [resource, second],
      accessory: [{ card: magnate, faceDown: true, setOnTurn: 1 }],
      resource: [resource, resource],
    },
  });
  game.playerOne.play(borrow, game.playerTwo.at(body, "oblivion"));
  settle(game);
  game.playerOne.attack(body, game.playerTwo.contender());
  game.playerTwo.respond(magnate, game.playerOne.at(body, "clash"));
  settle(game);
  expect(game.playerTwo.at(body, "oblivion").zone).toBe("oblivion");
  expect(game.state.pendingChoices[0].playerId).toBe("player-one");
  answer(game, game.playerOne.hand(second).instanceId);
  expect(game.playerOne.handCount()).toBe(1);
  expect(game.playerTwo.handCount()).toBe(2);
});
it.each([{ hand: [] }, { hand: [resource] }])(
  "Magnate's Trap completes when the attacker has zero or one hand card",
  ({ hand }) => {
    const game = trap(body, hand);
    game.playerOne.attack(body, game.playerTwo.contender());
    game.playerTwo.respond(magnate, game.playerOne.at(body, "clash"));
    settle(game);
    expect(game.playerOne.handCount()).toBe(0);
    expect(game.state.pendingChoices).toHaveLength(0);
    expect(game.state.clash).toBeNull();
  },
);
it("Magnate's Trap does not discard when its only target becomes illegal before resolution", () => {
  // The attacking player returns its own attacker in response to the Trap.
  const selfBounce: AcActionCard = { ...bounce, id: "follow-self-bounce", name: "Self Bounce" };
  const other = Spec.fromFixture({
    definitions: [body, resource, second, selfBounce],
    playerOne: { clash: [body], hand: [resource, second, selfBounce] },
    playerTwo: {
      accessory: [{ card: magnate, faceDown: true, setOnTurn: 1 }],
      resource: [resource, resource],
    },
  });
  other.playerOne.attack(body, other.playerTwo.contender());
  other.playerTwo.respond(magnate, other.playerOne.at(body, "clash"));
  other.playerOne.respond(selfBounce, other.playerOne.at(body, "clash"));
  settle(other);
  expect(other.playerOne.handCount()).toBe(3);
  expect(other.state.pendingChoices).toHaveLength(0);
  expect(other.state.clash).toBeNull();
});
it.each(["returnToHand", "sendToOblivion"] as const)(
  "a blocked %s clears the preceding successful move count",
  (type) => {
    const sequence: AcActionCard = {
      ...resource,
      id: `follow-sequence-${type}`,
      name: "Sequence",
      effects: [
        {
          type,
          target: {
            type: "card",
            cardTypes: ["clash"],
            zones: ["clash"],
            controller: "friendly",
            nameIncludes: "Body",
          },
        },
        {
          type,
          target: {
            type: "card",
            cardTypes: ["clash"],
            zones: ["clash"],
            controller: "friendly",
            nameIncludes: "Protected",
          },
        },
        {
          type: "conditional",
          condition: { type: "movedCountAtLeast", value: 1 },
          then: [{ type: "activatePortal" }],
        },
      ],
    };
    const game = Spec.fromFixture({
      definitions: [resource, sequence, body, protectedBody],
      playerOne: { hand: [sequence], clash: [body, protectedBody] },
    });
    game.playerOne.play(sequence);
    settle(game);
    expect(game.playerOne.at(body, type === "returnToHand" ? "hand" : "oblivion").zone).toBe(
      type === "returnToHand" ? "hand" : "oblivion",
    );
    expect(game.playerOne.at(protectedBody, "clash").zone).toBe("clash");
    expect(game.state.portalOpen).toBe(false);
  },
);
