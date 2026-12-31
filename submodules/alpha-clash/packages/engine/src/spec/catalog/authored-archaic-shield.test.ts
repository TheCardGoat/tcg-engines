import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcClashCard, AcContenderCard } from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const shield = getCard("ac-ac5-082");
const hero: AcContenderCard = {
  id: "archaic-hero",
  name: "Hero",
  cardType: "contender",
  colors: [],
  health: 30,
  attack: 4,
  defense: 0,
};
const white: AcActionCard = {
  id: "archaic-white",
  name: "White",
  cardType: "action",
  subtype: "basic",
  colors: ["white"],
  cost: { total: 0 },
  effects: [],
};
const red: AcActionCard = { ...white, id: "archaic-red", colors: ["red"] };
const five: AcActionCard = {
  ...white,
  id: "archaic-five",
  name: "Five",
  cost: { total: 5, pips: { white: 2 } },
};
const two: AcActionCard = { ...white, id: "archaic-two", name: "Two", cost: { total: 2 } };
const zero: AcClashCard = {
  id: "archaic-zero",
  name: "Zero",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 0,
  defense: 1,
};
const damage: AcActionCard = {
  ...white,
  id: "archaic-damage",
  effects: [
    {
      type: "dealDamage",
      target: { type: "contender", controller: "any", chosen: true },
      amount: 4,
      damageType: "non-clash",
    },
  ],
};
const negate: AcActionCard = {
  ...white,
  id: "archaic-negate",
  subtype: "quick",
  counterTags: ["counter-trap"],
  effects: [{ type: "negate" }],
};
const draw: AcActionCard = {
  ...white,
  id: "archaic-draw",
  effects: [{ type: "draw", controller: "opponent", amount: 1 }],
};
function fixture(
  deck = [five, two, zero],
  resources: readonly AcActionCard[] = [white, white],
  turn = 1,
) {
  return Spec.fromFixture({
    turnNumber: 3,
    definitions: [hero, white, red, five, two, zero, damage, negate, draw],
    playerOne: { contender: hero, hand: [damage, negate, draw], deck: [white, white] },
    playerTwo: {
      contender: { ...hero, id: "archaic-defender", attack: 0 },
      deck,
      resource: resources,
      accessory: [{ card: shield, faceDown: true, setOnTurn: turn }],
    },
  });
}
function settle(g: Spec) {
  while (g.state.responseWindow && !g.state.pendingChoices.length)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function begin(g: Spec) {
  g.playerOne.attack(hero, g.playerTwo.contender());
  g.playerTwo.respond(shield);
  settle(g);
}
function choose(g: Spec, label: string) {
  const c = g.state.pendingChoices[0];
  if (c.kind !== "modal") throw new Error("Expected choice");
  const option = c.options.find((o) => o.label === label);
  if (!option) throw new Error(`Missing ${label}`);
  g.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId: option.id });
  settle(g);
}
function order(g: Spec) {
  choose(g, "Five: top of deck");
  choose(g, "Two: bottom of deck");
}
it("matches the printed Trap text, Counter - Attack, and cost 2 with one white resource", () => {
  if (shield.cardType !== "accessory" || shield.subtype !== "trap")
    throw new Error("Expected Trap");
  expect(shield.cost).toEqual({ total: 2, pips: { white: 1 } });
  expect(shield.counterTags).toEqual(["counter-attack"]);
  expect(shield.text).toContain("Foretell two cards.");
  expect(shield.text).toContain("prevent the next X damage dealt this turn");
});
it("finishes both Foretell choices before revealing or offering the top-card send", () => {
  const g = fixture();
  const first = g.state.moveLog.length;
  begin(g);
  expect(g.state.sharedDamageBarriers).toHaveLength(0);
  choose(g, "Five: top of deck");
  expect(g.state.moveLog.slice(first).filter((e) => e.type === "effect.reveal")).toHaveLength(0);
  choose(g, "Two: bottom of deck");
  expect(g.state.moveLog.slice(first).filter((e) => e.type === "effect.reveal")).toMatchObject([
    { public: true, message: "Five is revealed." },
  ]);
  const c = g.state.pendingChoices[0];
  if (c.kind !== "modal") throw new Error("Expected send choice");
  expect(c.options.map((o) => o.label)).toEqual(["Five", "Done"]);
});
it("sends the revealed instance and uses its initial cost for one any-damage pool", () => {
  const g = fixture();
  begin(g);
  order(g);
  choose(g, "Five");
  expect(g.playerTwo.at(five, "oblivion")).toBeDefined();
  expect(g.state.sharedDamageBarriers).toMatchObject([
    { controller: "player-two", damageType: "any", remaining: 5 },
  ]);
  g.clashToDamage();
  expect(g.playerTwo.health()).toBe(30);
  expect(g.state.sharedDamageBarriers[0].remaining).toBe(1);
});
it("the same pool prevents Clash damage first and later non-clash damage", () => {
  const g = fixture();
  begin(g);
  order(g);
  choose(g, "Five");
  g.clashToDamage();
  g.playerOne.play(damage, g.playerTwo.contender());
  settle(g);
  expect(g.playerTwo.health()).toBe(27);
  expect(g.state.sharedDamageBarriers[0].remaining).toBe(0);
});
it("can decline the send after the required public reveal", () => {
  const g = fixture();
  begin(g);
  order(g);
  const top = g.state.deckOrder["player-two"][0];
  choose(g, "Done");
  g.clashToDamage();
  expect(g.state.deckOrder["player-two"][0]).toBe(top);
  expect(g.playerTwo.at(five, "deck")).toBeDefined();
  expect(g.state.sharedDamageBarriers).toHaveLength(0);
  expect(g.playerTwo.health()).toBe(26);
});
it("reveals the top produced by Foretell rather than the original top", () => {
  const g = fixture();
  begin(g);
  choose(g, "Five: bottom of deck");
  choose(g, "Two: top of deck");
  choose(g, "Two");
  expect(g.playerTwo.at(five, "deck")).toBeDefined();
  expect(g.state.sharedDamageBarriers[0].remaining).toBe(2);
  g.clashToDamage();
  expect(g.playerTwo.health()).toBe(28);
});
it("Foretell can put both examined cards below the unexamined third card", () => {
  const g = fixture();
  begin(g);
  choose(g, "Five: bottom of deck");
  choose(g, "Two: bottom of deck");
  choose(g, "Zero");
  expect(g.playerTwo.at(zero, "oblivion")).toBeDefined();
  expect(g.state.sharedDamageBarriers).toHaveLength(0);
  g.clashToDamage();
  expect(g.playerTwo.health()).toBe(26);
});
it("a one-card deck still foretells and can send that card", () => {
  const g = fixture([five]);
  begin(g);
  choose(g, "Five: top of deck");
  choose(g, "Five");
  expect(g.state.deckOrder["player-two"]).toHaveLength(0);
  expect(g.state.sharedDamageBarriers[0].remaining).toBe(5);
  g.clashToDamage();
  expect(g.playerTwo.health()).toBe(30);
});
it("an empty deck cannot reveal or send a card and creates no barrier", () => {
  const g = fixture([]);
  begin(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.state.sharedDamageBarriers).toHaveLength(0);
  g.clashToDamage();
  expect(g.playerTwo.health()).toBe(26);
});
it("saves the Foretell continuation and its later cost binding", () => {
  const original = fixture();
  begin(original);
  choose(original, "Five: top of deck");
  const g = Spec.fromState(structuredClone(original.state));
  choose(g, "Two: bottom of deck");
  const copy = Spec.fromState(structuredClone(g.state));
  choose(copy, "Five");
  copy.clashToDamage();
  expect(copy.playerTwo.health()).toBe(30);
  expect(copy.state.sharedDamageBarriers[0].remaining).toBe(1);
  expect(g.playerTwo.at(five, "deck")).toBeDefined();
  expect(original.state.pendingChoices).toHaveLength(1);
});
it("rejects another player's Foretell and send choices atomically", () => {
  const g = fixture();
  begin(g);
  for (let step = 0; step < 2; step++) {
    const c = g.state.pendingChoices[0];
    if (c.kind !== "modal") throw new Error("Expected choice");
    const before = structuredClone(g.state);
    g.fail({
      type: "resolveChoice",
      playerId: "player-one",
      choiceId: c.id,
      optionId: c.options[0].id,
    });
    expect(g.state).toEqual(before);
    if (!step) order(g);
  }
});
it("requires two resources including a white resource to activate", () => {
  for (const resources of [[white], [red, red]]) {
    const g = fixture([five, two, zero], resources);
    g.playerOne.attack(hero, g.playerTwo.contender());
    const before = structuredClone(g.state);
    g.fail({
      type: "respond",
      playerId: "player-two",
      cardId: g.playerTwo.at(shield, "accessory").instanceId,
    });
    expect(g.state).toEqual(before);
  }
});
it("cannot activate during its set turn", () => {
  const g = fixture([five, two, zero], [white, white], 3);
  g.playerOne.attack(hero, g.playerTwo.contender());
  g.fail({
    type: "respond",
    playerId: "player-two",
    cardId: g.playerTwo.at(shield, "accessory").instanceId,
  });
});
it("negation stops Foretell, the reveal, and prevention", () => {
  const g = fixture();
  g.playerOne.attack(hero, g.playerTwo.contender());
  g.playerTwo.respond(shield);
  g.playerOne.respond(negate);
  settle(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.state.sharedDamageBarriers).toHaveLength(0);
  expect(g.playerTwo.at(five, "deck")).toBeDefined();
  g.clashToDamage();
  expect(g.playerTwo.health()).toBe(26);
});
it("expires an unused remainder at turn end", () => {
  const g = fixture();
  begin(g);
  order(g);
  choose(g, "Five");
  g.clashToDamage();
  g.playerOne.endTurn();
  expect(g.state.sharedDamageBarriers).toHaveLength(0);
});
it("writes the actual prevented Clash amount under Archaic Shield's name", () => {
  const g = fixture();
  begin(g);
  order(g);
  choose(g, "Five");
  const first = g.state.moveLog.length;
  g.clashToDamage();
  expect(g.state.moveLog.slice(first).filter((e) => e.type === "effect.prevent")).toMatchObject([
    { public: true, message: "Archaic Shield prevents 4 clash damage to Hero." },
  ]);
});

