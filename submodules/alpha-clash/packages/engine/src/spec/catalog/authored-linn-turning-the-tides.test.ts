import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcClashCard } from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const linn = getCard("ac-ac3-093");
const weak: AcClashCard = {
  id: "tides-weak",
  name: "Weak",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 1,
  defense: 1,
};
const survivor: AcClashCard = { ...weak, id: "tides-survivor", name: "Survivor", defense: 8 };
const filler: AcActionCard = {
  id: "tides-filler",
  name: "Filler",
  cardType: "action",
  subtype: "basic",
  colors: [],
  cost: { total: 0 },
  effects: [],
};
function fixture(count = 3, other = true) {
  const g = Spec.fromFixture({
    definitions: [weak, survivor, filler],
    playerOne: { clash: [linn, survivor], deck: Array.from({ length: count }, () => filler) },
    playerTwo: {
      clash: [{ card: weak, ready: false }, ...(other ? [survivor] : [])],
      deck: Array.from({ length: count }, () => filler),
    },
  });
  g.playerOne.attack(linn, g.playerTwo.at(weak, "clash"));
  g.clashToDamage();
  return g;
}
function choose(g: Spec, id: string) {
  const c = g.state.pendingChoices[0];
  if (!c) throw new Error("Missing choice");
  g.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId: id });
}
it.each(["player-one", "player-two"])(
  "Victory can diminish chosen %s without changing the other deck",
  (player) => {
    const g = fixture();
    choose(g, "0");
    const before = structuredClone(g.state);
    const c = g.state.pendingChoices[0];
    if (c.kind !== "target") throw new Error("Expected player target");
    expect(c.candidates).toEqual(["player-one", "player-two"]);
    expect(
      g.fail({ type: "resolveChoice", playerId: "player-two", choiceId: c.id, optionId: player }),
    ).toBeTruthy();
    expect(g.state).toEqual(before);
    choose(g, player);
    expect(g.state.deckOrder["player-one"]).toHaveLength(player === "player-one" ? 1 : 3);
    expect(g.state.deckOrder["player-two"]).toHaveLength(player === "player-two" ? 1 : 3);
  },
);
it.each([0, 1])("diminishes only the available %s cards without a draw loss", (count) => {
  const g = fixture(count);
  choose(g, "0");
  choose(g, "player-one");
  expect(g.state.deckOrder["player-one"]).toHaveLength(0);
  expect(g.state.phase.name).not.toBe("complete");
});
it("saving the player declaration retains the chosen mode", () => {
  const g = fixture();
  choose(g, "0");
  const saved = Spec.fromState(structuredClone(g.state));
  choose(saved, "player-one");
  expect(saved.state.deckOrder["player-one"]).toHaveLength(1);
  expect(g.state.deckOrder["player-one"]).toHaveLength(3);
});
it("the Bounty mode permits only a surviving opposing Clash", () => {
  const g = fixture();
  choose(g, "1");
  const c = g.state.pendingChoices[0];
  if (c.kind !== "target") throw new Error("Expected Clash target");
  const victim = g.playerTwo.at(survivor, "clash");
  expect(c.candidates).toEqual([victim.instanceId]);
  const before = structuredClone(g.state);
  for (const id of ["player-two", g.playerOne.at(survivor, "clash").instanceId]) {
    expect(
      g.fail({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId: id }),
    ).toBeTruthy();
    expect(g.state).toEqual(before);
  }
  choose(g, victim.instanceId);
  expect(g.state.cards[victim.instanceId].counters.bounty).toBe(1);
  expect(g.state.deckOrder["player-one"]).toHaveLength(3);
  expect(g.state.deckOrder["player-two"]).toHaveLength(3);
});
it("without a surviving opposing Clash only diminish remains available", () => {
  const g = fixture(3, false);
  const c = g.state.pendingChoices[0];
  if (c.kind !== "modal") throw new Error("Expected mode");
  expect(c.options.map((o) => o.id)).toEqual(["0"]);
  choose(g, "0");
  choose(g, "player-one");
  expect(g.state.deckOrder["player-one"]).toHaveLength(1);
});
