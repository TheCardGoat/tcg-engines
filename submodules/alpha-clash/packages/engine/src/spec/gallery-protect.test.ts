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

const guard = gallery("ac5-073"),
  linn = gallery("ac5-105"),
  hunter = gallery("ac5-106"),
  rizlac = gallery("ac5-107"),
  swift = gallery("ac5-108");
const vest = getCard("ac-ac3-023");
const body = clashCard({
  id: "body",
  name: "Body",
  colors: ["red"],
  cost: { total: 1 },
  attack: 2,
  defense: 6,
  affiliation: "discarded",
});
const target = {
  type: "card",
  zones: ["clash"],
  controller: "opponent",
  cardTypes: ["clash"],
  chosen: true,
} as const;
const strike = action({
  id: "strike",
  name: "Strike",
  colors: ["white"],
  subtype: "basic",
  cost: { total: 0 },
  effects: [{ type: "dealDamage", amount: 1, damageType: "non-clash", target }],
});
const slay = action({ ...strike, id: "slay", name: "Slay", effects: [{ type: "defeat", target }] });
const definitions = [...stagedCardData, strike, slay, body];

it.each([false, true])(
  "AC5-073 offers engagement at damage time only once through a reload (accept %s)",
  (accept) => {
    let g = Spec.fromFixture({
      definitions,
      playerOne: { hand: [strike, strike] },
      playerTwo: { clash: [guard, body] },
    });
    g.playerOne.play(strike, body);
    g.playerTwo.activate(guard, 0, body);
    expect(g.playerTwo.ready(guard)).toBe(true);
    triggers(g);
    g = roundTrip(g);
    const c = g.state.pendingChoices[0];
    expect(c?.playerId).toBe("player-two");
    expect(c?.kind).toBe("option");
    expect(g.playerTwo.at(body, "clash").phaseDamage).toBe(0);
    resolve(g, accept ? "yes" : "no");
    triggers(g);
    expect(g.playerTwo.ready(guard)).toBe(!accept);
    expect(g.playerTwo.at(guard, "clash").phaseDamage).toBe(accept ? 1 : 0);
    expect(g.playerTwo.at(body, "clash").phaseDamage).toBe(accept ? 0 : 1);
    expect(g.playerOne.at(strike, "oblivion")).toBeDefined();
    g.playerOne.play(strike, body);
    triggers(g);
    expect(g.state.pendingChoices).toHaveLength(0);
    expect(g.playerTwo.at(body, "clash").phaseDamage).toBe(accept ? 1 : 2);
  },
);
it("AC5-073 cannot engage after leaving on resolution of a different play", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { hand: [slay, strike] },
    playerTwo: { clash: [guard, body] },
  });
  g.playerOne.play(slay, guard);
  g.playerTwo.activate(guard, 0, body);
  triggers(g);
  expect(g.playerTwo.zone(guard)).toBe("oblivion");
  g.playerOne.play(strike, body);
  triggers(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerTwo.at(body, "clash").phaseDamage).toBe(1);
});
it.each(["engage", "decline", "empty"])(
  "AC5-105 lets only the opponent prevent diminishing and still diminishes on Victory (%s)",
  (mode) => {
    const g = Spec.fromFixture({
      turnNumber: 3,
      definitions,
      playerOne: {
        contender: gallery("ac5-002"),
        hand: [linn],
        resource: [blue, blue, white, red],
      },
      playerTwo: {
        clash: [{ card: guard, ready: false }],
        resource: mode === "empty" ? [] : [green],
        deck: [red, green, white, blue, black],
      },
    });
    const before = g.state.deckOrder["player-two"].slice();
    g.playerOne.play(linn);
    triggers(g);
    if (mode !== "empty") {
      expect(g.state.pendingChoices[0]?.playerId).toBe("player-two");
      select(g, mode === "engage" ? green.name : "Done");
      triggers(g);
    }
    expect(effectiveKeywords(g.state, g.playerOne.at(linn, "clash").instanceId)).toContain(
      "flight",
    );
    expect(g.state.deckOrder["player-two"]).toEqual(before.slice(mode === "engage" ? 0 : 3));
    if (mode !== "empty") expect(g.playerTwo.at(green, "resource").ready).toBe(mode !== "engage");
    g.playerOne.endTurn();
    triggers(g);
    g.playerTwo.pass();
    g.playerTwo.attack(guard, g.playerOne.contender());
    g.clashToDamage();
    triggers(g);
    expect(g.playerTwo.at(guard, "clash").ready).toBe(false);
    g.playerTwo.endTurn();
    triggers(g);
    g.playerOne.pass();
    const first = g.state.deckOrder["player-two"][0];
    g.playerOne.attack(linn, guard);
    g.clashToDamage();
    triggers(g);
    expect(g.state.cards[first].zone).toBe("oblivion");
  },
);
it("AC5-106 gives a Bounty counter to an opposing Clash, including the last one in play", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { hand: [slay], clash: [body] },
    playerTwo: { clash: [hunter] },
  });
  expect(effectiveKeywords(g.state, g.playerTwo.at(hunter, "clash").instanceId)).toContain(
    "interception",
  );
  g.playerOne.play(slay, hunter);
  triggers(g);
  expect(g.playerOne.at(body, "clash").counters.bounty).toBe(1);
});
it.each([false, true])(
  "AC5-107 diverts a pending play targeting a friendly Discarded Clash (open %s)",
  (portalOpen) => {
    let g = Spec.fromFixture({
      definitions,
      turnNumber: 3,
      portalOpen,
      playerOne: { hand: [strike] },
      playerTwo: {
        accessory: [{ card: rizlac, faceDown: true }],
        resource: [blue, blue, blue],
        clash: [body],
      },
    });
    g.playerOne.play(strike, body);
    g.playerTwo.respond(rizlac);
    g = roundTrip(g);
    triggers(g);
    expect(
      g.playerTwo.instances(blue).filter((c) => c.zone === "resource" && c.ready),
    ).toHaveLength(portalOpen ? 1 : 0);
    expect(g.playerTwo.at(body, "clash").phaseDamage).toBe(0);
    expect(g.playerTwo.at(rizlac, "clash").phaseDamage).toBe(1);
  },
);
it("AC5-107 leaves an effect targeting a different affiliation intact", () => {
  const g = Spec.fromFixture({
    definitions,
    turnNumber: 3,
    playerOne: { hand: [strike] },
    playerTwo: {
      accessory: [{ card: rizlac, faceDown: true }],
      resource: [blue, blue, blue],
      clash: [guard],
    },
  });
  g.playerOne.play(strike, guard);
  g.playerTwo.respond(rizlac);
  triggers(g);
  expect(g.playerTwo.at(guard, "clash").phaseDamage).toBe(1);
  expect(g.playerTwo.at(rizlac, "clash").phaseDamage).toBe(0);
});
it.each([false, true])(
  "AC5-108 sends only a set card with the Portal open and the bonus ends with the turn (%s)",
  (portalOpen) => {
    const g = Spec.fromFixture({
      turnNumber: 3,
      definitions,
      portalOpen,
      playerTwo: { contender: gallery("ac5-002") },
      playerOne: { clash: [swift], accessory: [vest, { card: rizlac, faceDown: true }] },
    });
    g.playerOne.attack(swift, g.playerTwo.contender());
    triggers(g);
    if (portalOpen) {
      const c = g.state.pendingChoices[0];
      if (c?.kind !== "modal") throw Error("Missing set card");
      expect(c.options.map((o) => o.label)).not.toContain(vest.name);
      select(g, rizlac.name);
      triggers(g);
    }
    expect(g.playerOne.zone(rizlac)).toBe(portalOpen ? "oblivion" : "accessory");
    expect(g.playerOne.atk(swift)).toBe(portalOpen ? 5 : 3);
    g.clashToDamage();
    triggers(g);
    expect(g.playerOne.atk(swift)).toBe(portalOpen ? 5 : 3);
    expect(g.playerOne.at(swift, "clash")).toBeDefined();
    g.playerOne.endTurn();
    triggers(g);
    expect(g.playerOne.atk(swift)).toBe(3);
  },
);
