import { expect, it } from "vite-plus/test";
import { action, clashCard, hawk } from "@tcg/alpha-clash-cards";
import { stagedCardData } from "@tcg/alpha-clash-cards/review";
import { Spec } from "../testing/index.ts";
import { effectiveKeywords, keywordValue } from "../index.ts";
import {
  staged,
  blue,
  black,
  white,
  red,
  green,
  roundTrip,
  spent,
  triggers,
  select,
  settle,
  resolve,
} from "./nexus-helpers.ts";

const world = staged(110),
  strike = staged(111),
  flight = staged(123),
  entity = staged(42),
  shield = staged(100),
  resonance = staged(63),
  close = staged(112),
  forming = staged(41);
const target = { type: "card", zones: ["clash"], cardTypes: ["clash"], chosen: true } as const;
const boost = action({
  id: "buff",
  name: "Boost",
  colors: ["red"],
  cost: { total: 1, pips: { red: 1 } },
  subtype: "basic",
  effects: [{ type: "modifyStats", target, attack: 1, duration: "endOfTurn" }],
});
const draw = clashCard({
  id: "trigger",
  name: "Targeted trigger",
  affiliation: "alpha",
  colors: [],
  cost: { total: 0 },
  attack: 1,
  defense: 3,
  abilities: [
    {
      kind: "triggered",
      text: "Target gets +1",
      trigger: { event: "enterPlay" },
      effects: boost.effects,
    },
  ],
});
const defs = [...stagedCardData, boost, draw];
it.each([1, 2])(
  "704.38 charges the highest Shroud once across overlapping grants (%s)",
  (extra) => {
    let g = Spec.fromFixture({
      definitions: defs,
      playerOne: {
        clashground: [world],
        hand: [boost],
        clash: [hawk, flight],
        resource: [blue, blue, red, ...Array(extra - 1).fill(white)],
      },
    });
    const id = g.playerOne.at(hawk, "clash").instanceId;
    g.playerOne.activate(flight, 0, hawk);
    triggers(g);
    expect(keywordValue(g.state, id, "shroud")).toBe(2);
    expect(spent(g)).toHaveLength(2);
    expect(g.playerOne.playFail(boost, hawk)).toContain("enough");
    expect(spent(g)).toHaveLength(2);
    g = roundTrip(g);
    expect(keywordValue(g.state, id, "shroud")).toBe(2);
  },
);
it("704.38 applies to friendly effects, never to the card's attack declaration", () => {
  const g = Spec.fromFixture({
    definitions: defs,
    playerOne: {
      clashground: [world],
      clash: [hawk],
      hand: [boost],
      accessory: [shield],
      resource: [white, red, green],
    },
  });
  g.playerOne.attach(shield, hawk);
  expect(keywordValue(g.state, g.playerOne.at(hawk, "clash").instanceId, "shroud")).toBe(1);
  g.playerOne.play(boost, hawk);
  triggers(g);
  expect(spent(g)).toHaveLength(3);
  g.playerOne.attack(hawk, g.playerTwo.contender());
  g.clashToDamage();
});
it.each([0, 2])("704.38 reserves a trigger's Shroud when declaring the target (%s)", (left) => {
  const g = Spec.fromFixture({
    definitions: defs,
    playerOne: {
      clashground: [world],
      clash: [hawk, flight],
      hand: [draw],
      resource: [blue, blue, ...Array(left).fill(green)],
    },
  });
  const id = g.playerOne.at(hawk, "clash").instanceId;
  g.playerOne.activate(flight, 0, hawk);
  triggers(g);
  g.playerOne.play(draw);
  settle(g);
  const p = g.state.pendingChoices[0];
  expect(p?.kind).toBe("target");
  expect(p?.kind === "target" && p.candidates.includes(id)).toBe(left === 2);
  resolve(g, left ? id : g.playerOne.at(draw, "clash").instanceId);
  triggers(g);
  expect(spent(g)).toHaveLength(2 + left);
});
it("110 grants the free attachment without triggering a Graft payment refund", () => {
  const g = Spec.fromFixture({
    definitions: defs,
    playerOne: {
      hand: [world],
      clash: [flight, entity],
      resource: [blue, blue, blue, blue, blue, blue],
    },
  });
  g.playerOne.play(world);
  settle(g);
  select(g, "Attach");
  select(g, entity.name);
  triggers(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(spent(g)).toHaveLength(3);
  const id = g.playerOne.at(entity, "clash").instanceId;
  expect(keywordValue(g.state, id, "shroud")).toBe(2);
});
it("110 detaches an existing Graft and restores an engaged Clash card", () => {
  const g = Spec.fromFixture({
    definitions: defs,
    playerOne: { hand: [world], clash: [flight, hawk], resource: [blue, blue, blue, blue, blue] },
  });
  g.playerOne.activate(flight, 0, hawk);
  triggers(g);
  const id = g.playerOne.at(hawk, "clash").instanceId;
  g.playerOne.play(world);
  settle(g);
  select(g, "Detach");
  select(g, flight.name);
  triggers(g);
  expect(keywordValue(g.state, id, "shroud")).toBe(0);
  expect(g.playerOne.at(flight, "clash").attachedTo).toBeUndefined();
  expect(g.playerOne.ready(flight)).toBe(false);
});
it("110 engages in Counter - Play and attaches a cheap Weapon without paying its attach cost", () => {
  const g = Spec.fromFixture({
    definitions: defs,
    playerOne: { hand: [close], resource: [blue] },
    playerTwo: { clash: [hawk], clashground: [world], accessory: [shield] },
  });
  g.playerOne.play(close);
  g.playerTwo.activate(world, 3, hawk);
  settle(g);
  select(g, shield.name);
  triggers(g);
  expect(g.playerTwo.ready(world)).toBe(false);
  expect(g.playerTwo.at(shield, "clash").attachedTo).toBe(g.playerTwo.at(hawk, "clash").instanceId);
});
it.each(["attack", "play"])(
  "63 responds to %s, shares a non-Resonance keyword and pays Shroud",
  (window) => {
    const g = Spec.fromFixture({
      definitions: defs,
      playerOne: { hand: [close], clash: [hawk], resource: [blue] },
      playerTwo: {
        clashground: [world],
        accessory: [{ card: resonance, faceDown: true, setOnTurn: 1 }, shield],
        clash: [forming, entity],
        resource: [green, green, blue, white],
      },
    });
    g.playerTwo.turn();
    g.playerTwo.attach(shield, forming);
    triggers(g);
    g.playerOne.turn();
    expect(keywordValue(g.state, g.playerTwo.at(forming, "clash").instanceId, "shroud")).toBe(1);
    if (window === "attack") g.playerOne.attack(hawk, g.playerTwo.contender());
    else g.playerOne.play(close);
    g.playerTwo.respond(resonance, forming);
    triggers(g);
    expect(
      Object.values(g.state.cards).filter(
        (card) => card.controller === "player-two" && card.zone === "resource" && !card.ready,
      ),
    ).toHaveLength(4);
    const peer = g.playerTwo.at(entity, "clash").instanceId;
    expect(effectiveKeywords(g.state, peer)).not.toContain("resonance");
    expect(keywordValue(g.state, peer, "merge")).toBe(4);
  },
);
it.each(["accept", "decline", "no Graft"])(
  "111 checks X and buffs only the correct card, %s",
  (mode) => {
    const source = mode === "no Graft" ? entity : flight;
    const g = Spec.fromFixture({
      definitions: defs,
      playerOne: {
        hand: [strike],
        clash: [hawk],
        oblivion: [source],
        resource: [red, white, blue],
      },
    });
    const revived = g.playerOne.at(source, "oblivion");
    const before = g.playerOne.atk(hawk);
    g.playerOne.attack(hawk, g.playerTwo.contender());
    g.playerTwo.passRound();
    g.playerTwo.obstruct([]);
    expect(
      g.fail({
        type: "playCard",
        playerId: "player-one",
        cardId: g.playerOne.hand(strike).instanceId,
        targetId: revived.instanceId,
        xValue: 1,
      }),
    ).toContain("legal");
    expect(spent(g)).toHaveLength(0);
    g.playerOne.play(strike, revived, mode === "no Graft" ? 3 : 2);
    settle(g);
    if (mode !== "no Graft") select(g, mode === "accept" ? hawk.name : "Decline");
    triggers(g);
    expect(g.playerOne.zone(source)).toBe("clash");
    expect(g.playerOne.atk(hawk)).toBe(before + Number(mode === "accept"));
    if (mode === "no Graft") expect(g.playerOne.atk(entity)).toBe(3);
    if (mode === "accept")
      expect(g.playerOne.at(source, "clash").attachedTo).toBe(
        g.playerOne.at(hawk, "clash").instanceId,
      );
    if (mode === "decline") expect(g.playerOne.atk(flight)).toBe(2);
  },
);

it("704.38 charges Shroud on Graft in addition to the colored activation price", () => {
  const g = Spec.fromFixture({
    definitions: defs,
    playerOne: {
      clashground: [world],
      clash: [forming, flight, staged(39)],
      resource: [blue, green, blue, blue, red, green],
    },
  });
  g.playerOne.activate(staged(39), 0, forming);
  triggers(g);
  const id = g.playerOne.at(forming, "clash").instanceId;
  expect(keywordValue(g.state, id, "shroud")).toBe(2);
  expect(spent(g)).toHaveLength(2);
  g.playerOne.activate(flight, 0, forming);
  triggers(g);
  expect(spent(g)).toHaveLength(6);
  expect(g.playerOne.at(flight, "clash").attachedTo).toBe(id);
});
