import { expect, it } from "vite-plus/test";
import { getCard, hawk } from "@tcg/alpha-clash-cards";
import { stagedCardData } from "@tcg/alpha-clash-cards/review";
import { Spec } from "../testing/index.ts";
import { effectiveKeywords, keywordValue } from "../index.ts";
import { staged, red, white, triggers, roundTrip } from "./nexus-helpers.ts";

const soldier = staged(77),
  agile = staged(78),
  worthy = staged(79),
  valen = staged(90),
  wings = staged(100),
  ground = getCard("ac-ac7-143");
it.each([true, false])(
  "704.37 makes only the damaged Contender diminish, conditional on Conquer %s",
  (conquer) => {
    const g = Spec.fromFixture({
      definitions: stagedCardData,
      playerOne: { clash: [soldier], clashground: conquer ? [ground] : [] },
      playerTwo: { deck: [hawk, red, white] },
    });
    g.playerOne.attack(soldier, g.playerTwo.contender());
    g.clashToDamage();
    triggers(g);
    expect(g.playerTwo.health()).toBe(24);
    expect(g.playerTwo.zone(hawk)).toBe(conquer ? "oblivion" : "deck");
    expect(g.state.deckOrder["player-two"]).toHaveLength(conquer ? 2 : 3);
    expect(g.state.deckOrder["player-one"]).toHaveLength(8);
  },
);
it("704.37d chooses Siege 4 over a Weapon's Siege 1, and Challenge restores a Clashground", () => {
  const g = Spec.fromFixture({
    definitions: stagedCardData,
    playerOne: { clash: [agile], oblivion: [ground], accessory: [wings], resource: [white] },
    playerTwo: { deck: [red, white, hawk, wings, soldier] },
  });
  g.playerOne.attach(wings, agile);
  const id = g.playerOne.at(agile, "clash").instanceId;
  expect(keywordValue(g.state, id, "siege")).toBe(4);
  expect(g.playerOne.atk(agile)).toBe(5);
  g.playerOne.attack(agile, g.playerTwo.contender());
  g.clashToDamage();
  const next = roundTrip(g);
  triggers(next);
  expect(next.playerTwo.health()).toBe(21);
  expect(next.state.deckOrder["player-two"]).toHaveLength(1);
  expect(next.playerTwo.zone(soldier)).toBe("deck");
  expect(next.playerOne.zone(ground)).toBe("clashground");
});
it("Conquer engages a rival at attack declaration before it can obstruct", () => {
  const g = Spec.fromFixture({
    definitions: stagedCardData,
    playerOne: { clash: [agile], clashground: [ground] },
    playerTwo: { clash: [hawk] },
  });
  g.playerOne.attack(agile, g.playerTwo.contender());
  triggers(g);
  expect(g.playerTwo.at(hawk, "clash").ready).toBe(false);
});
it("Worthy Opponent gains Flight on play and keeps only Siege after turn change", () => {
  const g = Spec.fromFixture({
    definitions: stagedCardData,
    playerOne: { clash: [worthy], hand: [ground], resource: [red, red] },
  });
  const id = g.playerOne.at(worthy, "clash").instanceId;
  expect(keywordValue(g.state, id, "siege")).toBe(0);
  g.playerOne.play(ground);
  triggers(g);
  expect(effectiveKeywords(g.state, id)).toContain("flight");
  expect(keywordValue(g.state, id, "siege")).toBe(1);
  g.playerOne.endTurn();
  triggers(g);
  expect(effectiveKeywords(g.state, id)).not.toContain("flight");
  expect(keywordValue(g.state, id, "siege")).toBe(1);
});
it.each([true, false])("readies Valen on a rival's end step only with Conquer (%s)", (conquer) => {
  const g = Spec.fromFixture({
    definitions: stagedCardData,
    activePlayer: "player-two",
    playerOne: { clash: [{ card: valen, ready: false }], clashground: conquer ? [ground] : [] },
  });
  g.playerTwo.endTurn();
  triggers(g);
  expect(g.state.moveLog.some((entry) => entry.type === "effect.ready")).toBe(conquer);
});
it("Wings grants temporary Flight to the holder when the Portal activates", () => {
  const g = Spec.fromFixture({
    definitions: stagedCardData,
    playerOne: { clash: [soldier, worthy], accessory: [wings], resource: [white, red, red] },
  });
  g.playerOne.attach(wings, soldier);
  g.playerOne.activatePortal();
  triggers(g);
  expect(effectiveKeywords(g.state, g.playerOne.at(soldier, "clash").instanceId)).toContain(
    "flight",
  );
  expect(effectiveKeywords(g.state, g.playerOne.at(worthy, "clash").instanceId)).not.toContain(
    "flight",
  );
});
