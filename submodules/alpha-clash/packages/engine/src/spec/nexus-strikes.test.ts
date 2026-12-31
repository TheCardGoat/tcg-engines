import { expect, it } from "vite-plus/test";
import { hawk, action, clashCard } from "@tcg/alpha-clash-cards";
import { stagedCardData } from "@tcg/alpha-clash-cards/review";
import { Spec } from "../testing/index.ts";
import { effectiveKeywords } from "../index.ts";
import {
  staged,
  white,
  blue,
  black,
  triggers,
  resolve,
  settle,
  roundTrip,
} from "./nexus-helpers.ts";
const purge = staged(103),
  strike = staged(104),
  save = staged(105),
  mend = staged(106),
  wings = staged(100),
  defender = staged(81),
  empower = staged(32);
const strong = clashCard({
  id: "strong",
  name: "Strong",
  colors: [],
  affiliation: "alpha",
  attack: 6,
  defense: 10,
  cost: { total: 1 },
});
const weak = clashCard({
  ...strong,
  id: "weak",
  name: "Weak",
  attack: 1,
  defense: 1,
  affiliation: "alpha",
});
const spare = action({
  id: "spare",
  name: "Spare",
  colors: [],
  cost: { total: 0 },
  subtype: "basic",
  effects: [],
});
const definitions = [...stagedCardData, weak, strong, spare];

it("103 sends the Weapon, respects 311.5 for Empowerments and suppresses only the host", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: {
      clash: [hawk, defender],
      accessory: [wings],
      hand: [purge, empower],
      resource: [black, white, white, white],
    },
  });
  const id = g.playerOne.at(hawk, "clash").instanceId;
  g.playerOne.attach(wings, hawk);
  g.playerOne.play(empower, hawk);
  triggers(g);
  g.playerOne.play(purge, hawk);
  triggers(g);
  expect(g.playerOne.zone(hawk)).toBe("clash");
  expect(g.playerOne.zone(wings)).toBe("oblivion");
  expect(g.playerOne.at(empower, "clash").attachedTo).toBe(id);
  expect(effectiveKeywords(g.state, id)).toEqual([]);
  expect(effectiveKeywords(g.state, g.playerOne.at(defender, "clash").instanceId)).toContain(
    "interception",
  );
  g.playerOne.endTurn();
  triggers(g);
  expect(effectiveKeywords(g.state, id)).toContain("flight");
});
it.each([true, false])(
  "104 grants a Challenge discard through the next clash only, revealing if unable (%s)",
  (canDiscard) => {
    let g = Spec.fromFixture({
      definitions,
      playerOne: { clash: [strong], accessory: [wings], hand: [strike], resource: [white, white] },
      playerTwo: { hand: canDiscard ? [weak, spare] : [spare] },
    });
    expect(g.playerOne.playFail(strike, strong)).toBeTruthy();
    g.playerOne.attach(wings, strong);
    g.playerOne.play(strike, strong);
    triggers(g);
    g = roundTrip(g);
    expect(g.playerOne.atk(strong)).toBe(9);
    expect(g.playerOne.dfn(strong)).toBe(11);
    g.playerOne.attack(strong, g.playerTwo.contender());
    g.clashToDamage();
    triggers(g);
    const p = g.state.pendingChoices[0];
    if (p) {
      expect(p.playerId).toBe("player-two");
      resolve(g, g.playerTwo.at(weak, "hand").instanceId);
      triggers(g);
    }
    if (canDiscard) expect(g.playerTwo.zone(weak)).toBe("oblivion");
    expect(g.playerTwo.zone(spare)).toBe("hand");
    expect(
      g.state.moveLog.some((m) => m.type === "effect.revealHand" && m.playerId === "player-two"),
    ).toBe(!canDiscard);
    expect(g.playerOne.atk(strong)).toBe(7);
    expect(g.playerOne.dfn(strong)).toBe(10);
  },
);
it.each(["accept", "decline", "survive"] as const)(
  "105 declares the second target on defeat and leaves the decision optional (%s)",
  (mode) => {
    let g = Spec.fromFixture({
      definitions,
      playerOne: { clash: [strong, defender] },
      playerTwo: {
        clash: [{ card: mode === "survive" ? strong : weak, ready: false }],
        hand: [save],
        resource: [white, blue],
      },
    });
    const watched = g.playerTwo.at(mode === "survive" ? strong : weak, "clash");
    g.playerOne.attack(strong, watched);
    expect(g.playerTwo.respondFail(save, g.playerOne.at(defender, "clash"))).toBeTruthy();
    g.playerTwo.respond(save, watched);
    triggers(g);
    g.clashToDamage();
    settle(g);
    if (mode !== "survive") {
      const target = g.state.pendingChoices[0];
      if (target?.kind !== "target") throw Error("Expected delayed target");
      resolve(g, g.playerOne.at(defender, "clash").instanceId);
      triggers(g);
      g = roundTrip(g);
      resolve(g, mode === "accept" ? "yes" : "no");
      triggers(g);
    }
    expect(g.state.pendingChoices).toHaveLength(0);
    expect(g.playerOne.zone(defender)).toBe(mode === "accept" ? "oblivion" : "clash");
  },
);
it("106 uses the attacker's initial attack, protects both sides and grants the chosen Contender health", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { health: 10, clash: [strong], accessory: [wings], resource: [white] },
    playerTwo: {
      health: 13,
      clash: [{ card: weak, ready: false }],
      hand: [mend],
      resource: [white, white, blue],
    },
  });
  g.playerOne.attach(wings, strong);
  // Titan at 10 health and the Weapon each add one to the printed six.
  expect(g.playerOne.atk(strong)).toBe(8);
  g.playerOne.attack(strong, g.playerTwo.at(weak, "clash"));
  g.playerTwo.respond(mend, g.playerOne.contender());
  triggers(g);
  expect(g.playerOne.health()).toBe(16);
  expect(g.playerTwo.health()).toBe(13);
  g.clashToDamage();
  triggers(g);
  expect(g.playerTwo.zone(weak)).toBe("clash");
  expect(g.state.moveLog.filter((m) => m.damage && m.damage.amount > 0)).toEqual([]);
});
