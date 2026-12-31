import { expect, it } from "vite-plus/test";
import { accessory, action, clashCard, getCard } from "@tcg/alpha-clash-cards";
import { Spec } from "../testing/index.ts";
const fire = getCard("ac-ac7-170"),
  red = getCard("ac-ac2-112");
const body = clashCard({
  id: "fire-body",
  name: "Host",
  colors: [],
  affiliation: "alpha",
  cost: { total: 0 },
  attack: 2,
  defense: 5,
});
const dragon = clashCard({
  ...body,
  id: "fire-dragon",
  name: "Dragon",
  affiliation: "dragon",
  cost: { total: 3 },
});
const weapon = accessory({
  id: "fire-weapon",
  name: "Attached Weapon",
  colors: [],
  subtype: "weapon",
  cost: { total: 0 },
  attachCost: {},
});
const relic = accessory({
  id: "fire-relic",
  name: "Relic",
  colors: [],
  subtype: "relic",
  cost: { total: 0 },
});
function settle(g: Spec) {
  for (let i = 0; i < 40 && g.state.responseWindow && !g.state.pendingChoices.length; i++)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function choose(g: Spec, label: string) {
  const c = g.state.pendingChoices[0];
  if (c?.kind !== "modal") throw Error("Expected selection");
  const o = c.options.find((o) => o.label === label);
  if (!o) throw Error(`Missing ${label}`);
  g.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId: o.id });
  settle(g);
}
it("Consuming Fire can send an attached Weapon as its initial target", () => {
  const g = Spec.fromFixture({
    definitions: [body, weapon],
    playerOne: { clash: [body], accessory: [weapon], hand: [fire], resource: [red, red] },
  });
  g.playerOne.attach(weapon, g.playerOne.at(body, "clash"));
  g.playerOne.playAndResolve(fire, g.playerOne.at(weapon, "clash"));
  settle(g);
  expect(g.playerOne.zone(weapon)).toBe("oblivion");
  expect(g.playerOne.zone(body)).toBe("clash");
  expect(g.state.sentToOblivionThisTurn["player-one"]).toBe(1);
});
it("Consuming Fire's Wrath can select an attached Weapon after JSON continuation", () => {
  const g = Spec.fromFixture({
    definitions: [body, weapon, relic, dragon],
    playerOne: {
      clash: [body],
      accessory: [weapon],
      hand: [fire, dragon],
      resource: [red, red],
      deck: [red],
    },
    playerTwo: { accessory: [relic] },
  });
  g.playerOne.attach(weapon, g.playerOne.at(body, "clash"));
  g.playerOne.playAndResolve(fire, g.playerTwo.at(relic, "accessory"));
  settle(g);
  const saved = Spec.fromState(JSON.parse(JSON.stringify(g.state)));
  choose(saved, dragon.name);
  const targetChoice = saved.state.pendingChoices[0];
  expect(targetChoice?.kind).toBe("target");
  if (targetChoice?.kind !== "target") throw Error("Expected Wrath target");
  const weaponId = saved.playerOne.at(weapon, "clash").instanceId;
  expect(targetChoice.candidates).toContain(weaponId);
  saved.run({
    type: "resolveChoice",
    playerId: targetChoice.playerId,
    choiceId: targetChoice.id,
    optionId: weaponId,
  });
  settle(saved);
  expect(saved.playerOne.zone(weapon)).toBe("oblivion");
  expect(saved.playerTwo.zone(relic)).toBe("oblivion");
  expect(saved.state.deckOrder["player-one"].at(-1)).toBe(
    saved.playerOne.at(dragon, "deck").instanceId,
  );
  expect(saved.state.pendingChoices).toHaveLength(0);
});
it("Consuming Fire allows declining Wrath after the first successful send", () => {
  const g = Spec.fromFixture({
    definitions: [relic, dragon],
    playerOne: { hand: [fire, dragon], resource: [red, red] },
    playerTwo: { accessory: [relic, relic] },
  });
  const first = g.playerTwo.instances(relic)[0];
  g.playerOne.playAndResolve(fire, first);
  settle(g);
  choose(g, "Decline Wrath");
  expect(g.playerTwo.instances(relic).filter((c) => c.zone === "oblivion")).toHaveLength(1);
  expect(g.playerOne.zone(dragon)).toBe("hand");
});
it.each(["protected", "banished"])(
  "Consuming Fire offers no Wrath when its first send is %s",
  (kind) => {
    const target = accessory({
      colors: [],
      cost: { total: 0 },
      id: `fire-${kind}`,
      name: kind,
      subtype: "relic",
      abilities:
        kind === "protected"
          ? [
              {
                kind: "static",
                text: "Cannot be sent",
                moveGuard: {
                  target: { type: "self" },
                  destinations: ["oblivion"],
                  opponentsOnly: true,
                },
              },
            ]
          : [
              {
                kind: "static",
                text: "Banish on leave",
                banishOnLeave: { target: { type: "self" } },
              },
            ],
    });
    const g = Spec.fromFixture({
      definitions: [target, dragon],
      playerOne: { hand: [fire, dragon], resource: [red, red] },
      playerTwo: { accessory: [target] },
    });
    g.playerOne.playAndResolve(fire, g.playerTwo.at(target, "accessory"));
    settle(g);
    expect(g.playerTwo.zone(target)).toBe(kind === "protected" ? "accessory" : "banished");
    expect(g.state.pendingChoices).toHaveLength(0);
    expect(g.playerOne.zone(dragon)).toBe("hand");
  },
);
it("Consuming Fire offers no Wrath when its first target leaves during Standby", () => {
  const bounce = action({
    id: "fire-bounce",
    name: "Return",
    colors: [],
    subtype: "quick",
    cost: { total: 0 },
    counterTags: ["counter-play"],
    effects: [
      {
        type: "returnToHand",
        target: { type: "card", cardTypes: ["accessory"], zones: ["accessory"], chosen: true },
      },
    ],
  });
  const g = Spec.fromFixture({
    definitions: [relic, dragon, bounce],
    playerOne: { hand: [fire, dragon], resource: [red, red] },
    playerTwo: { accessory: [relic], hand: [bounce] },
  });
  const target = g.playerTwo.at(relic, "accessory");
  g.playerOne.play(fire, target);
  g.playerTwo.respond(bounce, target);
  settle(g);
  expect(g.playerTwo.zone(relic)).toBe("hand");
  expect(g.playerOne.zone(dragon)).toBe("hand");
  expect(g.state.pendingChoices).toHaveLength(0);
});
