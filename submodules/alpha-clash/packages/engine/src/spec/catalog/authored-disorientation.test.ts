import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcAccessoryCard, AcClashCard } from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const disorientation = getCard("ac-ac2-016");
const attacker: AcClashCard = {
  id: "disorientation-attacker",
  name: "Attacker",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 5,
  defense: 8,
};
const other: AcClashCard = { ...attacker, id: "disorientation-other", name: "Other" };
const safe: AcClashCard = {
  ...other,
  id: "disorientation-safe",
  name: "Safe",
  keywords: ["safeguard"],
};
const protectedBody: AcClashCard = {
  ...other,
  id: "disorientation-protected",
  name: "Protected",
  abilities: [
    {
      kind: "static",
      text: "Cannot be sent by opposing effects.",
      moveGuard: { target: { type: "source" }, destinations: ["oblivion"], opponentsOnly: true },
    },
  ],
};
const relic: AcAccessoryCard = {
  id: "disorientation-relic",
  name: "Relic",
  cardType: "accessory",
  subtype: "relic",
  colors: [],
  cost: { total: 0 },
};
const resource: AcActionCard = {
  id: "disorientation-resource",
  name: "Resource",
  cardType: "action",
  subtype: "basic",
  colors: ["black"],
  cost: { total: 0 },
  effects: [],
};
const bounce: AcActionCard = {
  ...resource,
  id: "disorientation-bounce",
  name: "Bounce",
  subtype: "quick",
  counterTags: ["counter-trap"],
  effects: [{ type: "returnToHand", target: { type: "card", zones: ["clash"], chosen: true } }],
};
function setup(
  cards: AcClashCard[] = [other],
  accessories: AcAccessoryCard[] = [],
  target = attacker,
  resources = 4,
) {
  return Spec.fromFixture({
    definitions: [attacker, other, safe, protectedBody, relic, resource, bounce, target],
    playerOne: {
      clash: [target, ...cards],
      accessory: accessories,
      hand: [bounce],
      deck: [resource, resource, resource],
    },
    playerTwo: {
      clash: [other],
      accessory: [{ card: disorientation, faceDown: true, setOnTurn: 1 }],
      resource: Array.from({ length: resources }, () => resource),
      deck: [resource, resource, resource],
    },
  });
}
function settle(game: Spec) {
  for (let i = 0; i < 20 && game.state.responseWindow && !game.state.pendingChoices.length; i++)
    game.asPlayer(game.state.responseWindow.openFor).passRound();
}
function apply(game: Spec, target = attacker) {
  game.playerOne.attack(target, game.playerTwo.contender());
  game.playerTwo.respond(disorientation, game.playerOne.at(target, "clash"));
  settle(game);
}
function pick(game: Spec, name: string) {
  const choice = game.state.pendingChoices[0];
  if (!choice || choice.kind !== "modal") throw new Error("Missing send choice");
  const option = choice.options.find((candidate) => candidate.label === name);
  if (!option) throw new Error("Missing choice " + name);
  game.run({
    type: "resolveChoice",
    playerId: choice.playerId,
    choiceId: choice.id,
    optionId: option.id,
  });
  settle(game);
}
it("The debuff applies first, and the attacker controller chooses another Clash card", () => {
  const game = setup();
  apply(game);
  expect(game.playerOne.atk(attacker)).toBe(3);
  expect(game.playerOne.dfn(attacker)).toBe(7);
  expect(game.state.pendingChoices[0].playerId).toBe(game.playerOne.playerId);
  pick(game, other.name);
  expect(game.playerOne.at(other, "oblivion").zone).toBe("oblivion");
  expect(game.playerOne.at(attacker, "clash").zone).toBe("clash");
  expect(game.playerTwo.at(disorientation, "oblivion").zone).toBe("oblivion");
});
it("An Accessory can be chosen instead of another Clash card", () => {
  const game = setup([other], [relic]);
  apply(game);
  pick(game, relic.name);
  expect(game.playerOne.at(relic, "oblivion").zone).toBe("oblivion");
  expect(game.playerOne.at(other, "clash").zone).toBe("clash");
});
it("The attacker, opposing cards, and resources are excluded from the send choice", () => {
  const game = setup([other], [relic]);
  apply(game);
  const choice = game.state.pendingChoices[0];
  if (choice.kind !== "modal") throw new Error("Missing choice");
  expect(choice.options.map((option) => option.label).sort()).toEqual(
    [other.name, relic.name].sort(),
  );
  expect(choice.options.some((option) => option.label === "Done")).toBe(false);
});
it("With no other eligible card, the debuff resolves without asking an impossible choice", () => {
  const game = setup([]);
  apply(game);
  expect(game.state.pendingChoices).toHaveLength(0);
  expect(game.playerOne.atk(attacker)).toBe(3);
  expect(game.playerTwo.at(disorientation, "oblivion").zone).toBe("oblivion");
});
it("The second instruction can send a Safeguard card because it does not target it", () => {
  const game = setup([safe]);
  apply(game);
  pick(game, safe.name);
  expect(game.playerOne.at(safe, "oblivion").zone).toBe("oblivion");
});
it("Send protection against opposing effects is checked against the Trap's controller", () => {
  const game = setup([protectedBody, other]);
  apply(game);
  const choice = game.state.pendingChoices[0];
  if (choice.kind !== "modal") throw new Error("Missing choice");
  expect(choice.options.map((option) => option.label)).toEqual([other.name]);
  pick(game, other.name);
  expect(game.playerOne.at(protectedBody, "clash").zone).toBe("clash");
});
it("If every other card is protected, no impossible send option is offered", () => {
  const game = setup([protectedBody]);
  apply(game);
  expect(game.state.pendingChoices).toHaveLength(0);
  expect(game.playerOne.at(protectedBody, "clash").zone).toBe("clash");
  expect(game.playerOne.atk(attacker)).toBe(3);
});
it("Fortitude prevents the reduction but does not prevent the other-card send", () => {
  const fortitude: AcClashCard = {
    ...attacker,
    id: "disorientation-fortitude",
    name: "Fortitude",
    keywords: ["fortitude"],
  };
  const game = setup([other], [], fortitude);
  apply(game, fortitude);
  expect(game.playerOne.atk(fortitude)).toBe(5);
  expect(game.playerOne.dfn(fortitude)).toBe(8);
  pick(game, other.name);
  expect(game.playerOne.at(other, "oblivion").zone).toBe("oblivion");
});
it("The effect controller cannot answer the attacker controller's choice", () => {
  const game = setup();
  apply(game);
  const choice = game.state.pendingChoices[0];
  const before = structuredClone(game.state);
  expect(
    game.fail({
      type: "resolveChoice",
      playerId: game.playerTwo.playerId,
      choiceId: choice.id,
      optionId: "0",
    }),
  ).toContain("other player");
  expect(game.state).toEqual(before);
});
it("A copied pending send choice preserves the captured player and attacker exclusion", () => {
  const game = setup([other], [relic]);
  apply(game);
  const copy = Spec.fromState(structuredClone(game.state));
  pick(game, relic.name);
  pick(copy, relic.name);
  expect(copy.state).toEqual(game.state);
});
it("An attacker that leaves during Counter–Trap causes both instructions to fail", () => {
  const game = setup();
  game.playerOne.attack(attacker, game.playerTwo.contender());
  game.playerTwo.respond(disorientation, game.playerOne.at(attacker, "clash"));
  game.playerOne.respond(bounce, game.playerOne.at(attacker, "clash"));
  settle(game);
  expect(game.state.pendingChoices).toHaveLength(0);
  expect(game.playerOne.at(attacker, "hand").temporaryMods).toHaveLength(0);
  expect(game.playerOne.at(other, "clash").zone).toBe("clash");
});
it("A nonattacker cannot be declared as Disorientation's target", () => {
  const game = setup();
  game.playerOne.attack(attacker, game.playerTwo.contender());
  const before = structuredClone(game.state);
  expect(
    game.playerTwo.respondFail(disorientation, game.playerOne.at(other, "clash")),
  ).toBeTruthy();
  expect(game.state).toEqual(before);
});
it("The Trap requires its printed four resources", () => {
  const game = setup([other], [], attacker, 3);
  game.playerOne.attack(attacker, game.playerTwo.contender());
  const before = structuredClone(game.state);
  expect(
    game.playerTwo.respondFail(disorientation, game.playerOne.at(attacker, "clash")),
  ).toBeTruthy();
  expect(game.state).toEqual(before);
});
it("The debuff persists through the Clash and expires at turn end", () => {
  const game = setup([]);
  apply(game);
  game.clashToDamage();
  expect(game.playerOne.atk(attacker)).toBe(3);
  game.playerOne.endTurn();
  expect(game.playerOne.atk(attacker)).toBe(5);
  expect(game.playerOne.dfn(attacker)).toBe(8);
});
it("The send choice follows a borrowed card's controller and sends it to its owner's Oblivion", () => {
  const borrow: AcActionCard = {
    ...resource,
    id: "disorientation-borrow",
    name: "Borrow",
    effects: [
      {
        type: "tutor",
        target: {
          type: "card",
          cardTypes: ["clash"],
          zones: ["oblivion"],
          controller: "opponent",
          chosen: true,
        },
        controller: "friendly",
        destination: "clash",
      },
    ],
  };
  const game = Spec.fromFixture({
    definitions: [resource, attacker, other, borrow],
    playerOne: { clash: [attacker], hand: [borrow] },
    playerTwo: {
      oblivion: [other],
      accessory: [{ card: disorientation, faceDown: true, setOnTurn: 1 }],
      resource: [resource, resource, resource, resource],
    },
  });
  game.playerOne.playAndResolve(borrow, game.playerTwo.at(other, "oblivion"));
  const borrowed = game.playerOne.at(other, "clash");
  apply(game);
  expect(game.state.pendingChoices[0].playerId).toBe(game.playerOne.playerId);
  pick(game, other.name);
  expect(borrowed.zone).toBe("oblivion");
  expect(borrowed.controller).toBe(game.playerTwo.playerId);
  expect(borrowed.owner).toBe(game.playerTwo.playerId);
});
it("An attacker defeated by the debuff still requires its controller's other-card send", () => {
  const fragile: AcClashCard = {
    ...attacker,
    id: "disorientation-fragile",
    name: "Fragile",
    defense: 1,
  };
  const game = setup([other], [], fragile);
  apply(game, fragile);
  expect(game.state.pendingChoices[0].playerId).toBe(game.playerOne.playerId);
  pick(game, other.name);
  expect(game.playerOne.at(fragile, "oblivion").zone).toBe("oblivion");
  expect(game.playerOne.at(other, "oblivion").zone).toBe("oblivion");
  expect(game.state.clash).toBeNull();
});
