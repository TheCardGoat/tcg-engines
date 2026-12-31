import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type {
  AcActionCard,
  AcAccessoryCard,
  AcClashCard,
  AcContenderCard,
} from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const piston = getCard("ac-ac6-014");
const hero: AcContenderCard = {
  id: "returns-hero",
  name: "Hero",
  cardType: "contender",
  colors: [],
  health: 40,
  attack: 0,
  defense: 0,
};
const relic: AcAccessoryCard = {
  id: "returns-relic",
  name: "Relic",
  cardType: "accessory",
  subtype: "relic",
  colors: [],
  cost: { total: 2 },
};
const big: AcAccessoryCard = { ...relic, id: "returns-big", name: "Expensive", cost: { total: 4 } };
const zero: AcAccessoryCard = { ...relic, id: "returns-zero", name: "Free", cost: { total: 0 } };
const three: AcAccessoryCard = {
  ...relic,
  id: "returns-three",
  name: "Three",
  cost: { total: 3, pips: { green: 1 } },
};
const weapon: AcAccessoryCard = {
  ...relic,
  id: "returns-weapon",
  name: "Weapon",
  subtype: "weapon",
  attachCost: {},
};
const body: AcClashCard = {
  id: "returns-body",
  name: "Body",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 0,
  defense: 8,
};
const ambush: AcClashCard = { ...body, id: "returns-ambush", name: "Ambush", keywords: ["ambush"] };
const base: AcActionCard = {
  id: "returns-base",
  name: "Card",
  cardType: "action",
  subtype: "basic",
  colors: [],
  cost: { total: 0 },
  effects: [],
};
const guard: AcAccessoryCard = {
  ...relic,
  id: "returns-guard",
  name: "Guard",
  cost: { total: 4 },
  abilities: [
    {
      kind: "static",
      text: "Protect Relic",
      moveGuard: { target: { type: "card", names: ["Relic"] }, destinations: ["oblivion"] },
    },
  ],
};
function fixture(protectedRelic = false, deckSize = 5) {
  return Spec.fromFixture({
    definitions: [hero, relic, big, zero, three, weapon, body, ambush, base, guard],
    playerOne: {
      contender: hero,
      clash: [piston],
      accessory: [relic, zero, three, weapon, ...(protectedRelic ? [guard] : [])],
      hand: [relic],
      resource: [relic],
      deck: Array.from({ length: deckSize }, () => base),
    },
    playerTwo: {
      contender: hero,
      clash: [{ card: body, ready: false }],
      accessory: [relic, big, ambush],
      deck: [base, base, base, base, base],
    },
  });
}
function challenge(g: Spec) {
  g.playerOne.attack(piston, g.playerTwo.contender());
  g.clashToDamage();
}
function choose(g: Spec, optionId: string) {
  const c = g.state.pendingChoices[0];
  if (!c) throw new Error("Expected choice");
  g.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId });
}
it("has printed black costs and base stats with no skipped ability", () => {
  expect(piston).toMatchObject({ cost: { total: 4, pips: { black: 2 } }, attack: 4, defense: 3 });
  expect(piston.abilities?.some((a) => a.kind === "unparsed")).toBe(false);
});
it("no target or optional prompt occurs on attack declaration", () => {
  const g = fixture();
  g.playerOne.attack(piston, g.playerTwo.contender());
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerOne.zone(g.playerOne.at(relic, "accessory"))).toBe("accessory");
});
it.each(["player-one", "player-two"] as const)(
  "either player's Accessory can be sent; only the controller diminishes: %s",
  (player) => {
    const g = fixture();
    challenge(g);
    const r = g.asPlayer(player).at(relic, "accessory");
    expect(g.state.pendingChoices[0]?.kind).toBe("target");
    choose(g, r.instanceId);
    expect(g.playerOne.zone(r)).toBe("accessory");
    choose(g, "yes");
    expect(g.zone(r)).toBe("oblivion");
    expect(g.state.deckOrder["player-one"]).toHaveLength(3);
    expect(g.state.deckOrder["player-two"]).toHaveLength(5);
    expect(g.playerTwo.health()).toBe(36);
  },
);
it("declining after declaring a target leaves the Accessory and deck intact", () => {
  const g = fixture();
  challenge(g);
  choose(g, g.playerTwo.at(relic, "accessory").instanceId);
  choose(g, "no");
  expect(g.playerTwo.zone(relic)).toBe("accessory");
  expect(g.state.deckOrder["player-one"]).toHaveLength(5);
});
it("illegal cost, non-Accessory, hand and resource targets are rejected without mutation", () => {
  const g = fixture();
  challenge(g);
  for (const target of [
    g.playerTwo.at(big, "accessory"),
    g.playerTwo.at(body, "clash"),
    g.playerOne.at(relic, "hand"),
    g.playerOne.at(relic, "resource"),
  ]) {
    const c = g.state.pendingChoices[0];
    const before = structuredClone(g.state);
    expect(
      g.fail({
        type: "resolveChoice",
        playerId: c.playerId,
        choiceId: c.id,
        optionId: target.instanceId,
      }),
    ).toBeTruthy();
    expect(g.state).toEqual(before);
  }
});
it.each([
  [zero, 5],
  [three, 2],
] as const)("diminishes the printed total cost of %s", (card, remaining) => {
  const g = fixture();
  challenge(g);
  choose(g, g.playerOne.at(card, "accessory").instanceId);
  choose(g, "yes");
  expect(g.state.deckOrder["player-one"]).toHaveLength(remaining);
  expect(g.playerOne.zone(card)).toBe("oblivion");
});
it("prevented sending does not diminish", () => {
  const g = fixture(true);
  challenge(g);
  choose(g, g.playerOne.at(relic, "accessory").instanceId);
  choose(g, "yes");
  expect(g.playerOne.at(relic, "accessory").zone).toBe("accessory");
  expect(g.state.deckOrder["player-one"]).toHaveLength(5);
});
it("an attached Weapon is an eligible Accessory", () => {
  const g = fixture();
  const w = g.playerOne.at(weapon, "accessory");
  g.playerOne.attach(w, piston);
  expect(g.zone(w)).toBe("clash");
  challenge(g);
  choose(g, w.instanceId);
  choose(g, "yes");
  expect(g.zone(w)).toBe("oblivion");
  expect(g.state.deckOrder["player-one"]).toHaveLength(3);
});
it("Clash-card damage does not trigger Challenge", () => {
  const g = fixture();
  g.playerOne.attack(piston, g.playerTwo.at(body, "clash"));
  g.clashToDamage();
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.state.deckOrder["player-one"]).toHaveLength(5);
});
it("a saved target declaration and optional choice preserve the opposing target", () => {
  const g = fixture();
  challenge(g);
  const saved = Spec.fromState(structuredClone(g.state));
  choose(saved, saved.playerTwo.at(relic, "accessory").instanceId);
  const paid = Spec.fromState(structuredClone(saved.state));
  choose(paid, "yes");
  expect(paid.playerTwo.zone(relic)).toBe("oblivion");
  expect(paid.state.deckOrder["player-one"]).toHaveLength(3);
  expect(g.state.pendingChoices[0]?.kind).toBe("target");
  expect(saved.playerTwo.zone(relic)).toBe("accessory");
});
it("wrong-player target input cannot change state", () => {
  const g = fixture();
  challenge(g);
  const c = g.state.pendingChoices[0];
  const before = structuredClone(g.state);
  expect(
    g.fail({
      type: "resolveChoice",
      playerId: "player-two",
      choiceId: c.id,
      optionId: g.playerTwo.at(relic, "accessory").instanceId,
    }),
  ).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("diminishing a short deck does not cause draw loss", () => {
  const g = fixture(false, 1);
  challenge(g);
  choose(g, g.playerOne.at(three, "accessory").instanceId);
  choose(g, "yes");
  expect(g.state.deckOrder["player-one"]).toHaveLength(0);
  expect(g.state.phase).not.toBe("complete");
});

it("a set Ambush card functions as an eligible Trap Accessory", () => {
  const g = fixture();
  challenge(g);
  const trap = g.playerTwo.at(ambush, "accessory");
  choose(g, trap.instanceId);
  choose(g, "yes");
  expect(g.zone(trap)).toBe("oblivion");
  expect(g.state.deckOrder["player-one"]).toHaveLength(5);
});
it("with no eligible Accessory the trigger has no target or optional choice", () => {
  const g = Spec.fromFixture({
    definitions: [hero],
    playerOne: { contender: hero, clash: [piston] },
    playerTwo: { contender: hero },
  });
  challenge(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerTwo.health()).toBe(36);
});