it("the next draw skips the sent card and preserves the remaining deck order", () => {
  const g = fixture();
  begin(g);
  order(g);
  choose(g, "Five");
  g.clashToDamage();
  expect(g.state.deckOrder["player-two"]).toEqual([
    g.playerTwo.at(zero, "deck").instanceId,
    g.playerTwo.at(two, "deck").instanceId,
  ]);
  g.playerOne.play(draw);
  settle(g);
  expect(g.playerTwo.at(zero, "hand")).toBeDefined();
  expect(g.playerTwo.at(five, "oblivion")).toBeDefined();
  expect(g.state.deckOrder["player-two"]).toEqual([g.playerTwo.at(two, "deck").instanceId]);
});
it("the reveal and declined send do not create a new deck object", () => {
  const g = fixture();
  const id = g.playerTwo.at(five, "deck").instanceId;
  const version = g.state.cards[id].objectVersion;
  begin(g);
  order(g);
  choose(g, "Done");
  expect(g.state.cards[id].objectVersion).toBe(version);
  expect(g.state.deckOrder["player-two"][0]).toBe(id);
});
it("sending one of two same-name copies moves only the revealed instance", () => {
  const g = fixture([five, five, zero]);
  const ids = [...g.state.deckOrder["player-two"]];
  begin(g);
  choose(g, "Five: top of deck");
  choose(g, "Five: bottom of deck");
  choose(g, "Five");
  expect(g.state.cards[ids[0]].zone).toBe("oblivion");
  expect(g.state.cards[ids[1]].zone).toBe("deck");
  expect(g.state.deckOrder["player-two"]).toEqual([ids[2], ids[1]]);
  expect(g.state.sharedDamageBarriers[0].remaining).toBe(5);
});
