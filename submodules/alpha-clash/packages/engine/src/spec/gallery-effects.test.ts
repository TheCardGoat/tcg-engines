import { expect, it } from "vite-plus/test";
import { getCard, action, clashCard } from "@tcg/alpha-clash-cards";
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
  resolve,
  select,
  roundTrip,
  triggers,
} from "./nexus-helpers.ts";

const khagan = gallery("ac5-047"),
  master = gallery("ac5-048"),
  pest = gallery("ac5-049"),
  sonoro = gallery("ac5-050"),
  slayer = gallery("ac5-067"),
  protector = gallery("ac5-068"),
  clarity = gallery("ac5-070");
const silver = getCard("ac-ac3-023"),
  club = getCard("ac-ac3-022"),
  ground = getCard("ac-ac5-004"),
  trap = gallery("ac5-018");
const idle = action({
  id: "idle",
  name: "Idle",
  colors: [],
  subtype: "basic",
  cost: { total: 0 },
  effects: [],
});
const sweep = action({
  ...idle,
  id: "sweep",
  name: "Sweep",
  effects: [
    { type: "sendToOblivion", target: { type: "card", zones: ["accessory"], chosen: true } },
  ],
});
const slay = action({
  ...idle,
  id: "slay",
  name: "Slay",
  effects: [
    {
      type: "defeat",
      target: { type: "card", zones: ["clash"], cardTypes: ["clash"], chosen: true },
    },
  ],
});
const wake = action({
  ...idle,
  id: "wake",
  name: "Wake",
  effects: [
    {
      type: "ready",
      target: { type: "card", zones: ["clash"], cardTypes: ["clash"], chosen: true },
    },
  ],
});
const buff = action({
  ...idle,
  id: "boost",
  name: "Boost",
  subtype: "clash-buff",
  effects: [
    {
      type: "modifyStats",
      target: { type: "card", zones: ["clash"], cardTypes: ["clash"], chosen: true },
      attack: 2,
      duration: "endOfClash",
    },
  ],
});
const body = clashCard({
  id: "body",
  name: "Body",
  colors: ["green"],
  cost: { total: 1 },
  attack: 2,
  defense: 3,
  affiliation: "alpha",
});
const definitions = [...stagedCardData, idle, sweep, slay, wake, buff, body];
it("AC5-047 recovers only a Contender Weapon sent this turn via Counter - Play", () => {
  let g = Spec.fromFixture({
    definitions,
    playerOne: { hand: [sweep, idle] },
    playerTwo: { clash: [khagan], accessory: [silver], oblivion: [club] },
  });
  g.playerOne.play(sweep, silver);
  triggers(g);
  g = roundTrip(g);
  g.playerOne.play(idle);
  g.playerTwo.activate(khagan, 0);
  triggers(g);
  const c = g.state.pendingChoices[0];
  if (c?.kind === "modal") {
    expect(c.options.map((o) => o.label)).not.toContain(club.name);
    select(g, silver.name);
    triggers(g);
  }
  expect(g.playerTwo.zone(khagan)).toBe("oblivion");
  expect(g.playerTwo.zone(silver)).toBe("hand");
  expect(g.playerTwo.zone(club)).toBe("oblivion");
});
it("AC5-048 counts each friendly Pestilence but the Toxic effect skips Clash cards and opponents", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: {
      clash: [pest],
      hand: [master],
      resource: [green, green, red, white, blue],
      accessory: [silver],
      clashground: [ground],
    },
    playerTwo: { clash: [pest], accessory: [club] },
  });
  g.playerOne.play(master);
  triggers(g);
  expect(g.playerOne.at(silver, "accessory").counters.toxic).toBe(2);
  expect(g.playerOne.at(ground, "clashground").counters.toxic).toBe(2);
  expect(g.playerOne.contender().counters.toxic).toBe(2);
  expect(g.playerOne.at(pest, "clash").counters.toxic).toBeUndefined();
  expect(g.playerTwo.at(club, "accessory").counters.toxic).toBeUndefined();
});
it.each([false, true])(
  "AC5-049 may engage for an opposing defeat only with an open Portal (%s)",
  (portalOpen) => {
    const g = Spec.fromFixture({
      definitions,
      portalOpen,
      playerOne: { clash: [pest], hand: [slay] },
      playerTwo: { clash: [body], accessory: [silver] },
    });
    g.playerOne.play(slay, body);
    triggers(g);
    if (portalOpen) {
      resolve(g, "yes");
      triggers(g);
    }
    expect(g.playerOne.ready(pest)).toBe(!portalOpen);
    expect(g.playerTwo.zone(silver)).toBe(portalOpen ? "oblivion" : "accessory");
  },
);
it("AC5-049 counts itself before leaving after its Defeat trigger (303.5) and the loss expires when the turn ends", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { clash: [pest, master], hand: [slay] },
    playerTwo: { clash: [body] },
  });
  const target = g.playerTwo.at(body, "clash").instanceId;
  g.playerOne.play(slay, pest);
  while (g.state.responseWindow && !g.state.pendingChoices.length)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
  resolve(g, target);
  triggers(g);
  expect([g.playerTwo.atk(body), g.playerTwo.dfn(body)]).toEqual([0, 1]);
  expect(g.playerOne.at(pest, "oblivion")).toBeDefined();
  g.playerOne.endTurn();
  triggers(g);
  expect(g.playerTwo.dfn(body)).toBe(3);
});
it("AC5-050 ignores self, already-ready objects and opposing effects and counts a real change once", () => {
  let g = Spec.fromFixture({
    definitions,
    playerOne: {
      clash: [
        { card: sonoro, ready: false },
        { card: body, ready: false },
        red,
        { card: blue, ready: false },
      ],
      hand: [wake, wake, wake, wake],
    },
    playerTwo: { hand: [wake], clash: [{ card: green, ready: false }] },
  });
  for (const c of [sonoro, red]) {
    g.playerOne.play(wake, c);
    triggers(g);
    expect(g.playerOne.atk(sonoro)).toBe(3);
  }
  for (const c of [body, blue]) {
    g.playerOne.play(wake, c);
    triggers(g);
    g = roundTrip(g);
    expect([g.playerOne.atk(sonoro), g.playerOne.dfn(sonoro)]).toEqual([4, 3]);
  }
  g.playerOne.endTurn();
  triggers(g);
  g.playerTwo.pass();
  g.playerTwo.play(wake, green);
  triggers(g);
  expect(g.playerOne.atk(sonoro)).toBe(3);
});
it.each([false, true])(
  "AC5-067 only gets its bonus after a successful Portal activation (locked %s)",
  (locked) => {
    const g = Spec.fromFixture({
      definitions,
      portalOpen: true,
      playerOne: { hand: [slayer], resource: [white, white, red, green, black] },
      playerTwo: {
        clash: locked ? [gallery("ac5-017"), gallery("ac5-010"), gallery("ac5-016")] : [],
      },
    });
    g.playerOne.play(slayer);
    triggers(g);
    if (!locked) {
      resolve(g, "yes");
      triggers(g);
    }
    expect(g.state.pendingChoices).toHaveLength(0);
    expect(g.state.portalOpen).toBe(locked);
    // The opposing Edwards still grants Earth cards one defense when locked.
    expect([g.playerOne.atk(slayer), g.playerOne.dfn(slayer)]).toEqual(locked ? [4, 6] : [5, 6]);
    g.playerOne.endTurn();
    triggers(g);
    expect(g.playerOne.atk(slayer)).toBe(4);
    expect(g.playerOne.dfn(slayer)).toBe(locked ? 6 : 5);
  },
);
it("AC5-068 counts only opposing set cards, gains Safeguard and rejects only friendly Clash Buffs", () => {
  const g = Spec.fromFixture({
    definitions,
    turnNumber: 3,
    portalOpen: true,
    playerOne: {
      clash: [{ card: protector, ready: false }],
      hand: [wake, buff],
      accessory: [{ card: trap, faceDown: true }],
    },
    playerTwo: {
      accessory: [silver, { card: trap, faceDown: true }, { card: trap, faceDown: true }],
    },
  });
  const id = g.playerOne.at(protector, "clash").instanceId;
  expect(effectiveKeywords(g.state, id)).toContain("safeguard");
  expect(g.playerOne.atk(protector)).toBe(3);
  g.playerOne.play(wake, protector);
  triggers(g);
  expect(g.playerOne.ready(protector)).toBe(true);
  g.playerOne.attack(protector, g.playerTwo.contender());
  g.playerTwo.passRound();
  g.playerTwo.obstruct([]);
  triggers(g);
  expect(g.playerOne.playFail(buff, protector)).toMatch(/target/);
});
it("AC5-070 permits looking at the chosen opponent's top card and privately placing it on the bottom", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { hand: [clarity], resource: [white], deck: [blue, red] },
    playerTwo: { deck: [green, black] },
  });
  const first = g.state.deckOrder["player-one"].slice(),
    [a, b] = g.state.deckOrder["player-two"];
  g.playerOne.play(clarity);
  while (g.state.responseWindow && !g.state.pendingChoices.length)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
  resolve(g, "player-two");
  triggers(g);
  resolve(g, "yes");
  triggers(g);
  const choice = g.state.pendingChoices[0];
  expect(choice.playerId).toBe("player-one");
  g.run({
    type: "resolveChoice",
    playerId: "player-one",
    choiceId: choice.id,
    deckOrder: { top: [], bottom: [a] },
  });
  triggers(g);
  expect(g.state.deckOrder["player-two"]).toEqual([b, a]);
  expect(g.state.deckOrder["player-one"]).toEqual(first);
  expect(g.state.moveLog.filter((e) => e.type === "effect.reveal")).toHaveLength(0);
});
