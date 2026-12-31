import { it, expect } from "vite-plus/test";
import { action, clashCard } from "@tcg/alpha-clash-cards";
import { stagedCardData } from "@tcg/alpha-clash-cards/review";
import { Spec } from "../testing/index.ts";
import { effectiveKeywords } from "../state.ts";
import {
  gallery,
  red,
  green,
  blue,
  white,
  black,
  triggers,
  roundTrip,
  select,
  resolve,
  spent,
} from "./nexus-helpers.ts";
const gearwin = gallery("ac7-140"),
  fragment = gallery("ac7-204");
const diminish = action({
  id: "mill",
  name: "Diminish",
  cost: { total: 0 },
  colors: [],
  subtype: "basic",
  effects: [{ type: "diminish", controller: "friendly", amount: 2 }],
});
const body = clashCard({
  id: "body",
  name: "Body",
  colors: [],
  cost: { total: 0 },
  affiliation: "rogue",
  attack: 2,
  defense: 4,
});
const discover = clashCard({
  ...body,
  id: "discover",
  name: "Discovery",
  affiliation: "rogue",
  abilities: [
    {
      kind: "triggered",
      text: "Discover. Draw one.",
      trigger: { event: "diminished" },
      effects: [{ type: "draw", controller: "friendly", amount: 1 }],
    },
  ],
});
const definitions = [...stagedCardData, diminish, body, discover];
it.each(["take", "decline", "above", "opponent"])(
  "AC7-140 can lose one health for one card from the first batch (%s)",
  (mode) => {
    const health = mode === "above" ? 21 : 20;
    let g = Spec.fromFixture({
      definitions,
      playerOne: {
        contender: mode === "opponent" ? undefined : gearwin,
        health,
        hand: [diminish, diminish],
        deck: [red, body, green, blue, white],
        oblivion: [black],
      },
      playerTwo: mode === "opponent" ? { contender: gearwin, health } : {},
    });
    g.playerOne.play(diminish);
    triggers(g);
    if (mode === "take" || mode === "decline") {
      g = roundTrip(g);
      resolve(g, mode === "take" ? "yes" : "no");
      triggers(g);
      if (mode === "take") {
        const p = g.state.pendingChoices[0];
        if (p?.kind !== "modal") throw Error("Expected batch choice");
        expect(p.options.map((o) => o.label).sort()).toEqual([body.name, red.name].sort());
        select(g, body.name);
        triggers(g);
        expect(g.playerOne.at(body, "hand")).toBeTruthy();
      }
    }
    g.playerOne.play(diminish);
    triggers(g);
    expect(g.state.pendingChoices).toHaveLength(0);
    expect(g.playerOne.health()).toBe(health - (mode === "take" ? 1 : 0));
    expect(g.playerOne.at(black, "oblivion")).toBeTruthy();
  },
);
it.each([0, 1, 2, 3])("AC7-204 engages and pays R. Count %i before activation", (count) => {
  let g = Spec.fromFixture({
    definitions,
    playerOne: {
      clash: [body],
      accessory: [{ card: fragment, counters: { counter: count } }],
      resource: [red, red],
      deck: [red, green, white, black, blue],
    },
    playerTwo: { clash: [body] },
  });
  const a = g.playerOne;
  expect(a.activateFail(fragment, 0, g.playerTwo.at(body, "clash"))).toBeTruthy();
  a.activate(fragment, 0, a.at(body, "clash"));
  triggers(g);
  g = roundTrip(g);
  expect(g.playerOne.ready(fragment)).toBe(false);
  expect(g.playerOne.activateFail(fragment, 0, g.playerOne.at(body, "clash"))).toBeTruthy();
  expect(spent(g)).toHaveLength(1);
  expect(g.playerOne.at(fragment, "accessory").counters.counter).toBe(count + 1);
  expect(g.state.diminishedThisTurn?.["player-one"]?.clash).toBe(count + 1);
  expect(g.playerOne.atk(body)).toBe(count >= 2 ? 4 : 3);
  expect(g.playerOne.dfn(body)).toBe(count >= 2 ? 6 : 5);
  expect(
    effectiveKeywords(g.state, g.playerOne.at(body, "clash").instanceId).includes("safeguard"),
  ).toBe(count >= 2);
  g.playerTwo.turn();
  expect(g.playerOne.dfn(body)).toBe(count >= 2 ? 6 : 5);
  g.playerOne.turn();
  expect(g.playerOne.dfn(body)).toBe(4);
});
it.each(["play", "decline", "wrong color", "opponent", "no discover"])(
  "AC7-204 may be played for RR after your Discover (%s)",
  (mode) => {
    const own = {
      oblivion: [fragment],
      resource: mode === "wrong color" ? [red, green] : [red, red],
    };
    const mill = {
      hand: [diminish],
      deck: [mode === "no discover" ? body : discover, white, blue, green],
    };
    let g = Spec.fromFixture({
      definitions,
      playerOne: mode === "opponent" ? mill : { ...own, ...mill },
      playerTwo: mode === "opponent" ? own : {},
    });
    const id = (mode === "opponent" ? g.playerTwo : g.playerOne).at(
      fragment,
      "oblivion",
    ).instanceId;
    g.playerOne.play(diminish);
    triggers(g);
    g = roundTrip(g);
    if (mode === "opponent" || mode === "no discover") {
      expect(g.state.pendingChoices).toHaveLength(0);
      return;
    }
    const p = g.state.pendingChoices[0];
    if (p?.kind !== "option" || !p.effectPlay) throw Error("Expected permission");
    expect(g.playerOne.at(blue, "hand")).toBeTruthy();
    if (mode === "wrong color")
      expect(
        g.fail({ type: "resolveChoice", playerId: p.playerId, choiceId: p.id, optionId: id }),
      ).toBeTruthy();
    resolve(g, mode === "play" ? id : "decline");
    triggers(g);
    expect(spent(g)).toHaveLength(mode === "play" ? 2 : 0);
    expect(g.state.cards[id].zone).toBe(mode === "play" ? "accessory" : "oblivion");
    expect(g.state.cards[id].counters.counter ?? 0).toBe(mode === "play" ? 1 : 0);
  },
);
it.each(["zero", "three", "discover", "inactive"])(
  "AC7-140 counts as a Trap and checks Discover for defense duration (%s)",
  (mode) => {
    let g = Spec.fromFixture({
      definitions,
      playerOne: { clash: [body] },
      playerTwo: {
        contender: gearwin,
        health: mode === "inactive" ? 13 : 12,
        deck: [mode === "discover" ? discover : blue, white, black, red, green],
      },
    });
    const a = g.playerOne,
      b = g.playerTwo;
    a.attack(body, b.contender());
    if (mode === "inactive") {
      expect(b.activateFail(b.contender(), 1)).toBeTruthy();
      return;
    }
    b.activate(b.contender(), 1);
    expect(g.state.responseWindow).toMatchObject({ kind: "counter-trap", openFor: "player-one" });
    expect(g.state.standby.at(-1)?.trapActivation).toBe(true);
    triggers(g);
    g = roundTrip(g);
    resolve(g, mode === "zero" ? "0" : "3");
    triggers(g);
    if (mode !== "zero") {
      resolve(g, "no");
      triggers(g);
    }
    expect(g.playerTwo.ready(g.playerTwo.contender())).toBe(false);
    expect(g.playerTwo.dfn(g.playerTwo.contender())).toBe(mode === "zero" ? 1 : 4);
    g.clashToDamage();
    triggers(g);
    expect(g.playerTwo.dfn(g.playerTwo.contender())).toBe(mode === "discover" ? 4 : 1);
  },
);
