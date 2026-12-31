import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type {
  AcAccessoryCard,
  AcActionCard,
  AcClashCard,
  AcContenderCard,
} from "@tcg/alpha-clash-types";
import { getDefinition, startingContenderDefinition } from "../../state.ts";
import { Spec } from "../../testing/index.ts";
const stalker = getCard("ac-ac4-072");
const front: AcContenderCard = {
  id: "flip-front",
  name: "Front",
  cardType: "contender",
  colors: ["white"],
  health: 25,
  attack: 1,
  defense: 0,
  otherFaceId: "flip-back",
  abilities: [
    {
      kind: "triggered",
      text: "Flip to front draws two",
      trigger: { event: "contenderFlipped" },
      effects: [{ type: "draw", controller: "friendly", amount: 2 }],
    },
  ],
};
const back: AcContenderCard = {
  ...front,
  id: "flip-back",
  name: "Back",
  colors: ["black"],
  attack: 0,
  defense: 1,
  otherFaceId: front.id,
  abilities: [
    {
      kind: "triggered",
      text: "Flip to back draws one",
      trigger: { event: "contenderFlipped" },
      effects: [{ type: "draw", controller: "friendly", amount: 1 }],
    },
  ],
};
const single: AcContenderCard = {
  ...front,
  id: "flip-single",
  name: "Single",
  otherFaceId: undefined,
  abilities: [],
};
const body: AcClashCard = {
  id: "flip-body",
  name: "Body",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 3,
  defense: 2,
};
const resource: AcActionCard = {
  id: "flip-resource",
  name: "Resource",
  cardType: "action",
  subtype: "basic",
  colors: [],
  cost: { total: 0 },
  effects: [],
};
const flip: AcActionCard = {
  ...resource,
  id: "flip-action",
  name: "Flip",
  effects: [{ type: "flipContender", controller: "friendly" }],
};
const prep: AcActionCard = {
  ...resource,
  id: "flip-prep",
  name: "Prep",
  effects: [
    {
      type: "modifyStats",
      target: { type: "contender", controller: "friendly" },
      attack: 2,
      defense: 1,
      duration: "endOfTurn",
    },
    {
      type: "addCounters",
      target: { type: "contender", controller: "friendly" },
      counter: "test",
      amount: 2,
    },
    { type: "engage", target: { type: "contender", controller: "friendly" } },
  ],
};
const kill: AcActionCard = {
  ...resource,
  id: "flip-kill",
  name: "Kill",
  effects: [
    {
      type: "dealDamage",
      target: { type: "card", cardTypes: ["clash"], chosen: true },
      amount: 10,
      damageType: "non-clash",
    },
  ],
};
const weapon: AcAccessoryCard = {
  id: "flip-weapon",
  name: "Restricted",
  cardType: "accessory",
  subtype: "contender-weapon",
  colors: [],
  cost: { total: 0 },
  attachCost: {},
  attachRestriction: {
    text: "Only Front",
    host: { type: "card", cardTypes: ["contender"], nameIncludes: "Front" },
  },
};
const unrestricted: AcAccessoryCard = {
  ...weapon,
  id: "flip-unrestricted",
  name: "Unrestricted",
  attachRestriction: undefined,
};
const all = [front, back, single, body, resource, flip, prep, kill, weapon, unrestricted];
function game(
  hero = front,
  activePlayer: "player-one" | "player-two" = "player-one",
  equipment = weapon,
) {
  return Spec.fromFixture({
    activePlayer,
    definitions: [...all, hero],
    playerOne: {
      contender: hero,
      health: 17,
      clash: [stalker, body],
      hand: [flip, flip, prep, kill, kill],
      accessory: [equipment],
      deck: [resource, resource, resource],
    },
    playerTwo: {
      contender: front,
      clash: [body, body],
      hand: [kill],
      deck: [resource, resource, resource],
    },
  });
}
function answer(g: Spec, id: string) {
  const c = g.state.pendingChoices[0];
  if (!c) throw new Error("Missing choice");
  g.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId: id });
}
it("Flip retains identity, health, engagement, counters and temporary stats", () => {
  const g = game();
  const hero = g.playerOne.contender();
  g.playerOne.playAndResolve(prep);
  g.playerOne.playAndResolve(flip);
  expect(g.playerOne.contender().instanceId).toBe(hero.instanceId);
  expect(hero.owner).toBe("player-one");
  expect(hero.ready).toBe(false);
  expect(hero.counters.test).toBe(2);
  expect(g.playerOne.health()).toBe(17);
  expect(g.playerOne.atk(hero)).toBe(2);
  expect(g.playerOne.dfn(hero)).toBe(2);
  expect(getDefinition(g.state, hero.instanceId).colors).toEqual(["black"]);
});
it("Flip activates only the new face's own trigger", () => {
  const g = game();
  const before = Object.values(g.state.cards).filter(
    (c) => c.controller === "player-one" && c.zone === "hand",
  ).length;
  const opponent = Object.values(g.state.cards).filter(
    (c) => c.controller === "player-two" && c.zone === "hand",
  ).length;
  g.playerOne.playAndResolve(flip);
  expect(
    Object.values(g.state.cards).filter((c) => c.controller === "player-one" && c.zone === "hand"),
  ).toHaveLength(before);
  expect(
    Object.values(g.state.cards).filter((c) => c.controller === "player-two" && c.zone === "hand"),
  ).toHaveLength(opponent);
  g.playerOne.playAndResolve(flip);
  expect(
    Object.values(g.state.cards).filter((c) => c.controller === "player-one" && c.zone === "hand"),
  ).toHaveLength(before + 1);
});
it.each([true, false])("Flip preserves still-legal Weapon attached=%s", (legal) => {
  const g = game(front, "player-one", legal ? unrestricted : weapon);
  const equipped = g.playerOne.at(legal ? unrestricted : weapon, "accessory");
  g.playerOne.attach(equipped, g.playerOne.contender());
  g.playerOne.playAndResolve(flip);
  expect(equipped.attachedTo).toBe(legal ? g.playerOne.contender().instanceId : undefined);
  expect(equipped.zone).toBe("accessory");
});
it("A single-sided Contender cannot flip", () => {
  const g = game(single);
  g.playerOne.playAndResolve(flip);
  expect(g.playerOne.contender().definitionId).toBe(single.id);
  expect(g.playerOne.health()).toBe(17);
});
it.each(["yes", "no"])(
  "Stalker flip can answer %s after an opposing Primary defeat",
  (decision) => {
    const g = game();
    g.playerOne.playAndResolve(kill, g.playerTwo.at(body, "clash"));
    answer(g, decision);
    expect(g.playerOne.contender().definitionId).toBe(decision === "yes" ? back.id : front.id);
    g.playerOne.playAndResolve(kill, g.playerTwo.at(body, "clash"));
    expect(g.state.pendingChoices).toHaveLength(0);
  },
);
it("Stalker ignores a friendly Clash defeat", () => {
  const g = game();
  g.playerOne.playAndResolve(kill, g.playerOne.at(body, "clash"));
  expect(g.state.pendingChoices).toHaveLength(0);
});
it("Stalker ignores an opposing defeat during the opponent's Primary Phase", () => {
  const g = game(front, "player-two");
  g.playerTwo.playAndResolve(kill, g.playerTwo.at(body, "clash"));
  expect(g.state.pendingChoices).toHaveLength(0);
});
it("Stalker reduces only opposing Clash attack", () => {
  const g = game();
  expect(g.playerOne.atk(body)).toBe(3);
  expect(g.playerTwo.atk(g.playerTwo.at(body, "clash"))).toBe(1);
});
it("Copied Stalker flip choice preserves the Contender state", () => {
  const g = game();
  g.playerOne.playAndResolve(kill, g.playerTwo.at(body, "clash"));
  const copy = Spec.fromState(structuredClone(g.state));
  answer(g, "yes");
  answer(copy, "yes");
  expect(copy.state).toEqual(g.state);
});

