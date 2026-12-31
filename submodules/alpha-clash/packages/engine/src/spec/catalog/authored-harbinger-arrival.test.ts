import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcContenderCard } from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const arrival = getCard("ac-ac6-036");
const black: AcActionCard = {
  id: "arrival-black",
  name: "Black",
  cardType: "action",
  subtype: "basic",
  colors: ["black"],
  cost: { total: 0 },
  effects: [],
};
const hero: AcContenderCard = {
  id: "arrival-hero",
  name: "Neutral",
  cardType: "contender",
  colors: [],
  health: 30,
  attack: 1,
  defense: 2,
};
const engage: AcActionCard = {
  ...black,
  id: "arrival-engage",
  effects: [{ type: "engage", target: { type: "contender", controller: "friendly" } }],
};
const barrier: AcActionCard = {
  ...black,
  id: "arrival-barrier",
  effects: [
    {
      type: "preventNextDamage",
      target: { type: "contender", controller: "friendly" },
      amount: 10,
      damageType: "any",
      duration: "endOfTurn",
    },
  ],
};
const negate: AcActionCard = {
  ...black,
  id: "arrival-negate",
  subtype: "quick",
  counterTags: ["counter-play"],
  effects: [{ type: "negate" }],
};
const observer: AcContenderCard = {
  ...hero,
  id: "arrival-observer",
  abilities: [
    {
      kind: "triggered",
      text: "Observe health loss",
      trigger: { event: "contenderLostHealth" },
      effects: [{ type: "draw", controller: "friendly", amount: 1 }],
    },
  ],
};
function fixture(health = 30, contender = hero, resources = [black, black]) {
  return Spec.fromFixture({
    definitions: [black, hero, contender, engage, barrier, negate, ...resources],
    playerOne: {
      contender,
      health,
      hand: [arrival, engage, barrier],
      resource: resources,
      deck: [black, black],
    },
    playerTwo: { contender: hero, hand: [negate], deck: [black, black] },
  });
}
function settle(g: Spec) {
  while (
    g.state.responseWindow &&
    !g.state.pendingChoices.length &&
    g.state.phase.name !== "complete"
  )
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function engageHero(g: Spec) {
  g.playerOne.play(engage);
  settle(g);
  expect(g.playerOne.contender().ready).toBe(false);
}
function play(g: Spec) {
  g.playerOne.play(arrival);
  settle(g);
}
it("matches its two-black Basic Action and reprint", () => {
  expect(arrival).toMatchObject({
    cardType: "action",
    subtype: "basic",
    cost: { total: 2, pips: { black: 2 } },
  });
  expect(arrival.text).toContain("Your Contender loses three health, then ready it.");
  expect(getCard("ac-vtd1-015-p-black").id).toBe(arrival.id);
});
it("loses three health then readies an engaged neutral Contender", () => {
  const g = fixture();
  engageHero(g);
  const start = g.state.moveLog.length;
  play(g);
  expect(g.playerOne.health()).toBe(27);
  expect(g.playerTwo.health()).toBe(30);
  expect(g.playerOne.contender().ready).toBe(true);
  expect(g.state.healthLostThisTurn["player-one"]).toBe(3);
  const log = g.state.moveLog.slice(start);
  expect(log.findIndex((e) => e.type === "effect.health")).toBeLessThan(
    log.findIndex((e) => e.type === "effect.ready"),
  );
  expect(g.playerOne.at(arrival, "oblivion")).toBeDefined();
});
it("still loses health if the Contender is already ready", () => {
  const g = fixture();
  play(g);
  expect(g.playerOne.health()).toBe(27);
  expect(g.playerOne.contender().ready).toBe(true);
});
it("does not lose health or ready before its Standby resolution", () => {
  const g = fixture();
  engageHero(g);
  g.playerOne.play(arrival);
  expect(g.playerOne.health()).toBe(30);
  expect(g.playerOne.contender().ready).toBe(false);
  expect(g.playerOne.at(black, "resource").ready).toBe(false);
  settle(g);
  expect(g.playerOne.contender().ready).toBe(true);
});
it("negation prevents both instructions", () => {
  const g = fixture();
  engageHero(g);
  g.playerOne.play(arrival);
  g.playerTwo.respond(negate);
  settle(g);
  expect(g.playerOne.health()).toBe(30);
  expect(g.playerOne.contender().ready).toBe(false);
});
it("damage prevention does not prevent the health loss", () => {
  const g = fixture();
  engageHero(g);
  g.playerOne.play(barrier);
  settle(g);
  play(g);
  expect(g.playerOne.health()).toBe(27);
  expect(g.playerOne.contender().ready).toBe(true);
});
it.each([1, 2, 3])("finishes readying before state-based loss from health %s", (health) => {
  const g = fixture(health);
  engageHero(g);
  play(g);
  expect(g.playerOne.health()).toBe(health - 3);
  expect(g.playerOne.contender().ready).toBe(true);
  expect(g.state.phase.name).toBe("complete");
});
it("health four survives with one and a ready Contender", () => {
  const g = fixture(4);
  engageHero(g);
  play(g);
  expect(g.playerOne.health()).toBe(1);
  expect(g.state.phase.name).not.toBe("complete");
  expect(g.playerOne.contender().ready).toBe(true);
});
it("triggers health-loss observers rather than requiring damage", () => {
  const g = fixture(30, observer);
  engageHero(g);
  play(g);
  expect(g.playerOne.health()).toBe(27);
  expect(g.state.deckOrder["player-one"]).toHaveLength(1);
  expect(g.playerOne.contender().ready).toBe(true);
});
it("saved Standby retains the health-loss and ready sequence", () => {
  const g = fixture();
  engageHero(g);
  g.playerOne.play(arrival);
  const saved = Spec.fromState(structuredClone(g.state));
  settle(saved);
  expect(saved.playerOne.health()).toBe(27);
  expect(saved.playerOne.contender().ready).toBe(true);
});
it.each([1, 0])(
  "rejects insufficient resources %s before changing health or readiness",
  (count) => {
    const g = fixture(
      30,
      hero,
      Array.from({ length: count }, () => black),
    );
    engageHero(g);
    const before = structuredClone(g.state);
    g.playerOne.playFail(arrival);
    expect(g.state).toEqual(before);
  },
);
it("rejects two colorless resources for its black pips", () => {
  const colorless = { ...black, id: "arrival-colorless", colors: [] };
  const g = fixture(30, hero, [colorless, colorless]);
  const before = structuredClone(g.state);
  g.playerOne.playFail(arrival);
  expect(g.state).toEqual(before);
});
