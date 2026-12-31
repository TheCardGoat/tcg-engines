import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcClashCard, AcContenderCard } from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const trap = getCard("ac-ac2-066");
const hero: AcContenderCard = {
  id: "staunch-hero",
  name: "Hero",
  cardType: "contender",
  colors: [],
  health: 30,
  attack: 0,
  defense: 0,
};
const ally: AcClashCard = {
  id: "staunch-ally",
  name: "Ally",
  cardType: "clash",
  colors: [],
  cost: { total: 2 },
  attack: 5,
  defense: 5,
};
const expensive: AcClashCard = {
  ...ally,
  id: "staunch-expensive",
  name: "Expensive",
  cost: { total: 3 },
};
const resource: AcActionCard = {
  id: "staunch-resource",
  name: "Resource",
  cardType: "action",
  subtype: "basic",
  colors: ["white"],
  cost: { total: 0 },
  effects: [],
};
const damage: AcActionCard = {
  ...resource,
  id: "staunch-damage",
  name: "Damage",
  effects: [
    {
      type: "dealDamage",
      target: { type: "card", cardTypes: ["clash"], zones: ["clash"], chosen: true },
      amount: 3,
      damageType: "non-clash",
    },
  ],
};
const bounce: AcActionCard = {
  ...resource,
  id: "staunch-bounce",
  name: "Bounce",
  subtype: "quick",
  counterTags: ["counter-trap"],
  effects: [
    {
      type: "returnToHand",
      target: { type: "card", cardTypes: ["clash"], zones: ["clash"], chosen: true },
    },
  ],
};
const negate: AcActionCard = {
  ...bounce,
  id: "staunch-negate",
  name: "Negate",
  effects: [{ type: "negate" }],
};
function setup(open = true, health = 20) {
  return Spec.fromFixture({
    turnNumber: 2,
    portalOpen: open,
    definitions: [hero, ally, expensive, resource, damage, bounce, negate],
    playerOne: {
      contender: hero,
      hand: [resource, damage, damage, bounce, negate],
      clash: [ally],
      resource: [resource, resource],
    },
    playerTwo: {
      contender: hero,
      health,
      clash: [ally, expensive],
      accessory: [{ card: trap, faceDown: true, setOnTurn: 1 }],
      resource: Array.from({ length: 5 }, () => resource),
    },
  });
}
function settle(g: Spec) {
  while (g.state.responseWindow && !g.state.pendingChoices.length)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function command(g: Spec, modeIndex?: number, targetId?: string) {
  return {
    type: "respond",
    playerId: "player-two",
    cardId: g.playerTwo.at(trap, "accessory").instanceId,
    modeIndex,
    targetId,
  } as const;
}
function activate(g: Spec, modeIndex: number, targetId?: string) {
  g.playerOne.play(resource);
  g.playerTwo.respond(trap, targetId ? g.state.cards[targetId] : undefined, undefined, modeIndex);
  settle(g);
}
it.each([20, 28])(
  "Staunch Defense's heal mode adds five health, capped at maximum, from %s",
  (health) => {
    const g = setup(true, health);
    activate(g, 0);
    expect(g.playerTwo.health()).toBe(Math.min(30, health + 5));
    expect(g.playerTwo.atk(ally)).toBe(5);
    expect(g.playerTwo.at(trap, "oblivion")).toBeDefined();
  },
);
it.each([0, 1, 2])("Staunch Defense rejects mode %s with a closed Portal before paying", (mode) => {
  const g = setup(false);
  g.playerOne.play(resource);
  const before = structuredClone(g.state);
  expect(g.fail(command(g, mode, g.playerTwo.at(ally, "clash").instanceId))).toContain(
    "response condition",
  );
  expect(g.state).toEqual(before);
});
it.each([undefined, -1, 3, 0.5])(
  "Staunch Defense rejects an invalid or missing declared mode %s",
  (mode) => {
    const g = setup();
    g.playerOne.play(resource);
    const before = structuredClone(g.state);
    expect(g.fail(command(g, mode))).toContain("mode");
    expect(g.state).toEqual(before);
  },
);
it.each([1, 2])("Staunch Defense requires its mode %s target before payment", (mode) => {
  const g = setup();
  g.playerOne.play(resource);
  const before = structuredClone(g.state);
  expect(g.fail(command(g, mode))).toContain("legal target");
  expect(g.state).toEqual(before);
});
it.each(["friendly", "opponent"] as const)(
  "Staunch Defense can buff a %s Clash and expires at turn end",
  (side) => {
    const g = setup();
    const player = side === "friendly" ? g.playerTwo : g.playerOne;
    const target = player.at(ally, "clash");
    activate(g, 1, target.instanceId);
    expect(g.atk(target)).toBe(8);
    expect(g.dfn(target)).toBe(8);
    expect(g.playerTwo.health()).toBe(20);
    g.playerOne.endTurn();
    settle(g);
    expect(g.atk(target)).toBe(5);
    expect(g.dfn(target)).toBe(5);
  },
);
it.each(["expensive", "opponent", "Contender"] as const)(
  "Staunch Defense's protection excludes %s",
  (mode) => {
    const g = setup();
    g.playerOne.play(resource);
    const target =
      mode === "expensive"
        ? g.playerTwo.at(expensive, "clash")
        : mode === "opponent"
          ? g.playerOne.at(ally, "clash")
          : g.playerTwo.contender();
    const before = structuredClone(g.state);
    expect(g.fail(command(g, 2, target.instanceId))).toContain("legal target");
    expect(g.state).toEqual(before);
  },
);
it("Staunch Defense prevents repeated non-clash damage and clash damage this turn", () => {
  const g = setup();
  const target = g.playerTwo.at(ally, "clash");
  activate(g, 2, target.instanceId);
  g.playerOne.playAndResolve(damage, target);
  g.playerOne.playAndResolve(damage, target);
  expect(g.dfn(target)).toBe(5);
  g.playerOne.attack(ally, g.playerTwo.contender());
  g.playerTwo.passRound();
  g.playerTwo.obstruct([target]);
  g.clashToDamage();
  settle(g);
  expect(g.zone(target)).toBe("clash");
  expect(g.dfn(target)).toBe(5);
});
it("Staunch Defense's protection expires at turn end", () => {
  const g = setup();
  const target = g.playerTwo.at(ally, "clash");
  activate(g, 2, target.instanceId);
  g.playerOne.endTurn();
  g.playerTwo.passRound();
  g.playerTwo.endTurn();
  g.playerOne.passRound();
  g.playerOne.playAndResolve(damage, target);
  expect(g.dfn(target)).toBe(2);
});
it("Staunch Defense declares its mode and target before the response window and preserves them in a copy", () => {
  const g = setup();
  const target = g.playerTwo.at(ally, "clash");
  g.playerOne.play(resource);
  g.run(command(g, 1, target.instanceId));
  expect(g.state.standby.at(-1)).toMatchObject({ modeIndex: 1, targetId: target.instanceId });
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.atk(target)).toBe(5);
  expect(g.state.moveLog.some((entry) => entry.public && entry.message.includes("+3/+3"))).toBe(
    true,
  );
  const copy = Spec.fromState(structuredClone(g.state));
  settle(copy);
  expect(copy.atk(target)).toBe(8);
  expect(g.atk(target)).toBe(5);
});
it("Staunch Defense's selected buff fizzles when its target leaves before resolution", () => {
  const g = setup();
  const target = g.playerTwo.at(ally, "clash");
  g.playerOne.play(resource);
  g.run(command(g, 1, target.instanceId));
  g.playerOne.respond(bounce, target);
  settle(g);
  expect(g.zone(target)).toBe("hand");
  expect(g.atk(target)).toBe(5);
  expect(g.playerTwo.health()).toBe(20);
});
it("Negating Staunch Defense prevents its declared heal", () => {
  const g = setup();
  g.playerOne.play(resource);
  g.run(command(g, 0));
  g.playerOne.respond(negate);
  settle(g);
  expect(g.playerTwo.health()).toBe(20);
});
