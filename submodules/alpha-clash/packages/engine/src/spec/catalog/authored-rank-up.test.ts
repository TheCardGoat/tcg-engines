import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type {
  AcAccessoryCard,
  AcActionCard,
  AcClashCard,
  AcContenderCard,
} from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
import { getDefinition } from "../../state.ts";

const rank = getCard("ac-ac5-007");
const hero: AcContenderCard = {
  id: "rank-hero",
  name: "Hunter",
  cardType: "contender",
  affiliation: "alpha-hunter",
  colors: ["black"],
  health: 40,
  attack: 0,
  defense: 0,
};
const resource: AcActionCard = {
  id: "rank-resource",
  name: "Resource",
  cardType: "action",
  subtype: "basic",
  colors: ["black", "red"],
  cost: { total: 0 },
  effects: [],
};
const host: AcClashCard = {
  id: "rank-host",
  name: "Host",
  cardType: "clash",
  affiliation: "alpha-hunter",
  colors: ["red"],
  cost: { total: 0 },
  attack: 2,
  defense: 8,
};
const other: AcClashCard = { ...host, id: "rank-other", name: "Other", affiliation: "rogue" };
const wide: AcClashCard = {
  ...host,
  abilities: [{ kind: "static", text: "Two Weapons", clashWeaponLimit: 2 }],
};
const weapon: AcAccessoryCard = {
  id: "rank-weapon",
  name: "Weapon",
  cardType: "accessory",
  subtype: "weapon",
  colors: ["red"],
  cost: { total: 1 },
  attachCost: { red: 4 },
};
const expensive: AcAccessoryCard = { ...weapon, id: "rank-expensive", cost: { total: 2 } };
const previous: AcAccessoryCard = {
  ...weapon,
  id: "rank-previous",
  name: "Previous",
  attachCost: { red: 1 },
};
const contenderWeapon: AcAccessoryCard = {
  ...weapon,
  id: "rank-contender-weapon",
  subtype: "contender-weapon",
};
const bounce: AcActionCard = {
  ...resource,
  id: "rank-bounce",
  subtype: "quick",
  counterTags: ["counter-play"],
  effects: [
    { type: "returnToHand", target: { type: "card", zones: ["clash", "accessory"], chosen: true } },
  ],
};
const negate: AcActionCard = { ...bounce, id: "rank-negate", effects: [{ type: "negate" }] };
const moxie = getCard("ac-ac4-128");
function fixture(main: AcClashCard = host, contender = hero, resources = 6) {
  return Spec.fromFixture({
    turnNumber: 3,
    definitions: [
      hero,
      contender,
      resource,
      main,
      other,
      weapon,
      expensive,
      previous,
      contenderWeapon,
      bounce,
      negate,
    ],
    playerOne: {
      contender,
      clash: [main, other],
      accessory: [weapon, expensive, previous, contenderWeapon],
      hand: [rank, moxie],
      resource: Array.from({ length: resources }, () => resource),
      deck: [resource, resource],
    },
    playerTwo: {
      contender: hero,
      clash: [host],
      accessory: [weapon],
      hand: [bounce, negate],
      deck: [resource, resource],
    },
  });
}
function settle(g: Spec) {
  while (g.state.responseWindow && !g.state.pendingChoices.length)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function clash(g: Spec) {
  g.playerOne.attack(g.playerOne.at(host, "clash"), g.playerTwo.contender());
  g.playerTwo.passRound();
  g.playerTwo.passRound();
}
function start(g: Spec, weaponId?: string, targetId = g.playerOne.at(host, "clash").instanceId) {
  g.run({
    type: "playCard",
    playerId: "player-one",
    cardId: g.playerOne.at(rank, "hand").instanceId,
    targetId,
    ...(weaponId ? { targetIds: [weaponId] } : {}),
  });
}
function play(g: Spec, weaponId?: string) {
  start(g, weaponId);
  settle(g);
}
function answer(g: Spec, attach = true) {
  const choice = g.state.pendingChoices[0];
  if (!choice || choice.kind !== "modal") throw new Error("Missing attachment choice");
  const option = choice.options?.find((o) =>
    attach ? o.label !== "Do not attach" : o.label === "Do not attach",
  );
  if (!option) throw new Error("Missing attachment option");
  g.run({
    type: "resolveChoice",
    playerId: choice.playerId,
    choiceId: choice.id,
    optionId: option.id,
  });
  settle(g);
}
function badges(g: Spec) {
  return Object.values(g.state.cards).filter(
    (c) => c.isToken && !c.tokenLeftPlay && getDefinition(g.state, c.instanceId).name === "Badge",
  );
}
function attach(g: Spec, id: string) {
  g.run({
    type: "attachWeapon",
    playerId: "player-one",
    weaponId: id,
    targetId: g.playerOne.at(host, "clash").instanceId,
  });
  settle(g);
}
function attack(g: Spec) {
  return g.playerOne.atk(g.playerOne.at(host, "clash"));
}

it("matches the publisher text, including red Badge and attached this way", () => {
  expect(rank.text).toContain("red Badge");
  expect(rank.text).toContain("each Weapon attached this way");
});
it("omitting the optional target attaches one Badge and gives +1 attack", () => {
  const g = fixture();
  clash(g);
  play(g);
  expect(badges(g)).toHaveLength(1);
  expect(badges(g)[0].attachedTo).toBe(g.playerOne.at(host, "clash").instanceId);
  expect(attack(g)).toBe(3);
  expect(g.playerOne.dfn(g.playerOne.at(host, "clash"))).toBe(9);
  expect(g.state.pendingChoices).toHaveLength(0);
});
it("a successful optional attachment gives +2 only after the choice", () => {
  const g = fixture();
  clash(g);
  const id = g.playerOne.at(weapon, "accessory").instanceId;
  play(g, id);
  expect(attack(g)).toBe(2);
  expect(g.playerOne.at(rank, "standby")).toBeDefined();
  answer(g);
  expect(g.state.cards[id].attachedTo).toBe(g.playerOne.at(host, "clash").instanceId);
  expect(attack(g)).toBe(4);
  expect(g.playerOne.at(rank, "oblivion")).toBeDefined();
  expect(
    g.playerOne.instances(resource).filter((c) => c.zone === "resource" && c.ready),
  ).toHaveLength(5);
});
it("declining the second attachment still gives the Badge bonus", () => {
  const g = fixture();
  clash(g);
  const id = g.playerOne.at(weapon, "accessory").instanceId;
  play(g, id);
  answer(g, false);
  expect(attack(g)).toBe(3);
  expect(g.state.cards[id].attachedTo).toBeUndefined();
});
it("existing Weapons do not count toward the final bonus", () => {
  const g = fixture(wide);
  attach(g, g.playerOne.at(previous, "accessory").instanceId);
  clash(g);
  play(g, g.playerOne.at(weapon, "accessory").instanceId);
  answer(g);
  expect(
    Object.values(g.state.cards).filter(
      (c) => c.attachedTo === g.playerOne.at(host, "clash").instanceId,
    ),
  ).toHaveLength(3);
  expect(attack(g)).toBe(4);
});
it("a full ordinary host creates an unattached Badge and gives no bonus", () => {
  const g = fixture();
  attach(g, g.playerOne.at(previous, "accessory").instanceId);
  clash(g);
  play(g, g.playerOne.at(weapon, "accessory").instanceId);
  expect(badges(g)[0].zone).toBe("accessory");
  expect(badges(g)[0].attachedTo).toBeUndefined();
  expect(attack(g)).toBe(2);
  expect(g.state.pendingChoices).toHaveLength(0);
});
it("an existing Badge can allow the optional Weapon after a failed new Badge attachment", () => {
  const g = fixture();
  g.playerOne.play(moxie);
  settle(g);
  attach(g, badges(g)[0].instanceId);
  clash(g);
  play(g, g.playerOne.at(weapon, "accessory").instanceId);
  answer(g);
  expect(badges(g).filter((c) => c.attachedTo)).toHaveLength(1);
  expect(badges(g).filter((c) => !c.attachedTo)).toHaveLength(1);
  expect(attack(g)).toBe(3);
});
it("an opponent's Weapon can attach without changing its controller", () => {
  const g = fixture();
  clash(g);
  const id = g.playerTwo.at(weapon, "accessory").instanceId;
  play(g, id);
  answer(g);
  expect(g.state.cards[id].attachedTo).toBe(g.playerOne.at(host, "clash").instanceId);
  expect(g.state.cards[id].controller).toBe("player-two");
  expect(attack(g)).toBe(4);
});
it("a Contender Weapon cannot attach to the Clash host", () => {
  const g = fixture();
  clash(g);
  play(g, g.playerOne.at(contenderWeapon, "accessory").instanceId);
  expect(attack(g)).toBe(3);
  expect(g.playerOne.at(contenderWeapon, "accessory").attachedTo).toBeUndefined();
  expect(g.state.pendingChoices).toHaveLength(0);
});
it.each(["contender", "enemy", "affiliation", "cost", "missing", "already attached"])(
  "rejects an invalid %s declaration before mutation",
  (reason) => {
    const contender = reason === "contender" ? { ...hero, affiliation: "rogue" as const } : hero;
    const g = fixture(host, contender);
    let weaponId: string | undefined;
    if (reason === "already attached") {
      weaponId = g.playerOne.at(previous, "accessory").instanceId;
      attach(g, weaponId);
    }
    clash(g);
    const targetId =
      reason === "enemy"
        ? g.playerTwo.at(host, "clash").instanceId
        : reason === "affiliation"
          ? g.playerOne.at(other, "clash").instanceId
          : reason === "missing"
            ? undefined
            : g.playerOne.at(host, "clash").instanceId;
    if (reason === "cost") weaponId = g.playerOne.at(expensive, "accessory").instanceId;
    const before = structuredClone(g.state);
    expect(
      g.fail({
        type: "playCard",
        playerId: "player-one",
        cardId: g.playerOne.at(rank, "hand").instanceId,
        targetId,
        ...(weaponId ? { targetIds: [weaponId] } : {}),
      }),
    ).toBeTruthy();
    expect(g.state).toEqual(before);
  },
);
it("losing the declared optional Weapon stops the governing effect", () => {
  const g = fixture();
  clash(g);
  const id = g.playerOne.at(weapon, "accessory").instanceId;
  start(g, id);
  g.playerTwo.respond(bounce, g.playerOne.at(weapon, "accessory"));
  settle(g);
  expect(g.state.cards[id].zone).toBe("hand");
  expect(attack(g)).toBe(2);
  expect(badges(g)).toHaveLength(0);
  expect(g.state.pendingChoices).toHaveLength(0);
});
it("losing the Clash target prevents token creation", () => {
  const g = fixture();
  clash(g);
  start(g, g.playerOne.at(weapon, "accessory").instanceId);
  g.playerTwo.respond(bounce, g.playerOne.at(host, "clash"));
  settle(g);
  expect(g.playerOne.at(host, "hand")).toBeDefined();
  expect(badges(g)).toHaveLength(0);
  expect(g.playerOne.at(weapon, "accessory").attachedTo).toBeUndefined();
});
it("negation creates no Badge and attaches no Weapon", () => {
  const g = fixture();
  clash(g);
  start(g, g.playerOne.at(weapon, "accessory").instanceId);
  g.playerTwo.respond(negate);
  settle(g);
  expect(badges(g)).toHaveLength(0);
  expect(attack(g)).toBe(2);
});
it("save and restore retains the unresolved attachment choice", () => {
  const g = fixture();
  clash(g);
  play(g, g.playerOne.at(weapon, "accessory").instanceId);
  const restored = Spec.fromState(structuredClone(g.state));
  answer(restored);
  expect(attack(restored)).toBe(4);
  expect(badges(restored)[0].attachedTo).toBe(restored.playerOne.at(host, "clash").instanceId);
});

it("the attack bonus expires at turn end while the Badge defense remains", () => {
  const g = fixture();
  clash(g);
  play(g, g.playerOne.at(weapon, "accessory").instanceId);
  answer(g);
  g.clashToDamage();
  settle(g);
  g.playerOne.endTurn();
  settle(g);
  g.playerTwo.turn("skip");
  expect(attack(g)).toBe(2);
  expect(g.playerOne.dfn(g.playerOne.at(host, "clash"))).toBe(9);
  expect(badges(g)[0].attachedTo).toBe(g.playerOne.at(host, "clash").instanceId);
});
it("an unpaid black pip rejects the play before token creation", () => {
  const g = fixture(host, hero, 0);
  clash(g);
  const before = structuredClone(g.state);
  expect(g.playerOne.playFail(rank, g.playerOne.at(host, "clash"))).toBeTruthy();
  expect(g.state).toEqual(before);
  expect(badges(g)).toHaveLength(0);
});
