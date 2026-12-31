import { expect, it } from "vite-plus/test";
import { accessory, action, clashCard, getCard } from "@tcg/alpha-clash-cards";
import { hasKeyword, keywordValue } from "../index.ts";
import { Spec } from "../testing/index.ts";
const valen = getCard("ac-ac7-072");
const rogue = clashCard({
  id: "valen-rogue",
  name: "Rogue",
  affiliation: "rogue",
  colors: [],
  cost: { total: 0 },
  attack: 2,
  defense: 8,
});
const alpha = clashCard({ ...rogue, affiliation: "alpha", id: "valen-alpha", name: "Alpha" });
const noop = action({
  id: "valen-action",
  name: "Action",
  colors: [],
  cost: { total: 0 },
  subtype: "basic",
  effects: [],
});
const quick = action({
  id: "valen-quick",
  name: "Quick",
  colors: [],
  cost: { total: 0 },
  subtype: "quick",
  counterTags: ["counter-play"],
  effects: [],
});
const healer = accessory({
  id: "valen-healer",
  name: "Healing relic",
  colors: [],
  cost: { total: 0 },
  subtype: "relic",
  abilities: [
    {
      kind: "activated",
      text: "Gain one health",
      effects: [{ type: "gainHealth", controller: "friendly", amount: 1 }],
    },
    {
      kind: "activated",
      text: "Opponent gains one health",
      effects: [{ type: "gainHealth", controller: "opponent", amount: 1 }],
    },
  ],
});
const definitions = [rogue, alpha, noop, quick, healer];
function settle(g: Spec) {
  for (let i = 0; i < 50 && g.state.responseWindow && !g.state.pendingChoices.length; i++)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function answer(g: Spec, optionId: string) {
  const c = g.state.pendingChoices[0];
  if (!c) throw Error("Missing choice");
  g.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId });
  settle(g);
}
it("Valen declares only friendly Rogue Clashes for the first Action and preserves that choice after JSON", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: {
      contender: valen,
      clash: [rogue, rogue, alpha],
      hand: [noop, noop],
      deck: [alpha],
    },
    playerTwo: { clash: [rogue] },
  });
  g.playerOne.playAndResolve(g.playerOne.instances(noop).find((c) => c.zone === "hand")!);
  settle(g);
  const c = g.state.pendingChoices[0];
  if (c?.kind !== "target") throw Error("Expected Recover target");
  const own = g.playerOne.instances(rogue);
  expect(c.candidates).toEqual(own.map((c) => c.instanceId));
  const before = structuredClone(g.state);
  expect(
    g.fail({
      type: "resolveChoice",
      playerId: c.playerId,
      choiceId: c.id,
      optionId: g.playerTwo.at(rogue, "clash").instanceId,
    }),
  ).toBeTruthy();
  expect(g.state).toEqual(before);
  const saved = Spec.fromState(JSON.parse(JSON.stringify(g.state)));
  answer(saved, own[1].instanceId);
  expect(keywordValue(saved.state, own[1].instanceId, "recover")).toBe(1);
  expect(keywordValue(saved.state, own[0].instanceId, "recover")).toBe(0);
  saved.playerOne.playAndResolve(saved.playerOne.instances(noop).find((c) => c.zone === "hand")!);
  settle(saved);
  expect(saved.state.pendingChoices).toHaveLength(0);
  saved.playerOne.endTurn();
  settle(saved);
  expect(keywordValue(saved.state, own[1].instanceId, "recover")).toBe(0);
});
it("Valen does not defer the first Action grant until a Rogue enters later", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { contender: valen, hand: [noop, noop, rogue] },
  });
  g.playerOne.playAndResolve(g.playerOne.instances(noop).find((c) => c.zone === "hand")!);
  settle(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  g.playerOne.playAndResolve(rogue);
  settle(g);
  g.playerOne.playAndResolve(g.playerOne.instances(noop).find((c) => c.zone === "hand")!);
  settle(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(keywordValue(g.state, g.playerOne.at(rogue, "clash").instanceId, "recover")).toBe(0);
});
it.each(["yes", "no"])(
  "Valen's first would-gain-health draw may be %s but cannot be offered twice",
  (accept) => {
    const g = Spec.fromFixture({
      definitions,
      playerOne: { contender: valen, accessory: [healer], deck: [rogue, alpha] },
    });
    g.playerOne.activate(healer);
    settle(g);
    expect(g.state.pendingChoices[0]?.kind).toBe("option");
    answer(g, accept);
    const saved = Spec.fromState(JSON.parse(JSON.stringify(g.state)));
    saved.playerOne.activate(healer);
    settle(saved);
    expect(saved.state.pendingChoices).toHaveLength(0);
    expect(saved.playerOne.health()).toBe(20);
    expect(saved.playerOne.instances(rogue).filter((c) => c.zone === "hand")).toHaveLength(
      accept === "yes" ? 1 : 0,
    );
  },
);
it("Valen ignores an opponent's health gain and an ability activation is not an Action play", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { contender: valen, health: 10, accessory: [healer], clash: [rogue], deck: [alpha] },
    playerTwo: { health: 10 },
  });
  g.playerOne.activate(healer, 1);
  settle(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerTwo.health()).toBe(11);
  expect(keywordValue(g.state, g.playerOne.at(rogue, "clash").instanceId, "recover")).toBe(0);
  g.playerOne.activate(healer);
  settle(g);
  expect(g.state.pendingChoices[0]?.kind).toBe("option");
  answer(g, "yes");
  expect(g.playerOne.zone(alpha)).toBe("hand");
});
it("Valen's heal draw resets on its next turn", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { contender: valen, accessory: [healer], deck: [rogue, alpha, rogue] },
    playerTwo: { deck: [alpha] },
  });
  g.playerOne.activate(healer);
  answer(g, "no");
  g.playerOne.endTurn();
  settle(g);
  g.playerTwo.turn("skip");
  g.playerTwo.endTurn();
  settle(g);
  g.playerOne.turn("skip");
  g.playerOne.activate(healer);
  expect(g.state.pendingChoices[0]?.kind).toBe("option");
  answer(g, "yes");
  expect(g.playerOne.instances(alpha).filter((c) => c.zone === "hand")).toHaveLength(1);
});
it.each([12, 13])(
  "Valen's Quick trigger respects the %i-health boundary on the opponent's turn",
  (health) => {
    const g = Spec.fromFixture({
      definitions,
      activePlayer: "player-two",
      playerOne: { contender: valen, health, hand: [quick], clash: [rogue] },
      playerTwo: { hand: [noop], clash: [alpha] },
    });
    g.playerTwo.play(noop);
    g.playerOne.respond(quick);
    settle(g);
    if (health === 12) {
      const c = g.state.pendingChoices[0];
      if (c?.kind !== "target") throw Error("Missing Daunting target");
      expect(c.candidates).toContain(g.playerTwo.at(alpha, "clash").instanceId);
      answer(g, g.playerTwo.at(alpha, "clash").instanceId);
    }
    expect(hasKeyword(g.state, g.playerTwo.at(alpha, "clash").instanceId, "daunting")).toBe(
      health === 12,
    );
    expect(g.ready(g.playerOne.contender())).toBe(health !== 12);
    expect(keywordValue(g.state, g.playerOne.at(rogue, "clash").instanceId, "recover")).toBe(0);
    g.playerTwo.endTurn();
    settle(g);
    expect(hasKeyword(g.state, g.playerTwo.at(alpha, "clash").instanceId, "daunting")).toBe(false);
  },
);
it("an engaged Valen cannot pay for a second Daunting grant", () => {
  const g = Spec.fromFixture({
    definitions,
    activePlayer: "player-two",
    playerOne: { contender: valen, health: 12, hand: [quick, quick], clash: [rogue] },
    playerTwo: { hand: [noop, noop], clash: [alpha] },
  });
  for (const target of [g.playerOne.at(rogue, "clash"), g.playerTwo.at(alpha, "clash")]) {
    g.playerTwo.play(g.playerTwo.instances(noop).find((c) => c.zone === "hand")!);
    g.playerOne.respond(g.playerOne.instances(quick).find((c) => c.zone === "hand")!);
    settle(g);
    if (g.state.pendingChoices[0]) answer(g, target.instanceId);
  }
  expect(hasKeyword(g.state, g.playerOne.at(rogue, "clash").instanceId, "daunting")).toBe(true);
  expect(hasKeyword(g.state, g.playerTwo.at(alpha, "clash").instanceId, "daunting")).toBe(false);
});
it("Recover granted by Valen heals for one and can trigger its first health-gain draw", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { contender: valen, health: 10, hand: [noop], clash: [rogue], deck: [alpha] },
    playerTwo: { contender: getCard("ac-ac2-098") },
  });
  g.playerOne.playAndResolve(noop);
  settle(g);
  answer(g, g.playerOne.at(rogue, "clash").instanceId);
  g.playerOne.attack(rogue, g.playerTwo.contender());
  settle(g);
  g.clashToDamage();
  settle(g);
  expect(g.playerOne.health()).toBe(11);
  expect(g.state.pendingChoices[0]?.kind).toBe("option");
  answer(g, "yes");
  expect(g.playerOne.zone(alpha)).toBe("hand");
});
it("Valen's first Action grant becomes available again on its next turn", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { contender: valen, clash: [rogue], hand: [noop, noop], deck: [alpha] },
    playerTwo: { deck: [alpha] },
  });
  g.playerOne.playAndResolve(g.playerOne.instances(noop).find((c) => c.zone === "hand")!);
  answer(g, g.playerOne.at(rogue, "clash").instanceId);
  g.playerOne.endTurn();
  settle(g);
  g.playerTwo.turn("skip");
  g.playerTwo.endTurn();
  settle(g);
  g.playerOne.turn("skip");
  g.playerOne.playAndResolve(g.playerOne.instances(noop).find((c) => c.zone === "hand")!);
  answer(g, g.playerOne.at(rogue, "clash").instanceId);
  expect(keywordValue(g.state, g.playerOne.at(rogue, "clash").instanceId, "recover")).toBe(1);
});
it("Valen does not draw for its health gain on the opponent's turn", () => {
  const healQuick = action({
    ...quick,
    id: "valen-heal-quick",
    effects: [{ type: "gainHealth", controller: "friendly", amount: 1 }],
  });
  const g = Spec.fromFixture({
    definitions: [...definitions, healQuick],
    activePlayer: "player-two",
    playerOne: { contender: valen, health: 13, hand: [healQuick], deck: [alpha] },
    playerTwo: { hand: [noop] },
  });
  g.playerTwo.play(noop);
  g.playerOne.respond(healQuick);
  settle(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerOne.health()).toBe(14);
  expect(g.playerOne.zone(alpha)).toBe("deck");
});
it("Valen does not engage when a Quick trigger has no legal Clash target", () => {
  const g = Spec.fromFixture({
    definitions,
    activePlayer: "player-two",
    playerOne: { contender: valen, health: 12, hand: [quick] },
    playerTwo: { hand: [noop] },
  });
  g.playerTwo.play(noop);
  g.playerOne.respond(quick);
  settle(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.ready(g.playerOne.contender())).toBe(true);
});