it("Stalker does not flip after a Clash-phase defeat", () => {
  const g = game();
  g.playerOne.attack(g.playerOne.at(body, "clash"), g.playerTwo.contender());
  while (g.state.responseWindow) g.asPlayer(g.state.responseWindow.openFor).passRound();
  g.playerTwo.obstruct([g.playerTwo.at(body, "clash")]);
  g.clashToDamage();
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerOne.contender().definitionId).toBe(front.id);
});

const startFront: AcContenderCard = {
  ...front,
  id: "required-front",
  otherFaceId: "required-back",
  startingFaceId: "required-front",
};
const startBack: AcContenderCard = {
  ...back,
  id: "required-back",
  otherFaceId: startFront.id,
  startingFaceId: startFront.id,
};
it.each([startFront, startBack])("Setup uses the required face when selecting $name", (hero) => {
  const g = Spec.fromFixture({
    phase: { name: "setup" },
    definitions: [startFront, startBack, resource],
    playerOne: { contender: hero, deck: [resource, resource, resource] },
    playerTwo: { contender: hero, deck: [resource, resource, resource] },
  });
  const before = g.playerOne.contender().instanceId;
  g.startGame();
  expect(g.playerOne.contender().instanceId).toBe(before);
  expect(g.playerOne.contender().definitionId).toBe(startFront.id);
  expect(g.playerTwo.contender().definitionId).toBe(startFront.id);
  expect(getDefinition(g.state, before).colors).toEqual(["white"]);
  expect(g.playerOne.atk(g.playerOne.contender())).toBe(1);
  expect(g.playerOne.dfn(g.playerOne.contender())).toBe(0);
  expect(g.playerOne.health()).toBe(25);
  expect(g.state.moveLog.some((entry) => entry.type === "contender.flip")).toBe(false);
  // Only the normal turn-start draw; setup did not activate the front's flip draw.
  expect(g.playerOne.handCount()).toBe(1);
});
it("Copied setup selects the same required face", () => {
  const g = Spec.fromFixture({
    phase: { name: "setup" },
    definitions: [startFront, startBack, resource],
    playerOne: { contender: startBack, deck: [resource, resource] },
  });
  const copy = Spec.fromState(structuredClone(g.state));
  g.startGame();
  copy.startGame();
  expect(copy.state).toEqual(g.state);
});
it.each([
  { ...startFront, otherFaceId: undefined },
  { ...startFront, otherFaceId: "wrong-face" },
  { ...startFront, startingFaceId: startBack.id },
])("An invalid starting-face pair is rejected", (invalid) => {
  expect(() =>
    startingContenderDefinition({ [startBack.id]: startBack, [invalid.id]: invalid }, startBack.id),
  ).toThrow("invalid starting face");
});
it("A missing starting face is rejected", () => {
  expect(() => startingContenderDefinition({ [startBack.id]: startBack }, startBack.id)).toThrow(
    "invalid starting face",
  );
});
it("An ordinary Contender retains its selected definition", () => {
  expect(startingContenderDefinition({ [single.id]: single }, single.id)).toBe(single);
});
const sharedFront: AcContenderCard = {
  ...front,
  id: "shared-front",
  otherFaceId: "shared-back",
  abilities: [
    {
      kind: "activated",
      text: "Once per turn flip",
      phase: "primary",
      oncePerTurn: true,
      oncePerTurnKey: "shared-flip",
      effects: [{ type: "flipContender", controller: "friendly" }],
    },
  ],
};
const sharedBack: AcContenderCard = {
  ...back,
  id: "shared-back",
  otherFaceId: sharedFront.id,
  abilities: [
    { kind: "activated", text: "Unrelated activation", effects: [] },
    ...(sharedFront.abilities ?? []),
  ],
};
it("The same activation shares its turn limit across different face indices", () => {
  const g = Spec.fromFixture({
    definitions: [sharedFront, sharedBack],
    playerOne: { contender: sharedFront },
  });
  const hero = g.playerOne.contender();
  g.playerOne.activate(hero, 0);
  expect(hero.definitionId).toBe(sharedBack.id);
  expect(
    g.fail({
      type: "activateAbility",
      playerId: "player-one",
      cardId: hero.instanceId,
      abilityIndex: 1,
    }),
  ).toContain("already been activated");
  g.playerOne.activate(hero, 0);
  expect(hero.definitionId).toBe(sharedBack.id);
});

