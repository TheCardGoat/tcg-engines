import { expect, it } from "vite-plus/test";
import { action, clashCard, getCard } from "@tcg/alpha-clash-cards";
import { Spec } from "../testing/index.ts";
const trap = getCard("ac-ac7-028");
const body = clashCard({
  id: "shadowstrike-body",
  name: "Body",
  affiliation: "alpha",
  colors: [],
  cost: { total: 2 },
  attack: 3,
  defense: 8,
});
const bounce = action({
  id: "shadowstrike-bounce",
  name: "Return attacker",
  colors: [],
  cost: { total: 0 },
  subtype: "quick",
  counterTags: ["counter-trap"],
  effects: [{ type: "returnToHand", target: { type: "card", zones: ["clash"], chosen: true } }],
});
const shield = action({
  id: "shadowstrike-shield",
  name: "Shield attacker",
  colors: [],
  cost: { total: 0 },
  subtype: "quick",
  counterTags: ["counter-trap"],
  effects: [
    {
      type: "gainKeyword",
      target: { type: "card", zones: ["clash"], chosen: true },
      keyword: "safeguard",
      duration: "endOfTurn",
    },
  ],
});
const buff = action({
  id: "shadowstrike-buff",
  name: "Buff",
  colors: [],
  cost: { total: 0 },
  subtype: "basic",
  effects: [
    {
      type: "modifyStats",
      target: { type: "card", zones: ["clash"], chosen: true },
      attack: 7,
      defense: 0,
      duration: "endOfTurn",
    },
  ],
});
function settle(g: Spec) {
  for (let i = 0; i < 40 && g.state.responseWindow && !g.state.pendingChoices.length; i++)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function setup(open = true, setOnTurn = 1) {
  return Spec.fromFixture({
    turnNumber: 3,
    portalOpen: open,
    definitions: [body, bounce, buff, shield],
    playerOne: { clash: [body], hand: [bounce, buff, shield] },
    playerTwo: {
      health: 15,
      clash: [body, body],
      accessory: [{ card: trap, faceDown: true, setOnTurn }],
      resource: [trap, trap, trap, trap],
    },
  });
}
function counter(g: Spec, id: string, count = 0) {
  g.run({
    type: "respond",
    playerId: "player-two",
    cardId: g.playerTwo.at(trap, "accessory").instanceId,
    targetId: id,
    costReductionSacrificeIds: g.playerTwo
      .instances(body)
      .filter((c) => c.zone === "clash")
      .slice(0, count)
      .map((c) => c.instanceId),
  });
}
it("Shadowstrike does not heal when its attacker target leaves in response (605.2h)", () => {
  const g = setup();
  const target = g.playerOne.at(body, "clash");
  g.playerOne.attack(target, g.playerTwo.contender());
  counter(g, target.instanceId);
  g.playerOne.respond(bounce, target);
  settle(g);
  expect(g.state.cards[target.instanceId].zone).toBe("hand");
  expect(g.playerTwo.health()).toBe(15);
  expect(g.playerTwo.instances(trap).filter((c) => c.zone === "oblivion")).toHaveLength(1);
});
it("Shadowstrike does not heal when its attacker target gains Safeguard in response (605.2h)", () => {
  const g = setup();
  const target = g.playerOne.at(body, "clash");
  g.playerOne.attack(target, g.playerTwo.contender());
  counter(g, target.instanceId);
  g.playerOne.respond(shield, target);
  settle(g);
  expect(g.state.cards[target.instanceId].zone).toBe("clash");
  expect(g.playerTwo.health()).toBe(15);
  expect(g.playerTwo.instances(trap).filter((c) => c.zone === "oblivion")).toHaveLength(1);
});
it.each([0, 1, 2])(
  "Shadowstrike pays with %i sacrifices and heals the initial attack, excluding modifiers",
  (count) => {
    const g = setup();
    const target = g.playerOne.at(body, "clash");
    g.playerOne.play(buff, target);
    settle(g);
    expect(g.playerOne.atk(target)).toBe(10);
    g.playerOne.attack(target, g.playerTwo.contender());
    counter(g, target.instanceId, count);
    settle(g);
    expect(g.state.cards[target.instanceId].zone).toBe("oblivion");
    expect(g.playerTwo.health()).toBe(18);
    expect(g.playerTwo.instances(body).filter((c) => c.zone === "oblivion")).toHaveLength(count);
    expect(
      g.playerTwo.instances(trap).filter((c) => c.zone === "resource" && !c.ready),
    ).toHaveLength(4 - 2 * count);
  },
);
it("Shadowstrike can send a non-attacking friendly Clash without healing", () => {
  const g = setup();
  const target = g.playerTwo.instances(body)[0];
  g.playerOne.attack(body, g.playerTwo.contender());
  counter(g, target.instanceId);
  settle(g);
  expect(g.state.cards[target.instanceId].zone).toBe("oblivion");
  expect(g.playerTwo.health()).toBe(15);
});
it("Shadowstrike cannot use sacrifice reductions while the Portal is closed", () => {
  const g = setup(false);
  g.playerOne.attack(body, g.playerTwo.contender());
  const before = structuredClone(g.state);
  expect(
    g.fail({
      type: "respond",
      playerId: "player-two",
      cardId: g.playerTwo.at(trap, "accessory").instanceId,
      targetId: g.playerOne.at(body, "clash").instanceId,
      costReductionSacrificeIds: [g.playerTwo.instances(body)[0].instanceId],
    }),
  ).toBeTruthy();
  expect(g.state).toEqual(before);
  counter(g, g.playerOne.at(body, "clash").instanceId);
  settle(g);
  expect(g.playerTwo.health()).toBe(18);
});
it("Shadowstrike cannot activate on the turn it was set", () => {
  const g = setup(true, 3);
  g.playerOne.attack(body, g.playerTwo.contender());
  const before = structuredClone(g.state);
  expect(
    g.playerTwo.respondFail(g.playerTwo.at(trap, "accessory"), g.playerOne.at(body, "clash")),
  ).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("a legal attacking target still grants health when a move prohibition stops its send", () => {
  const protectedBody = clashCard({
    ...body,
    affiliation: "alpha",
    id: "shadowstrike-protected",
    abilities: [
      {
        kind: "static",
        text: "Cannot be sent by effects",
        moveGuard: { target: { type: "self" }, destinations: ["oblivion"] },
      },
    ],
  });
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [protectedBody],
    playerOne: { clash: [protectedBody] },
    playerTwo: {
      health: 15,
      accessory: [{ card: trap, faceDown: true, setOnTurn: 1 }],
      resource: [trap, trap, trap, trap],
    },
  });
  const target = g.playerOne.at(protectedBody, "clash");
  g.playerOne.attack(target, g.playerTwo.contender());
  counter(g, target.instanceId);
  settle(g);
  expect(g.state.cards[target.instanceId].zone).toBe("clash");
  expect(g.playerTwo.health()).toBe(18);
});
