import { green } from "./nexus-helpers.ts";
import { expect, it } from "vite-plus/test";
import { action, clashCard, getCard } from "@tcg/alpha-clash-cards";
import type { AcClashCard } from "@tcg/alpha-clash-types";
import { Spec } from "../testing/index.ts";
const orbit = getCard("ac-ac2-025"),
  passage = getCard("ac-ac3-003"),
  amazon = getCard("ac-ac1-025");
const black = getCard("ac-ac4-008"),
  white = getCard("ac-ac1-051");
const body = clashCard({
  id: "ground-body",
  name: "Discarded body",
  affiliation: "discarded",
  colors: [],
  cost: { total: 2 },
  attack: 3,
  defense: 4,
});
const alpha = clashCard({ ...body, id: "ground-alpha", name: "Alpha body", affiliation: "alpha" });
const expensive = clashCard({
  ...body,
  id: "ground-expensive",
  name: "Expensive body",
  affiliation: "discarded",
  cost: { total: 3 },
});
const blocked: AcClashCard = {
  ...body,
  id: "ground-blocked",
  name: "Blocked body",
  cannotPutIntoPlay: true,
};
const guarded = clashCard({
  ...body,
  id: "ground-guarded",
  name: "Guarded body",
  affiliation: "discarded",
  keywords: ["safeguard"],
});
const fragile = clashCard({
  ...body,
  id: "ground-fragile",
  name: "Fragile body",
  affiliation: "discarded",
  defense: 1,
});
const definitions = [body, alpha, expensive, blocked, guarded, fragile];
function settle(g: Spec) {
  for (let i = 0; i < 60 && g.state.responseWindow && !g.state.pendingChoices.length; i++)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function answer(g: Spec, id: string) {
  const c = g.state.pendingChoices[0];
  if (!c) throw Error("Expected choice");
  g.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId: id });
  settle(g);
}
function ready(g: Spec, seat: "player-one" | "player-two") {
  return Object.values(g.state.cards).filter(
    (c) => c.controller === seat && c.zone === "resource" && c.ready,
  ).length;
}
it.each(["player-one", "player-two"] as const)(
  "Low Earth Orbit reduces %s's Portal cost",
  (seat) => {
    const g = Spec.fromFixture({
      activePlayer: seat,
      playerOne: { clashground: [orbit], resource: [white] },
      playerTwo: { resource: [white] },
    });
    g.asPlayer(seat).activatePortal();
    expect(g.state.portalOpen).toBe(true);
    expect(ready(g, seat)).toBe(0);
  },
);
it("both players' Low Earth Orbits stack to permit a free Portal toggle in either direction", () => {
  const g = Spec.fromFixture({
    playerOne: { clashground: [orbit] },
    playerTwo: { clashground: [orbit] },
  });
  g.playerOne.activatePortal();
  expect(g.state.portalOpen).toBe(true);
  g.playerOne.activatePortal();
  expect(g.state.portalOpen).toBe(false);
});
it.each(["player-one", "player-two"] as const)(
  "Passageway taxes only its opponent's standard activation: %s",
  (seat) => {
    const count = seat === "player-one" ? 2 : 3;
    const g = Spec.fromFixture({
      activePlayer: seat,
      playerOne: { clashground: [passage], resource: [black, black, black] },
      playerTwo: { resource: [black, black, black] },
    });
    g.asPlayer(seat).activatePortal();
    expect(g.state.portalOpen).toBe(true);
    expect(ready(g, seat)).toBe(3 - count);
  },
);
it("an opposing Passageway tax and Low Earth Orbit reduction both apply to either player's activation", () => {
  for (const seat of ["player-one", "player-two"] as const) {
    const count = seat === "player-one" ? 2 : 1;
    const g = Spec.fromFixture({
      activePlayer: seat,
      playerOne: { clashground: [orbit], resource: [black, black] },
      playerTwo: { clashground: [passage], resource: [black, black] },
    });
    g.asPlayer(seat).activatePortal();
    expect(ready(g, seat)).toBe(2 - count);
  }
});
it("insufficient taxed Portal payment fails without spending resources", () => {
  const g = Spec.fromFixture({
    activePlayer: "player-two",
    playerOne: { clashground: [passage] },
    playerTwo: { resource: [black, black] },
  });
  const before = structuredClone(g.state);
  expect(g.fail({ type: "activatePortal", playerId: "player-two" })).toContain("resource");
  expect(g.state).toEqual(before);
});
it.each([false, true])(
  "Passageway's Enter activation is free and toggles an initially %s Portal despite an opposing tax",
  (open) => {
    const g = Spec.fromFixture({
      portalOpen: open,
      playerOne: { hand: [passage], resource: [black, black] },
      playerTwo: { clashground: [passage] },
    });
    g.playerOne.play(passage);
    settle(g);
    expect(ready(g, "player-one")).toBe(0);
    const saved = Spec.fromState(JSON.parse(JSON.stringify(g.state)));
    answer(saved, "yes");
    expect(saved.state.portalOpen).toBe(!open);
    expect(ready(saved, "player-one")).toBe(0);
  },
);
it("Passageway Enter activation may be declined", () => {
  const g = Spec.fromFixture({ playerOne: { hand: [passage], resource: [black, black] } });
  g.playerOne.play(passage);
  settle(g);
  answer(g, "no");
  expect(g.state.portalOpen).toBe(false);
});
it("Orbit declares its Enter target before resolution, rejects Safeguard, and expires at turn end", () => {
  const g = Spec.fromFixture({
    definitions,
    portalOpen: true,
    playerOne: { hand: [orbit], resource: [green] },
    playerTwo: { clash: [body, body, guarded] },
  });
  const ids = g.playerTwo.instances(body).map((c) => c.instanceId);
  g.playerOne.play(orbit);
  settle(g);
  const choice = g.state.pendingChoices[0];
  if (choice?.kind !== "target") throw Error("Expected target");
  expect(choice.triggerTarget).toBeDefined();
  expect(choice.candidates).toEqual(expect.arrayContaining(ids));
  expect(choice.candidates).not.toContain(g.playerTwo.at(guarded, "clash").instanceId);
  const before = structuredClone(g.state);
  expect(
    g.fail({
      type: "resolveChoice",
      playerId: choice.playerId,
      choiceId: choice.id,
      optionId: g.playerTwo.at(guarded, "clash").instanceId,
    }),
  ).toBeTruthy();
  expect(g.state).toEqual(before);
  answer(g, ids[1]);
  expect(g.playerTwo.atk(g.state.cards[ids[0]])).toBe(3);
  expect(g.playerTwo.atk(g.state.cards[ids[1]])).toBe(2);
  expect(g.playerTwo.dfn(g.state.cards[ids[1]])).toBe(3);
  const saved = Spec.fromState(JSON.parse(JSON.stringify(g.state)));
  saved.playerOne.endTurn();
  settle(saved);
  expect(saved.playerTwo.atk(saved.state.cards[ids[1]])).toBe(3);
  expect(saved.playerTwo.dfn(saved.state.cards[ids[1]])).toBe(4);
});
it.each([false, true])(
  "Orbit has no Enter target prompt when no eligible target exists (Portal %s)",
  (open) => {
    const g = Spec.fromFixture({
      definitions,
      portalOpen: open,
      playerOne: { hand: [orbit], resource: [green] },
      playerTwo: { clash: open ? [guarded] : [body] },
    });
    g.playerOne.play(orbit);
    settle(g);
    expect(g.state.pendingChoices).toHaveLength(0);
    expect(g.playerOne.zone(orbit)).toBe("clashground");
  },
);
it("Orbit's -1 defense defeats a one-defense Clash", () => {
  const g = Spec.fromFixture({
    definitions,
    portalOpen: true,
    playerOne: { hand: [orbit], resource: [green] },
    playerTwo: { clash: [fragile] },
  });
  const id = g.playerTwo.at(fragile, "clash").instanceId;
  g.playerOne.play(orbit);
  settle(g);
  answer(g, id);
  expect(g.state.cards[id].zone).toBe("oblivion");
});
it("Passageway recovers only its controller's Discarded Clash costing at most two and preserves the chosen instance through JSON", () => {
  const g = Spec.fromFixture({
    definitions,
    activePlayer: "player-two",
    portalOpen: true,
    playerOne: {
      clashground: [passage],
      oblivion: [body, body, alpha, expensive, white],
      hand: [body],
    },
    playerTwo: { oblivion: [body] },
  });
  const ids = g.playerOne
    .instances(body)
    .filter((c) => c.zone === "oblivion")
    .map((c) => c.instanceId);
  g.playerTwo.endTurn();
  settle(g);
  answer(g, "yes");
  const choice = g.state.pendingChoices[0];
  if (choice?.kind !== "target") throw Error(`Expected target, got ${choice?.kind}`);
  expect(choice.candidates).toEqual(ids);
  const saved = Spec.fromState(JSON.parse(JSON.stringify(g.state)));
  answer(saved, ids[1]);
  expect(saved.state.cards[ids[1]].zone).toBe("clash");
  expect(saved.state.cards[ids[1]].ready).toBe(true);
  expect(saved.state.cards[ids[0]].zone).toBe("oblivion");
  expect(ready(saved, "player-one")).toBe(0);
});
it.each(["closed", "opponent", "decline"])("Passageway does not recover for %s", (reason) => {
  const g = Spec.fromFixture({
    definitions,
    activePlayer: reason === "opponent" ? "player-one" : "player-two",
    portalOpen: reason !== "closed",
    playerOne: { clashground: [passage], oblivion: [body] },
  });
  g.asPlayer(g.state.activePlayer).endTurn();
  settle(g);
  if (reason === "decline") answer(g, "no");
  expect(g.playerOne.zone(body)).toBe("oblivion");
  expect(g.state.pendingChoices).toHaveLength(0);
});
it("Passageway cannot put a prohibited Clash into play", () => {
  const g = Spec.fromFixture({
    definitions,
    activePlayer: "player-two",
    portalOpen: true,
    playerOne: { clashground: [passage], oblivion: [blocked] },
  });
  g.playerTwo.endTurn();
  settle(g);
  if (g.state.pendingChoices[0]?.kind === "option") answer(g, "yes");
  if (g.state.pendingChoices[0]?.kind === "target")
    answer(g, g.playerOne.at(blocked, "oblivion").instanceId);
  expect(g.playerOne.zone(blocked)).toBe("oblivion");
  expect(g.state.pendingChoices).toHaveLength(0);
});

