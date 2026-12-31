import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcClashgroundCard, AcContenderCard } from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const versions = [{ card: getCard("ac-ac1-022") }, { card: getCard("ac-pp6-002") }];
const hero: AcContenderCard = {
  id: "hunt-hero",
  name: "Hero",
  cardType: "contender",
  colors: [],
  health: 30,
  attack: 0,
  defense: 0,
};
const black: AcActionCard = {
  id: "hunt-black",
  name: "Black",
  cardType: "action",
  subtype: "basic",
  colors: ["black"],
  cost: { total: 0 },
  effects: [],
};
const ground: AcClashgroundCard = {
  id: "hunt-ground",
  name: "Ground",
  cardType: "clashground",
  colors: [],
  cost: { total: 3 },
};
const bounce: AcActionCard = {
  ...black,
  id: "hunt-bounce",
  name: "Bounce",
  subtype: "quick",
  counterTags: ["counter-play"],
  effects: [
    {
      type: "returnToHand",
      target: { type: "card", zones: ["clashground"], cardTypes: ["clashground"], chosen: true },
    },
  ],
};
const cancel: AcActionCard = {
  ...bounce,
  id: "hunt-cancel",
  name: "Cancel Enter",
  effects: [
    { type: "negateEnterEffects", target: { type: "card", zones: ["standby"], chosen: true } },
  ],
};
function fixture(
  card = versions[0].card,
  cost = 3,
  owner: "player-one" | "player-two" = "player-two",
) {
  const chosen = { ...ground, cost: { total: cost } };
  return Spec.fromFixture({
    turnNumber: 3,
    definitions: [hero, black, chosen, bounce, cancel],
    playerOne: {
      contender: hero,
      hand: [card],
      resource: [black, black, black, black],
      clashground: owner === "player-one" ? [chosen] : [],
      deck: [black],
    },
    playerTwo: {
      contender: hero,
      hand: [bounce, cancel],
      clashground: owner === "player-two" ? [chosen] : [],
      deck: [black],
    },
  });
}
function settle(g: Spec) {
  for (let i = 0; i < 20 && g.state.responseWindow && !g.state.pendingChoices.length; i++)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function option(g: Spec, id: string) {
  g.resolveTriggerTargets();
  const c = g.state.pendingChoices[0];
  if (!c) throw new Error("Missing Morac choice");
  g.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId: id });
}
for (const { card } of versions) {
  it.each([
    { cost: 0, owner: "player-one" as const },
    { cost: 3, owner: "player-one" as const },
    { cost: 0, owner: "player-two" as const },
    { cost: 3, owner: "player-two" as const },
  ])(
    `${card.name} sends a cost-$cost $owner Clashground to its owner's Oblivion`,
    ({ cost, owner }) => {
      const g = fixture(card, cost, owner);
      const target = g.asPlayer(owner).at(ground, "clashground");
      g.playerOne.play(card, target);
      settle(g);
      expect(g.zone(target)).toBe("clashground");
      expect(g.state.pendingChoices[0]?.playerId).toBe("player-one");
      option(g, "yes");
      expect(g.zone(target)).toBe("oblivion");
      expect(g.state.oblivionOrder[owner]).toContain(target.instanceId);
      expect(g.playerOne.at(card, "clash")).toBeDefined();
    },
  );
  it(`${card.name} enters without removing an ineligible cost-four Clashground`, () => {
    const g = fixture(card, 4);
    g.playerOne.play(card);
    settle(g);
    expect(g.playerOne.zone(card)).toBe("clash");
    expect(g.playerTwo.zone(ground)).toBe("clashground");
    expect(g.state.pendingChoices).toHaveLength(0);
  });
  it(`${card.name} may decline removal`, () => {
    const g = fixture(card);
    g.playerOne.play(card, g.playerTwo.at(ground, "clashground"));
    settle(g);
    option(g, "no");
    expect(g.playerTwo.at(ground, "clashground")).toBeDefined();
  });
  it(`${card.name} may enter without a target and decline`, () => {
    const g = fixture(card);
    g.playerOne.play(card);
    settle(g);
    option(g, "no");
    expect(g.playerOne.at(card, "clash")).toBeDefined();
    expect(g.playerTwo.at(ground, "clashground")).toBeDefined();
  });
  it(`${card.name} preserves its bound removal and decision after saving`, () => {
    const g = fixture(card);
    const target = g.playerTwo.at(ground, "clashground");
    g.playerOne.play(card, target);
    settle(g);
    const saved = Spec.fromState(structuredClone(g.state));
    option(saved, "yes");
    expect(saved.zone(target)).toBe("oblivion");
    expect(g.zone(target)).toBe("clashground");
  });
  it(`${card.name} does not follow the declared Clashground into its owner's hand`, () => {
    const g = fixture(card);
    const target = g.playerTwo.at(ground, "clashground");
    g.playerOne.play(card, target);
    g.playerTwo.respond(bounce, target);
    settle(g);
    expect(g.state.pendingChoices).toHaveLength(0);
    expect(g.zone(target)).toBe("hand");
    expect(g.state.oblivionOrder["player-two"]).not.toContain(target.instanceId);
  });
  it(`${card.name} has no removal choice when its Enter effect is negated`, () => {
    const g = fixture(card);
    const incoming = g.playerOne.play(card, g.playerTwo.at(ground, "clashground"));
    g.playerTwo.respond(cancel, incoming);
    settle(g);
    expect(g.state.pendingChoices).toHaveLength(0);
    expect(g.playerTwo.at(ground, "clashground")).toBeDefined();
    expect(g.playerOne.at(card, "clash")).toBeDefined();
  });
  it(`${card.name} enters but cannot target a Clashground in Oblivion`, () => {
    const g = Spec.fromFixture({
      turnNumber: 3,
      definitions: [hero, black, ground],
      playerOne: {
        contender: hero,
        hand: [card],
        resource: [black, black, black, black],
        oblivion: [ground],
      },
      playerTwo: { contender: hero },
    });
    g.playerOne.play(card);
    settle(g);
    expect(g.playerOne.zone(card)).toBe("clash");
    expect(g.playerOne.zone(ground)).toBe("oblivion");
    expect(g.state.pendingChoices).toHaveLength(0);
  });
  it(`${card.name} resolves the second player's optional Enter against an opposing ground`, () => {
    const g = Spec.fromFixture({
      turnNumber: 3,
      activePlayer: "player-two",
      definitions: [hero, black, ground],
      playerOne: { contender: hero, clashground: [ground] },
      playerTwo: { contender: hero, hand: [card], resource: [black, black, black, black] },
    });
    const target = g.playerOne.at(ground, "clashground");
    g.playerTwo.play(card, target);
    settle(g);
    expect(g.state.pendingChoices[0]?.playerId).toBe("player-two");
    option(g, "yes");
    expect(g.zone(target)).toBe("oblivion");
    expect(g.state.oblivionOrder["player-one"]).toContain(target.instanceId);
  });
}
