import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcClashCard, AcContenderCard } from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const beam = getCard("ac-ac1-067");
const stand = getCard("ac-ac1-090");
const clairvoyance = getCard("ac-ac1-068");
const resource: AcActionCard = {
  id: "prevent-resource",
  name: "Resource",
  cardType: "action",
  subtype: "basic",
  colors: ["white", "blue"],
  cost: { total: 0 },
  effects: [],
};
const hero: AcContenderCard = {
  id: "prevent-hero",
  name: "Hero",
  cardType: "contender",
  colors: [],
  health: 30,
  attack: 3,
  defense: 0,
};
const attacker: AcClashCard = {
  id: "prevent-attacker",
  name: "Attacker",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 4,
  defense: 9,
};
const other: AcClashCard = { ...attacker, id: "prevent-other", name: "Other" };
const defender: AcClashCard = { ...attacker, id: "prevent-defender", name: "Defender", attack: 3 };
const ping: AcActionCard = {
  ...resource,
  id: "prevent-ping",
  name: "Ping",
  subtype: "quick",
  counterTags: ["counter-play"],
  effects: [
    {
      type: "dealDamage",
      target: { type: "contender", controller: "opponent" },
      amount: 3,
      damageType: "non-clash",
    },
  ],
};
const negate: AcActionCard = {
  ...ping,
  id: "prevent-negate",
  name: "Negate",
  effects: [{ type: "negate" }],
};
function settle(game: Spec) {
  for (let n = 0; n < 20 && game.state.responseWindow && !game.state.pendingChoices.length; n++)
    game.asPlayer(game.state.responseWindow.openFor).passRound();
}
function gameFor(card = beam, body = attacker) {
  return Spec.fromFixture({
    definitions: [hero, resource, body, other, defender, ping, negate],
    playerOne: {
      contender: hero,
      health: 20,
      clash: [body, other],
      hand: [ping, negate],
      oblivion: [resource],
    },
    playerTwo: {
      contender: hero,
      health: 26,
      hand: [card],
      clash: [defender],
      resource: [resource, resource, resource],
    },
  });
}
function respond(game: Spec, card = beam, body = attacker) {
  game.playerOne.attack(body, game.playerTwo.contender());
  game.playerTwo.respond(card, card === stand ? game.playerOne.at(body, "clash") : undefined);
  settle(game);
}
it("Light Beam heals two while preventing all clash damage to the Contender", () => {
  const body: AcClashCard = {
    ...attacker,
    keywords: ["recover", "restore"],
    keywordValues: { recover: 2, restore: 1 },
  };
  const game = gameFor(beam, body);
  respond(game, beam, body);
  expect(game.playerTwo.health()).toBe(28);
  game.clashToDamage();
  expect(game.playerTwo.health()).toBe(28);
  expect(game.playerOne.health()).toBe(20);
  expect(
    game.state.damageDealtBySourceThisTurn[game.playerOne.at(body, "clash").instanceId] ?? 0,
  ).toBe(0);
  expect(game.state.pendingChoices).toHaveLength(0);
  expect(game.state.oblivionOrder["player-one"]).toHaveLength(1);
});
it("Light Beam prevents both the attacker and an obstructor from dealing damage", () => {
  const game = gameFor();
  respond(game);
  game.playerTwo.obstruct([defender]);
  game.clashToDamage();
  expect(game.playerOne.at(attacker, "clash")).toBeDefined();
  expect(game.playerTwo.at(defender, "clash")).toBeDefined();
  expect(
    game.state.damageDealtBySourceThisTurn[game.playerOne.at(attacker, "clash").instanceId] ?? 0,
  ).toBe(0);
  expect(
    game.state.damageDealtBySourceThisTurn[game.playerTwo.at(defender, "clash").instanceId] ?? 0,
  ).toBe(0);
});
it("Light Beam's prevention ends with that Clash", () => {
  const game = gameFor();
  respond(game);
  game.clashToDamage();
  game.playerOne.attack(other, game.playerTwo.contender());
  game.clashToDamage();
  expect(game.playerTwo.health()).toBe(24);
});
it("Light Beam does not prevent non-clash damage in its response window", () => {
  const game = gameFor();
  game.playerOne.attack(attacker, game.playerTwo.contender());
  game.playerTwo.respond(beam);
  game.playerOne.respond(ping);
  settle(game);
  game.clashToDamage();
  expect(game.playerTwo.health()).toBe(25);
});
it("Negating Light Beam prevents both its health gain and prevention", () => {
  const game = gameFor();
  game.playerOne.attack(attacker, game.playerTwo.contender());
  game.playerTwo.respond(beam);
  game.playerOne.respond(negate);
  settle(game);
  game.clashToDamage();
  expect(game.playerTwo.health()).toBe(22);
});
it("A copied match preserves global prevention only for its active Clash", () => {
  const game = gameFor();
  respond(game);
  const copy = Spec.fromState(structuredClone(game.state));
  copy.clashToDamage();
  expect(copy.playerTwo.health()).toBe(28);
  expect(game.state.clash).not.toBeNull();
});
it("Lefty's Last Stand prevents attacker damage but permits the obstructor's counterstrike", () => {
  const body: AcClashCard = {
    ...attacker,
    keywords: ["necrotic", "recover", "restore"],
    keywordValues: { recover: 2, restore: 1 },
  };
  const game = gameFor(stand, body);
  respond(game, stand, body);
  game.playerTwo.obstruct([defender]);
  game.clashToDamage();
  expect(
    game.state.damageDealtBySourceThisTurn[game.playerOne.at(body, "clash").instanceId] ?? 0,
  ).toBe(0);
  expect(
    game.state.damageDealtBySourceThisTurn[game.playerTwo.at(defender, "clash").instanceId],
  ).toBe(3);
  expect(game.playerTwo.at(defender, "clash")).toBeDefined();
  expect(game.playerOne.health()).toBe(20);
  expect(game.state.pendingChoices).toHaveLength(0);
});
it("Lefty's Last Stand cannot select another Clash or an attacking Contender", () => {
  const game = gameFor(stand);
  game.playerOne.attack(attacker, game.playerTwo.contender());
  const before = structuredClone(game.state);
  expect(game.playerTwo.respondFail(stand, game.playerOne.at(other, "clash"))).toBeTruthy();
  expect(game.state).toEqual(before);
  const contender = gameFor(stand);
  contender.playerOne.attack(contender.playerOne.contender(), contender.playerTwo.contender());
  expect(contender.playerTwo.respondFail(stand, contender.playerOne.contender())).toBeTruthy();
});
it("Lefty's Last Stand does not prevent that source's later non-clash damage", () => {
  const body: AcClashCard = {
    ...attacker,
    abilities: [
      {
        kind: "triggered",
        text: "When this card is dealt clash damage, deal three non-clash damage to the opposing Contender.",
        trigger: { event: "dealtClashDamage" },
        effects: [
          {
            type: "dealDamage",
            target: { type: "contender", controller: "opponent" },
            amount: 3,
            damageType: "non-clash",
          },
        ],
      },
    ],
  };
  const game = gameFor(stand, body);
  respond(game, stand, body);
  game.playerTwo.obstruct([defender]);
  game.clashToDamage();
  expect(game.playerTwo.health()).toBe(23);
});
it("Lefty's source restriction expires on clash cleanup", () => {
  const game = gameFor(stand);
  respond(game, stand);
  game.clashToDamage();
  expect(game.playerOne.at(attacker, "clash").temporaryMods).toHaveLength(0);
});
const deckCards = Array.from(
  { length: 6 },
  (_, i): AcActionCard => ({
    ...resource,
    id: `clair-${i}`,
    name: `Card ${i}`,
  }),
);
function clair(deck = deckCards) {
  return Spec.fromFixture({
    definitions: [resource, ...deckCards],
    playerOne: { hand: [clairvoyance], deck, resource: [resource, resource, resource] },
  });
}
function choose(game: Spec, label: string) {
  const c = game.state.pendingChoices[0];
  if (!c || c.kind !== "modal") throw new Error("Missing modal");
  const option = c.options.find((o) => o.label === label);
  if (!option) throw new Error(`Missing option ${label}`);
  game.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId: option.id });
}
it("Clairvoyance requires one of the top five, then preserves the chosen top order", () => {
  const game = clair();
  game.playerOne.play(clairvoyance);
  settle(game);
  const c = game.state.pendingChoices[0];
  if (!c || c.kind !== "modal") throw new Error("Missing pick");
  expect(c.options.map((o) => o.label)).toEqual(deckCards.slice(0, 5).map((c) => c.name));
  choose(game, "Card 2");
  expect(game.playerOne.at(deckCards[2], "hand")).toBeDefined();
  for (const n of [4, 1, 3, 0]) choose(game, `Card ${n}: top of deck`);
  expect(game.state.deckOrder["player-one"].map((id) => game.state.cards[id].definitionId)).toEqual(
    [4, 1, 3, 0, 5].map((n) => deckCards[n].id),
  );
  expect(game.playerOne.at(clairvoyance, "oblivion")).toBeDefined();
});
it("Clairvoyance retains the pending top order across a copied match", () => {
  const game = clair();
  game.playerOne.play(clairvoyance);
  settle(game);
  choose(game, "Card 0");
  choose(game, "Card 4: top of deck");
  const copy = Spec.fromState(structuredClone(game.state));
  for (const n of [3, 2, 1]) choose(copy, `Card ${n}: top of deck`);
  expect(copy.state.deckOrder["player-one"].map((id) => copy.state.cards[id].definitionId)).toEqual(
    [4, 3, 2, 1, 5].map((n) => deckCards[n].id),
  );
  expect(game.state.pendingChoices).toHaveLength(1);
});
it.each([0, 1, 2])("Clairvoyance resolves with a deck of %s cards", (size) => {
  const game = clair(deckCards.slice(0, size));
  game.playerOne.play(clairvoyance);
  settle(game);
  if (size) {
    choose(game, "Card 0");
    if (size === 2) choose(game, "Card 1: top of deck");
  }
  expect(game.state.pendingChoices).toHaveLength(0);
  expect(game.playerOne.at(clairvoyance, "oblivion")).toBeDefined();
  expect(game.playerOne.handCount()).toBe(size ? 1 : 0);
});
it("Clairvoyance rejects a fabricated decline or card outside the top five atomically", () => {
  const game = clair();
  game.playerOne.play(clairvoyance);
  settle(game);
  const c = game.state.pendingChoices[0];
  if (!c) throw new Error("Missing pick");
  const before = structuredClone(game.state);
  for (const optionId of ["5", "no"]) {
    expect(
      game.fail({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId }),
    ).toBeTruthy();
    expect(game.state).toEqual(before);
  }
});
it("The default top-pick effect still allows declining and orders the window on the bottom", () => {
  const picker: AcActionCard = {
    ...resource,
    id: "default-picker",
    name: "Default picker",
    effects: [
      {
        type: "lookTopPick",
        amount: 3,
        target: { type: "card", controller: "friendly", zones: ["deck"] },
      },
    ],
  };
  const game = Spec.fromFixture({
    definitions: [picker, ...deckCards],
    playerOne: { hand: [picker], deck: deckCards },
  });
  game.playerOne.play(picker);
  settle(game);
  choose(game, "Take no card");
  for (const n of [2, 0, 1]) choose(game, `Card ${n}: bottom of deck`);
  expect(game.state.deckOrder["player-one"].map((id) => game.state.cards[id].definitionId)).toEqual(
    [3, 4, 5, 2, 0, 1].map((n) => deckCards[n].id),
  );
  expect(game.playerOne.handCount()).toBe(0);
});