it("The shared face activation becomes available on a later turn", () => {
  const g = Spec.fromFixture({
    definitions: [sharedFront, sharedBack, resource],
    playerOne: { contender: sharedFront, deck: [resource, resource, resource] },
    playerTwo: { contender: sharedFront, deck: [resource, resource, resource] },
  });
  const hero = g.playerOne.contender();
  g.playerOne.activate(hero, 0);
  g.playerOne.endTurn();
  g.playerTwo.passRound();
  g.playerTwo.endTurn();
  g.playerOne.passRound();
  g.playerOne.activate(hero, 1);
  expect(hero.definitionId).toBe(sharedFront.id);
});

it("Different runtime sources do not share an activation's turn limit", () => {
  const source: AcClashCard = {
    ...body,
    abilities: [
      {
        kind: "activated",
        text: "Once per source",
        oncePerTurn: true,
        oncePerTurnKey: "shared-flip",
        effects: [],
      },
    ],
  };
  const g = Spec.fromFixture({ definitions: [source], playerOne: { clash: [source, source] } });
  const sources = Object.values(g.state.cards).filter(
    (card) => card.definitionId === source.id && card.zone === "clash",
  );
  g.playerOne.activate(sources[0], 0);
  g.playerOne.activate(sources[1], 0);
  expect(
    g.fail({
      type: "activateAbility",
      playerId: "player-one",
      cardId: sources[0].instanceId,
      abilityIndex: 0,
    }),
  ).toContain("already been activated");
});
