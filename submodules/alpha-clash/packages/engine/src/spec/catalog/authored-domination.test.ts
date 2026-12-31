import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcClashCard, AcContenderCard } from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const domination = getCard("ac-ac2-053");
const hero: AcContenderCard = {
  id: "domination-hero",
  name: "Hero",
  cardType: "contender",
  colors: ["white"],
  affiliation: "harbinger",
  health: 30,
  attack: 1,
  defense: 0,
};
const body: AcClashCard = {
  id: "domination-body",
  name: "Body",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 1,
  defense: 8,
};
const resource: AcActionCard = {
  id: "domination-resource",
  name: "Resource",
  cardType: "action",
  subtype: "basic",
  colors: ["white"],
  cost: { total: 0 },
  effects: [],
};
const bounce: AcActionCard = {
  ...resource,
  id: "domination-bounce",
  name: "Bounce",
  effects: [
    {
      type: "returnToHand",
      target: {
        type: "card",
        cardTypes: ["clash"],
        zones: ["clash"],
        controller: "friendly",
        chosen: true,
      },
    },
  ],
};
const suppress: AcActionCard = {
  ...bounce,
  id: "domination-suppress",
  name: "Suppress",
  effects: [
    {
      type: "suppressAbilities",
      target: {
        type: "card",
        cardTypes: ["clash"],
        zones: ["clash"],
        controller: "friendly",
        chosen: true,
      },
    },
  ],
};
function setup(contender = hero) {
  const game = Spec.fromFixture({
    definitions: [contender, body, resource, bounce, suppress],
    playerOne: {
      contender,
      clash: [body],
      hand: [domination, bounce, suppress],
      resource: [resource],
      deck: [resource, resource, resource],
    },
    playerTwo: { clash: [body], deck: [resource, resource, resource] },
  });
  game.playerOne.attack(body, game.playerTwo.contender());
  game.playerTwo.passRound();
  game.playerTwo.passRound();
  return game;
}
function settle(game: Spec) {
  for (let n = 0; n < 20 && game.state.responseWindow && !game.state.pendingChoices.length; n++)
    game.asPlayer(game.state.responseWindow.openFor).passRound();
}
function apply() {
  const game = setup();
  game.playerOne.playAndResolve(domination, game.playerOne.at(body, "clash"));
  return game;
}
it("Domination readies the attacker and prevents another attack this turn", () => {
  const game = apply();
  expect(game.playerOne.at(body, "clash").ready).toBe(true);
  expect(game.playerOne.atk(body)).toBe(3);
  expect(game.playerOne.dfn(body)).toBe(10);
  game.clashToDamage();
  const before = structuredClone(game.state);
  expect(game.playerOne.attackFail(body, game.playerTwo.contender())).toContain("prevents");
  expect(game.state).toEqual(before);
});
it("Domination's stats survive the opponent turn and expire at the caster's next turn", () => {
  const game = apply();
  game.clashToDamage();
  game.playerOne.endTurn();
  expect(game.playerOne.atk(body)).toBe(3);
  expect(game.playerOne.dfn(body)).toBe(10);
  expect(game.playerOne.at(body, "clash").temporaryMods.some((mod) => mod.preventAttacking)).toBe(
    false,
  );
  game.playerTwo.passRound();
  game.playerTwo.endTurn();
  game.playerOne.passRound();
  expect(game.playerOne.atk(body)).toBe(1);
  expect(game.playerOne.dfn(body)).toBe(8);
  game.playerOne.attack(body, game.playerTwo.contender());
  expect(game.state.clash?.attackerId).toBe(game.playerOne.at(body, "clash").instanceId);
});
it("a copied match retains both Domination durations", () => {
  const original = apply();
  const copy = Spec.fromState(structuredClone(original.state));
  copy.clashToDamage();
  expect(copy.playerOne.attackFail(body, copy.playerTwo.contender())).toContain("prevents");
  copy.playerOne.endTurn();
  expect(copy.playerOne.dfn(body)).toBe(10);
  copy.playerTwo.passRound();
  copy.playerTwo.endTurn();
  copy.playerOne.passRound();
  expect(copy.playerOne.dfn(body)).toBe(8);
  expect(original.playerOne.dfn(body)).toBe(10);
});
it.each([
  { ...hero, colors: ["green"] as const },
  { ...hero, affiliation: "alpha" as const },
])("Domination requires a white Harbinger Contender", (contender) => {
  const game = setup(contender);
  const before = structuredClone(game.state);
  expect(game.playerOne.playFail(domination, game.playerOne.at(body, "clash"))).toBeTruthy();
  expect(game.state).toEqual(before);
});
it("Domination rejects Contenders and opposing Clash cards without payment", () => {
  const game = setup();
  const before = structuredClone(game.state);
  for (const target of [game.playerOne.contender(), game.playerTwo.at(body, "clash")]) {
    expect(game.playerOne.playFail(domination, target)).toBeTruthy();
    expect(game.state).toEqual(before);
  }
});
it("Domination's restriction survives ability suppression", () => {
  const game = apply();
  game.clashToDamage();
  game.playerOne.play(suppress, game.playerOne.at(body, "clash"));
  settle(game);
  expect(game.playerOne.attackFail(body, game.playerTwo.contender())).toContain("prevents");
  expect(game.playerOne.atk(body)).toBe(3);
});
it("leaving play clears both Domination effects", () => {
  const game = apply();
  game.clashToDamage();
  game.playerOne.play(bounce, game.playerOne.at(body, "clash"));
  settle(game);
  expect(game.playerOne.hand(body).temporaryMods).toHaveLength(0);
  game.playerOne.play(body);
  settle(game);
  expect(game.playerOne.atk(body)).toBe(1);
  game.playerOne.attack(body, game.playerTwo.contender());
  expect(game.state.clash).toBeTruthy();
});
it("Domination does not prevent the readied card from obstructing next turn", () => {
  const game = apply();
  game.clashToDamage();
  game.playerOne.endTurn();
  game.playerTwo.passRound();
  game.playerTwo.attack(body, game.playerOne.contender());
  game.playerOne.passRound();
  game.playerOne.obstruct([body]);
  expect(game.state.clash?.obstructors).toContain(game.playerOne.at(body, "clash").instanceId);
});
it("an attack prohibition overrides a forced attack and does not block ending the turn", () => {
  const forcing: AcClashCard = {
    ...body,
    id: "domination-forcing",
    name: "Forcing",
    abilities: [
      {
        kind: "activated",
        text: "Counter - Attack: force an opposing Clash card to attack this card.",
        counter: "attack",
        effects: [
          {
            type: "forceAttack",
            target: {
              type: "card",
              cardTypes: ["clash"],
              zones: ["clash"],
              controller: "opponent",
              chosen: true,
            },
          },
        ],
      },
    ],
  };
  const game = Spec.fromFixture({
    definitions: [hero, body, forcing, resource],
    playerOne: {
      contender: hero,
      clash: [body],
      hand: [domination],
      resource: [resource],
      deck: [resource],
    },
    playerTwo: { clash: [{ card: forcing, ready: false }], deck: [resource] },
  });
  game.playerOne.attack(body, game.playerTwo.contender());
  game.playerTwo.activate(forcing, 0, game.playerOne.at(body, "clash"));
  settle(game);
  game.playerTwo.passRound();
  game.playerOne.playAndResolve(domination, game.playerOne.at(body, "clash"));
  game.clashToDamage();
  expect(game.playerOne.attackFail(body, game.playerTwo.at(forcing, "clash"))).toContain(
    "prevents",
  );
  game.playerOne.endTurn();
  expect(game.state.activePlayer).toBe("player-two");
});