it.each(["yes", "no"])("Amazon's Enter draw can be accepted or declined: %s", (decision) => {
  const g = Spec.fromFixture({
    playerOne: { hand: [amazon], resource: [orbit], deck: [white, black] },
  });
  g.playerOne.play(amazon);
  settle(g);
  answer(g, decision);
  expect(g.playerOne.handCount()).toBe(decision === "yes" ? 1 : 0);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerOne.zone(white)).toBe(decision === "yes" ? "hand" : "deck");
});
it.each(["player-one", "player-two"] as const)(
  "Amazon changes the draw step for %s, with a chosen discard after both draws",
  (seat) => {
    const g = Spec.fromFixture({
      activePlayer: seat === "player-one" ? "player-two" : "player-one",
      playerOne: { clashground: [amazon], deck: [white, black, orbit] },
      playerTwo: { deck: [white, black, orbit] },
    });
    g.asPlayer(g.state.activePlayer).endTurn();
    settle(g);
    expect(g.asPlayer(seat).handCount()).toBe(2);
    expect(g.state.drawnThisTurn[seat]).toBe(2);
    const discard = g.state.pendingChoices[0];
    if (discard?.kind !== "target") throw Error("Expected discard");
    expect(discard.playerId).toBe(seat);
    const discarded = g.asPlayer(seat).at(black, "hand").instanceId;
    const saved = Spec.fromState(JSON.parse(JSON.stringify(g.state)));
    answer(saved, discarded);
    expect(saved.state.cards[discarded].zone).toBe("oblivion");
    expect(saved.asPlayer(seat).handCount()).toBe(1);
    expect(saved.state.phase).toEqual({ name: "expansion", step: "resource" });
  },
);
it("Amazon does not modify an Action draw in the Primary Phase", () => {
  const draw = action({
    id: "ground-draw",
    name: "Draw one",
    colors: [],
    cost: { total: 0 },
    subtype: "basic",
    effects: [{ type: "draw", controller: "friendly", amount: 1 }],
  });
  const g = Spec.fromFixture({
    definitions: [draw],
    playerOne: { clashground: [amazon], hand: [draw], deck: [white, black] },
  });
  g.playerOne.play(draw);
  settle(g);
  expect(g.playerOne.handCount()).toBe(1);
  expect(g.playerOne.zone(black)).toBe("deck");
  expect(g.state.pendingChoices).toHaveLength(0);
});
it("two Amazons add two draws and two separate discards to the draw step", () => {
  const g = Spec.fromFixture({
    activePlayer: "player-two",
    playerOne: { clashground: [amazon], deck: [white, black, orbit, passage] },
    playerTwo: { clashground: [amazon] },
  });
  g.playerTwo.endTurn();
  settle(g);
  expect(g.playerOne.handCount()).toBe(3);
  expect(g.state.drawnThisTurn["player-one"]).toBe(3);
  answer(g, g.playerOne.at(black, "hand").instanceId);
  answer(g, g.playerOne.at(orbit, "hand").instanceId);
  expect(g.playerOne.handCount()).toBe(1);
  expect(g.playerOne.zone(white)).toBe("hand");
  expect(g.playerOne.zone(passage)).toBe("deck");
  expect(g.state.pendingChoices).toHaveLength(0);
});
it.each([orbit, amazon])("removing $name removes its continuous effect", (ground) => {
  const send = action({
    id: "ground-remove",
    name: "Remove ground",
    colors: [],
    cost: { total: 0 },
    subtype: "basic",
    effects: [
      {
        type: "sendToOblivion",
        target: { type: "card", cardTypes: ["clashground"], zones: ["clashground"], chosen: true },
      },
    ],
  });
  const g = Spec.fromFixture({
    definitions: [send],
    activePlayer: "player-two",
    playerOne: { clashground: [ground], deck: [white, black] },
    playerTwo: { hand: [send], resource: [white] },
  });
  g.playerTwo.playAndResolve(send, g.playerOne.at(ground, "clashground"));
  settle(g);
  if (ground === orbit) {
    const before = structuredClone(g.state);
    expect(g.fail({ type: "activatePortal", playerId: "player-two" })).toContain("resource");
    expect(g.state).toEqual(before);
  } else {
    g.playerTwo.endTurn();
    settle(g);
    expect(g.playerOne.handCount()).toBe(1);
    expect(g.state.pendingChoices).toHaveLength(0);
    expect(g.playerOne.zone(black)).toBe("deck");
  }
});
