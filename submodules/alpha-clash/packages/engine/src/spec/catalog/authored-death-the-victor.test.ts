import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcClashCard, AcContenderCard } from "@tcg/alpha-clash-types";
import { createInitialState, effectiveKeywords } from "../../state.ts";
import { HUNTERS_DECK, Spec } from "../../testing/index.ts";
const victor = getCard("ac-sotv-005");
const hero: AcContenderCard = {
  id: "victor-hero",
  name: "Hero",
  cardType: "contender",
  colors: [],
  affiliation: "harbinger",
  health: 40,
  attack: 0,
  defense: 0,
};
const death: AcClashCard = {
  id: "victor-death",
  name: "Death, Probe",
  characterName: "Death",
  cardType: "clash",
  colors: ["black"],
  cost: { total: 7, pips: { black: 1, green: 2 } },
  attack: 1,
  defense: 8,
};
const fake: AcClashCard = {
  ...death,
  id: "victor-fake",
  name: "Death Impostor",
  characterName: "Moxie",
};
const resource: AcActionCard = {
  id: "victor-resource",
  name: "Resource",
  cardType: "action",
  subtype: "basic",
  colors: ["black"],
  cost: { total: 0 },
  effects: [],
};
const revive: AcActionCard = {
  ...resource,
  id: "victor-revive",
  colors: [],
  effects: [
    {
      type: "tutor",
      controller: "friendly",
      target: {
        type: "card",
        controller: "any",
        cardTypes: ["clash"],
        zones: ["oblivion"],
        chosen: true,
      },
      destination: "clash",
      amount: 1,
    },
  ],
};
const fromHand: AcActionCard = {
  ...revive,
  id: "victor-from-hand",
  effects: [
    {
      type: "tutor",
      controller: "friendly",
      target: {
        type: "card",
        controller: "friendly",
        cardTypes: ["clash"],
        zones: ["hand"],
        chosen: true,
      },
      destination: "clash",
      amount: 1,
    },
  ],
};
function fixture(
  card = death,
  owner: "player-one" | "player-two" = "player-one",
  activePlayer: "player-one" | "player-two" = "player-one",
) {
  return Spec.fromFixture({
    activePlayer,
    definitions: [hero, card, death, fake, resource, revive, fromHand],
    playerOne: {
      contender: hero,
      clash: [victor, death],
      hand: [revive, fromHand, card, victor],
      oblivion: owner === "player-one" ? [card] : [],
      resource: Array.from({ length: 7 }, () => resource),
      deck: [resource, resource],
    },
    playerTwo: {
      contender: hero,
      hand: [revive],
      oblivion: owner === "player-two" ? [card] : [],
      deck: [resource, resource],
    },
  });
}
function keywords(g: Spec) {
  return effectiveKeywords(g.state, g.playerOne.at(victor, "clash").instanceId);
}
function select(g: Spec, label: string) {
  const c = g.state.pendingChoices[0];
  if (c?.kind !== "modal") throw new Error("Expected send selection");
  const o = c.options.find((o) => o.label === label);
  if (!o) throw new Error("Missing " + label);
  g.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId: o.id });
}
function sendDeath(g: Spec) {
  select(g, death.name);
  if (g.state.pendingChoices.length) select(g, "Done");
}
it("has printed Exclusive and the Harbinger deck restriction without skipped effects", () => {
  expect(victor).toMatchObject({
    keywords: ["exclusive"],
    deckRestrictions: [{ affiliations: ["harbinger"] }],
    cost: { total: 5 },
    attack: 4,
    defense: 4,
  });
  expect(victor.abilities?.every((a) => a.kind !== "unparsed")).toBe(true);
});
it.each(["player-one", "player-two"] as const)(
  "a friendly-owned Death returned by %s grants its specific pips, not total cost",
  (active) => {
    const g = fixture(death, "player-one", active);
    const ref = g.playerOne.at(death, "oblivion");
    g.asPlayer(active).playAndResolve(revive, ref);
    expect(g.playerOne.atk(g.playerOne.at(victor, "clash"))).toBe(7);
    expect(g.playerOne.dfn(g.playerOne.at(victor, "clash"))).toBe(7);
  },
);
it.each(["player-one", "player-two"] as const)(
  "an opposing-owned Death returned by %s does not satisfy your Oblivion",
  (active) => {
    const g = fixture(death, "player-two", active);
    g.asPlayer(active).playAndResolve(revive, g.playerTwo.at(death, "oblivion"));
    expect(g.playerOne.atk(g.playerOne.at(victor, "clash"))).toBe(4);
  },
);
it("a misleading Death display name cannot trigger the return bonus", () => {
  const g = fixture(fake);
  g.playerOne.playAndResolve(revive, g.playerOne.at(fake, "oblivion"));
  expect(g.playerOne.atk(g.playerOne.at(victor, "clash"))).toBe(4);
});
it("a Death put into play from hand cannot trigger the Oblivion bonus", () => {
  const g = fixture();
  g.playerOne.playAndResolve(fromHand, g.playerOne.at(death, "hand"));
  expect(g.playerOne.atk(g.playerOne.at(victor, "clash"))).toBe(4);
});
it("a Death with no specific pips grants no bonus", () => {
  const noPips: AcClashCard = { ...death, id: "victor-colorless", cost: { total: 7 } };
  const g = fixture(noPips);
  g.playerOne.playAndResolve(revive, g.playerOne.at(noPips, "oblivion"));
  expect(g.playerOne.atk(g.playerOne.at(victor, "clash"))).toBe(4);
});
it("sending a chosen Death pays the Attack cost and grants Flight only for that clash", () => {
  const g = fixture();
  const sent = g.playerOne.at(death, "clash");
  g.playerOne.attack(victor, g.playerTwo.contender());
  expect(keywords(g)).not.toContain("flight");
  sendDeath(g);
  expect(g.zone(sent)).toBe("oblivion");
  expect(keywords(g)).toContain("flight");
  expect(g.state.defeatedThisTurn).toHaveLength(0);
  g.clashToDamage();
  expect(keywords(g)).not.toContain("flight");
});
it("declining the send neither moves a card nor grants Flight", () => {
  const g = fixture();
  g.playerOne.attack(victor, g.playerTwo.contender());
  select(g, "Done");
  expect(g.playerOne.at(death, "clash").zone).toBe("clash");
  expect(keywords(g)).not.toContain("flight");
});
it("Attack can select the Victor itself but does not grant Flight to its new Oblivion object", () => {
  const g = fixture();
  const source = g.playerOne.at(victor, "clash");
  g.playerOne.attack(source, g.playerTwo.contender());
  select(g, victor.name);
  if (g.state.pendingChoices.length) select(g, "Done");
  expect(g.zone(source)).toBe("oblivion");
  expect(effectiveKeywords(g.state, source.instanceId)).not.toContain("flight");
});
it("a saved Attack selection pays once and preserves its source", () => {
  const g = fixture();
  g.playerOne.attack(victor, g.playerTwo.contender());
  const saved = Spec.fromState(structuredClone(g.state));
  sendDeath(saved);
  expect(keywords(saved)).toContain("flight");
  expect(keywords(g)).not.toContain("flight");
});
it("a second copy cannot be played while the Exclusive Victor is in play", () => {
  const g = fixture();
  const before = structuredClone(g.state);
  expect(g.playerOne.playFail(g.playerOne.at(victor, "hand"))).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("the return bonus survives end of turn and expires after the next clash", () => {
  const g = fixture();
  g.playerOne.playAndResolve(revive, g.playerOne.at(death, "oblivion"));
  g.playerOne.endTurn();
  expect(g.playerOne.atk(g.playerOne.at(victor, "clash"))).toBe(7);
  g.playerTwo.passRound();
  g.playerTwo.endTurn();
  g.playerOne.passRound();
  expect(g.playerOne.atk(g.playerOne.at(victor, "clash"))).toBe(7);
  g.playerOne.attack(victor, g.playerTwo.contender());
  select(g, "Done");
  g.clashToDamage();
  expect(g.playerOne.atk(g.playerOne.at(victor, "clash"))).toBe(4);
});

it.each(["ac-ac2-001", "ac-ac2-098"])(
  "accepts the Victor with Harbinger Contender %s",
  (contenderId) => {
    expect(() =>
      createInitialState({
        id: "victor-deck",
        players: {
          "player-one": {
            name: "One",
            deck: {
              contenderId,
              deckIds: HUNTERS_DECK.map((c) => c.id),
              sideboardIds: [victor.id],
            },
          },
          "player-two": {
            name: "Two",
            deck: { contenderId: "ac-ac1-047", deckIds: HUNTERS_DECK.map((c) => c.id) },
          },
        },
      }),
    ).not.toThrow();
  },
);
it("rejects the Victor with a non-Harbinger Contender", () => {
  expect(() =>
    createInitialState({
      id: "victor-deck",
      players: {
        "player-one": {
          name: "One",
          deck: {
            contenderId: "ac-ac1-047",
            deckIds: HUNTERS_DECK.map((c) => c.id),
            sideboardIds: [victor.id],
          },
        },
        "player-two": {
          name: "Two",
          deck: { contenderId: "ac-ac1-047", deckIds: HUNTERS_DECK.map((c) => c.id) },
        },
      },
    }),
  ).toThrow(/deck-building restriction/);
});
it("a prohibited send is not offered as a payable Attack cost", () => {
  const protectedDeath: AcClashCard = {
    ...death,
    id: "victor-protected",
    abilities: [
      {
        kind: "static",
        text: "Friendly Clash cannot be sent",
        moveGuard: {
          target: { type: "card", controller: "friendly", cardTypes: ["clash"] },
          destinations: ["oblivion"],
        },
      },
    ],
  };
  const g = Spec.fromFixture({
    definitions: [hero, protectedDeath],
    playerOne: { contender: hero, clash: [victor, protectedDeath] },
    playerTwo: { contender: hero },
  });
  g.playerOne.attack(victor, g.playerTwo.contender());
  if (g.state.pendingChoices.length) {
    const c = g.state.pendingChoices[0];
    if (c.kind !== "modal") throw new Error("Expected send selection");
    expect(c.options.map((o) => o.label)).toEqual(["Done"]);
    select(g, "Done");
  }
  expect(keywords(g)).not.toContain("flight");
  expect(g.playerOne.zone(protectedDeath)).toBe("clash");
});
it("a wrong player cannot pay the Attack send", () => {
  const g = fixture();
  g.playerOne.attack(victor, g.playerTwo.contender());
  const c = g.state.pendingChoices[0];
  const before = structuredClone(g.state);
  if (c.kind !== "modal") throw new Error("Expected selection");
  const o = c.options.find((o) => o.label === death.name);
  if (!o) throw new Error("Missing Death");
  expect(
    g.fail({ type: "resolveChoice", playerId: "player-two", choiceId: c.id, optionId: o.id }),
  ).toBeTruthy();
  expect(g.state).toEqual(before);
});
