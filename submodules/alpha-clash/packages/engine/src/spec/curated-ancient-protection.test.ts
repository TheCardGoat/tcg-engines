import { expect, it } from "vite-plus/test";
import { accessory, action, clashCard, getCard } from "@tcg/alpha-clash-cards";
import { Spec } from "../testing/index.ts";
const ancient = getCard("ac-ac1-070");
const relic = accessory({
  id: "ancient-relic",
  name: "Ancient target",
  colors: [],
  cost: { total: 0 },
  subtype: "relic",
});
const trap = accessory({
  id: "ancient-trap",
  name: "Set Trap",
  colors: [],
  cost: { total: 0 },
  subtype: "trap",
  counterTags: ["counter-play"],
  effects: [],
});
const body = clashCard({
  id: "ancient-body",
  name: "Host",
  colors: [],
  cost: { total: 0 },
  affiliation: "alpha",
  attack: 1,
  defense: 5,
});
const weapon = accessory({
  id: "ancient-weapon",
  name: "Weapon",
  colors: [],
  cost: { total: 0 },
  subtype: "weapon",
  attachCost: {},
});
function settle(g: Spec) {
  for (let i = 0; i < 30 && g.state.responseWindow && !g.state.pendingChoices.length; i++)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
it.each(["hand", "deck", "oblivion"] as const)(
  "Ancient Protection can target a known Accessory in the owner's %s",
  (zone) => {
    const g = Spec.fromFixture({
      definitions: [relic],
      playerOne: {
        hand: [ancient, ...(zone === "hand" ? [relic] : [])],
        deck: zone === "deck" ? [relic, ancient] : [ancient],
        oblivion: zone === "oblivion" ? [relic] : [],
        resource: [ancient, ancient],
      },
    });
    const target = g.playerOne.at(relic, zone);
    const version = target.objectVersion ?? 0;
    g.playerOne.playAndResolve(ancient, target);
    settle(g);
    expect(g.playerOne.zone(relic)).toBe("oblivion");
    expect(g.state.deckOrder["player-one"]).not.toContain(target.instanceId);
    if (zone === "oblivion")
      expect(g.state.cards[target.instanceId].objectVersion ?? 0).toBe(version);
    expect(g.state.moveLog.some((e) => e.message.includes(`${relic.name} is banished`))).toBe(
      false,
    );
  },
);
it("Ancient Protection can target an opposing Accessory in Oblivion without moving or reporting it banished", () => {
  const g = Spec.fromFixture({
    definitions: [relic],
    playerOne: { hand: [ancient], resource: [ancient, ancient] },
    playerTwo: { oblivion: [relic] },
  });
  g.playerOne.playAndResolve(ancient, g.playerTwo.at(relic, "oblivion"));
  settle(g);
  expect(g.playerTwo.zone(relic)).toBe("oblivion");
  expect(g.state.sentToOblivionThisTurn["player-two"]).toBe(0);
  expect(g.state.moveLog.some((e) => e.message.includes(`${relic.name} is banished`))).toBe(false);
});
it("Ancient Protection can send a face-up Banished Accessory after JSON continuation", () => {
  const banish = action({
    id: "ancient-banish",
    name: "Banish accessory",
    colors: [],
    subtype: "basic",
    cost: { total: 0 },
    effects: [
      {
        type: "banish",
        target: { type: "card", cardTypes: ["accessory"], zones: ["accessory"], chosen: true },
      },
    ],
  });
  const g = Spec.fromFixture({
    definitions: [relic, banish],
    playerOne: { hand: [ancient, banish], resource: [ancient, ancient] },
    playerTwo: { accessory: [relic] },
  });
  g.playerOne.playAndResolve(banish, g.playerTwo.at(relic, "accessory"));
  settle(g);
  g.playerOne.play(ancient, g.playerTwo.at(relic, "banished"));
  const saved = Spec.fromState(JSON.parse(JSON.stringify(g.state)));
  settle(saved);
  expect(saved.playerTwo.zone(relic)).toBe("oblivion");
});
it("Ancient Protection sends a face-down Trap without activating its effects", () => {
  const g = Spec.fromFixture({
    definitions: [trap],
    playerOne: { hand: [ancient], resource: [ancient, ancient] },
    playerTwo: { accessory: [{ card: trap, faceDown: true, setOnTurn: 1 }] },
  });
  g.playerOne.playAndResolve(ancient, g.playerTwo.at(trap, "accessory"));
  settle(g);
  expect(g.playerTwo.zone(trap)).toBe("oblivion");
  expect(g.playerTwo.at(trap, "oblivion").faceDown).toBe(false);
});
it("Ancient Protection can send an attached Weapon without sending its host", () => {
  const g = Spec.fromFixture({
    definitions: [weapon, body],
    playerOne: {
      hand: [ancient],
      resource: [ancient, ancient],
      accessory: [weapon],
      clash: [body],
    },
  });
  g.playerOne.attach(weapon, g.playerOne.at(body, "clash"));
  g.playerOne.playAndResolve(ancient, g.playerOne.at(weapon, "clash"));
  settle(g);
  expect(g.playerOne.zone(weapon)).toBe("oblivion");
  expect(g.playerOne.zone(body)).toBe("clash");
});
it.each(["resource", "clash"] as const)(
  "Ancient Protection rejects a non-Accessory in %s before payment",
  (zone) => {
    const g = Spec.fromFixture({
      definitions: [body, relic],
      playerOne: { hand: [ancient], resource: [ancient, ancient] },
      playerTwo: {
        resource: zone === "resource" ? [relic] : [],
        clash: zone === "clash" ? [body] : [],
      },
    });
    const target =
      zone === "resource" ? g.playerTwo.at(relic, "resource") : g.playerTwo.at(body, "clash");
    const before = structuredClone(g.state);
    expect(g.playerOne.playFail(ancient, target)).toBeTruthy();
    expect(g.state).toEqual(before);
  },
);
it("Ancient Protection rejects an empty target before paying", () => {
  const g = Spec.fromFixture({ playerOne: { hand: [ancient], resource: [ancient, ancient] } });
  const before = structuredClone(g.state);
  expect(g.playerOne.playFail(ancient)).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("Ancient Protection preserves send protection without logging a false banishment", () => {
  const shield = action({
    id: "ancient-shield",
    name: "Send shield",
    colors: [],
    cost: { total: 0 },
    subtype: "quick",
    counterTags: ["counter-play"],
    effects: [
      {
        type: "preventSendingToOblivion",
        target: { type: "card", cardTypes: ["accessory"], chosen: true },
        duration: "endOfTurn",
      },
    ],
  });
  const g = Spec.fromFixture({
    definitions: [relic, shield],
    playerOne: { hand: [ancient], resource: [ancient, ancient] },
    playerTwo: { accessory: [relic], hand: [shield] },
  });
  const target = g.playerTwo.at(relic, "accessory");
  g.playerOne.play(ancient, target);
  g.playerTwo.respond(shield, target);
  settle(g);
  expect(g.playerTwo.zone(relic)).toBe("accessory");
  expect(g.state.moveLog.some((e) => e.message.includes(`${relic.name} is banished`))).toBe(false);
});
it("Ancient Protection accurately logs an actual banish replacement", () => {
  const target = accessory({
    id: "ancient-replacement",
    name: "Banish on leave",
    colors: [],
    cost: { total: 0 },
    subtype: "relic",
    abilities: [
      { kind: "static", text: "Banish on leave", banishOnLeave: { target: { type: "self" } } },
    ],
  });
  const g = Spec.fromFixture({
    definitions: [target],
    playerOne: { hand: [ancient], resource: [ancient, ancient] },
    playerTwo: { accessory: [target] },
  });
  g.playerOne.playAndResolve(ancient, g.playerTwo.at(target, "accessory"));
  settle(g);
  expect(g.playerTwo.zone(target)).toBe("banished");
  expect(
    g.state.moveLog.some(
      (e) => e.message === `${target.name} is banished instead of sent to Oblivion.`,
    ),
  ).toBe(true);
});
it("Ancient Protection rejects opposing Safeguard and wrong-color payment atomically", () => {
  const guarded = accessory({
    id: "ancient-safeguard",
    name: "Safeguard",
    colors: [],
    cost: { total: 0 },
    subtype: "relic",
    keywords: ["safeguard"],
  });
  for (const resources of [
    [ancient, ancient],
    [body, body],
  ]) {
    const g = Spec.fromFixture({
      definitions: [relic, guarded, body],
      playerOne: { hand: [ancient], resource: resources },
      playerTwo: { accessory: [guarded, relic] },
    });
    const before = structuredClone(g.state);
    expect(
      g.playerOne.playFail(
        ancient,
        g.playerTwo.at(resources[0] === ancient ? guarded : relic, "accessory"),
      ),
    ).toBeTruthy();
    expect(g.state).toEqual(before);
  }
});
it("Ancient Protection does not follow its target into a new zone object", () => {
  const bounce = action({
    id: "ancient-bounce",
    name: "Bounce",
    colors: [],
    cost: { total: 0 },
    subtype: "quick",
    counterTags: ["counter-play"],
    effects: [
      { type: "returnToHand", target: { type: "card", cardTypes: ["accessory"], chosen: true } },
    ],
  });
  const g = Spec.fromFixture({
    definitions: [relic, bounce],
    playerOne: { hand: [ancient], resource: [ancient, ancient] },
    playerTwo: { accessory: [relic], hand: [bounce] },
  });
  const target = g.playerTwo.at(relic, "accessory");
  g.playerOne.play(ancient, target);
  g.playerTwo.respond(bounce, target);
  settle(g);
  expect(g.playerTwo.zone(relic)).toBe("hand");
  expect(g.playerOne.at(ancient, "oblivion")).toBeDefined();
});
it("Ancient Protection treats a set Ambush Clash as an Accessory Trap", () => {
  const ambush = getCard("ac-ac3-007");
  const g = Spec.fromFixture({
    playerOne: { hand: [ancient], resource: [ancient, ancient] },
    playerTwo: { accessory: [{ card: ambush, faceDown: true, setOnTurn: 1 }] },
  });
  g.playerOne.playAndResolve(ancient, g.playerTwo.at(ambush, "accessory"));
  settle(g);
  expect(g.playerTwo.zone(ambush)).toBe("oblivion");
  expect(g.playerTwo.at(ambush, "oblivion").faceDown).toBe(false);
});
