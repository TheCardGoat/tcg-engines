import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type {
  AcAccessoryCard,
  AcActionCard,
  AcClashCard,
  AcContenderCard,
  AcTarget,
} from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";

const quick = getCard("ac-ac3-029");
const hero: AcContenderCard = {
  id: "quick-hero",
  name: "Hero",
  cardType: "contender",
  colors: [],
  health: 30,
  attack: 0,
  defense: 0,
};
const body: AcClashCard = {
  id: "quick-body",
  name: "Attacked Clash",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 2,
  defense: 20,
};
const other: AcClashCard = { ...body, id: "quick-other", name: "Other Host" };
const weapon: Extract<AcAccessoryCard, { subtype: "weapon" }> = {
  id: "quick-weapon",
  name: "Weapon",
  cardType: "accessory",
  subtype: "weapon",
  colors: ["green"],
  cost: { total: 0 },
  attachCost: { green: 9 },
  abilities: [
    { kind: "static", text: "+3/+2", statMod: { target: { type: "self" }, attack: 3, defense: 2 } },
  ],
};
const secondWeapon: AcAccessoryCard = {
  ...weapon,
  id: "quick-second-weapon",
  name: "Second Weapon",
  attachCost: {},
};
const relic: AcAccessoryCard = {
  id: "quick-relic",
  name: "Relic",
  cardType: "accessory",
  subtype: "relic",
  colors: [],
  cost: { total: 0 },
};
const resource: AcActionCard = {
  id: "quick-resource",
  name: "Resource",
  cardType: "action",
  subtype: "basic",
  colors: ["black"],
  cost: { total: 0 },
  effects: [],
};
const anyCard: AcTarget = { type: "card", zones: ["clash", "accessory"], chosen: true };
const bounce: AcActionCard = {
  ...resource,
  id: "quick-bounce",
  name: "Bounce",
  subtype: "quick",
  counterTags: ["counter-play"],
  effects: [{ type: "returnToHand", target: anyCard }],
};
const negate: AcActionCard = {
  ...bounce,
  id: "quick-negate",
  name: "Negate",
  effects: [{ type: "negate" }],
};
const control: AcActionCard = {
  ...bounce,
  id: "quick-control",
  name: "Control",
  effects: [{ type: "takeControl", target: anyCard }],
};
const moveWeapon: AcActionCard = {
  ...bounce,
  id: "quick-move",
  name: "Move Weapon",
  effects: [
    {
      type: "attach",
      weapon: {
        type: "declared",
        index: 0,
        selector: { type: "card", cardTypes: ["accessory"], subtypes: ["weapon"] },
      },
      host: {
        type: "declared",
        index: 1,
        selector: { type: "card", cardTypes: ["clash"], zones: ["clash"] },
      },
    },
  ],
};
function game(
  selectedWeapon: AcAccessoryCard = weapon,
  attached: "none" | "other" | "same" | "occupied" = "none",
) {
  const g = Spec.fromFixture({
    activePlayer: "player-two",
    turnNumber: 4,
    definitions: [
      hero,
      body,
      other,
      selectedWeapon,
      secondWeapon,
      relic,
      resource,
      bounce,
      negate,
      control,
      moveWeapon,
    ],
    playerOne: {
      contender: hero,
      clash: [body],
      hand: [bounce, negate, control, moveWeapon],
      accessory: [secondWeapon],
      resource: [resource],
    },
    playerTwo: {
      contender: hero,
      clash: [{ card: body, ready: false }, other],
      accessory: [selectedWeapon, secondWeapon, relic],
      hand: [quick],
      resource: [resource],
    },
  });
  if (attached === "other" || attached === "same")
    g.playerTwo.attach(
      g.playerTwo.at(selectedWeapon, "accessory"),
      attached === "same" ? g.playerTwo.at(body, "clash") : g.playerTwo.at(other, "clash"),
    );
  if (attached === "occupied")
    g.playerTwo.attach(g.playerTwo.at(secondWeapon, "accessory"), g.playerTwo.at(body, "clash"));
  g.playerTwo.endTurn();
  g.playerOne.passRound();
  g.playerOne.attack(g.playerOne.at(body, "clash"), g.playerTwo.at(body, "clash"));
  return g;
}
function settle(g: Spec) {
  while (g.state.responseWindow && !g.state.pendingChoices.length)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function play(g: Spec, selectedWeapon = weapon) {
  const card = Object.values(g.state.cards).find(
    (c) =>
      c.owner === "player-two" &&
      c.definitionId === selectedWeapon.id &&
      (c.zone === "accessory" || c.zone === "clash"),
  );
  if (!card) throw new Error("Missing Weapon");
  g.playerTwo.respond(quick, card, [g.playerTwo.at(body, "clash")]);
  return card;
}
it("Quick Draw declares both targets, waives all attach pips, and unattaches after combat", () => {
  const g = game();
  const target = g.playerTwo.at(body, "clash");
  const w = play(g);
  settle(g);
  expect(w.attachedTo).toBe(target.instanceId);
  expect(w.zone).toBe("clash");
  expect(g.playerTwo.atk(target)).toBe(5);
  expect(g.playerTwo.dfn(target)).toBe(22);
  expect(g.playerTwo.at(resource, "resource").ready).toBe(false);
  expect(g.playerTwo.at(quick, "oblivion")).toBeDefined();
  expect(
    g.state.moveLog.some(
      (e) => e.public && e.type === "effect.attach" && e.message.includes("without paying"),
    ),
  ).toBe(true);
  g.clashToDamage();
  expect(g.state.clash).toBeNull();
  expect(w.attachedTo).toBeUndefined();
  expect(w.zone).toBe("accessory");
  expect(g.playerTwo.atk(target)).toBe(2);
  expect(g.playerTwo.dfn(target)).toBe(20);
  expect(
    g.state.moveLog.some(
      (e) => e.public && e.type === "effect.detach" && e.message.includes("Weapon"),
    ),
  ).toBe(true);
});
it.each(["other", "same"] as const)(
  "Quick Draw attaches a Weapon already on the %s host",
  (where) => {
    const free: AcAccessoryCard = { ...weapon, attachCost: {} };
    const g = game(free, where);
    const w = play(g, free);
    settle(g);
    expect(w.attachedTo).toBe(g.playerTwo.at(body, "clash").instanceId);
    expect(g.playerTwo.atk(g.playerTwo.at(other, "clash"))).toBe(2);
    g.clashToDamage();
    expect(w.attachedTo).toBeUndefined();
    expect(w.zone).toBe("accessory");
  },
);
it("Quick Draw cannot attach an additional Weapon to an occupied host", () => {
  const g = game(weapon, "occupied");
  const w = play(g);
  settle(g);
  expect(w.attachedTo).toBeUndefined();
  expect(g.playerTwo.at(secondWeapon, "clash").attachedTo).toBe(
    g.playerTwo.at(body, "clash").instanceId,
  );
  g.clashToDamage();
  expect(g.playerTwo.at(secondWeapon, "clash").attachedTo).toBe(
    g.playerTwo.at(body, "clash").instanceId,
  );
});
it("Quick Draw respects a Weapon's printed host restriction", () => {
  const host: AcTarget = { type: "card", cardTypes: ["clash"], nameIncludes: "Other Host" };
  const restricted: AcAccessoryCard = {
    ...weapon,
    attachRestriction: { text: "Only Other Host", host },
  };
  const g = game(restricted);
  const w = play(g, restricted);
  settle(g);
  expect(w.attachedTo).toBeUndefined();
  g.clashToDamage();
  expect(w.zone).toBe("accessory");
});
it.each([
  "missing-weapon",
  "missing-host",
  "other-host",
  "enemy-weapon",
  "relic",
  "hand",
  "contender",
  "extra",
] as const)("Quick Draw rejects %s before payment", (kind) => {
  const g = game();
  const before = structuredClone(g.state);
  const w =
    kind === "missing-weapon"
      ? undefined
      : kind === "relic"
        ? g.playerTwo.at(relic, "accessory")
        : kind === "hand"
          ? g.playerTwo.at(quick, "hand")
          : kind === "enemy-weapon"
            ? g.playerOne.at(secondWeapon, "accessory")
            : g.playerTwo.at(weapon, "accessory");
  const target =
    kind === "other-host"
      ? g.playerTwo.at(other, "clash")
      : kind === "contender"
        ? g.playerTwo.contender()
        : g.playerTwo.at(body, "clash");
  expect(
    g.playerTwo.respondFail(
      quick,
      w,
      kind === "missing-host"
        ? undefined
        : kind === "extra"
          ? [target, g.playerTwo.at(other, "clash")]
          : [target],
    ),
  ).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("Quick Draw is not available when the opponent attacks a Contender", () => {
  const g = Spec.fromFixture({
    turnNumber: 2,
    definitions: [hero, body, weapon, resource],
    playerOne: { contender: hero, clash: [body] },
    playerTwo: {
      contender: hero,
      clash: [body],
      accessory: [weapon],
      hand: [quick],
      resource: [resource],
    },
  });
  g.playerOne.attack(g.playerOne.at(body, "clash"), g.playerTwo.contender());
  const before = structuredClone(g.state);
  expect(
    g.playerTwo.respondFail(quick, g.playerTwo.at(weapon, "accessory"), [
      g.playerTwo.at(body, "clash"),
    ]),
  ).toContain("response condition");
  expect(g.state).toEqual(before);
});
it("Quick Draw does nothing when negated", () => {
  const g = game();
  const w = play(g);
  g.playerOne.respond(negate);
  settle(g);
  expect(w.attachedTo).toBeUndefined();
  expect(w.detachAfterClash).toBeUndefined();
  expect(g.state.moveLog.some((e) => e.type === "effect.attach")).toBe(false);
});
it.each(["weapon", "host"] as const)(
  "Quick Draw rechecks the declared %s after a bounce response",
  (kind) => {
    const g = game();
    const w = play(g);
    g.playerOne.respond(bounce, kind === "weapon" ? w : g.playerTwo.at(body, "clash"));
    settle(g);
    expect(w.attachedTo).toBeUndefined();
    expect(g.state.moveLog.some((e) => e.type === "effect.attach")).toBe(false);
    if (g.state.clash) g.clashToDamage();
    expect(w.detachAfterClash).toBeUndefined();
  },
);
it("Quick Draw's delayed instruction still runs if the friendly Weapon target changes control before resolution", () => {
  const free: AcAccessoryCard = { ...weapon, attachCost: {} };
  const g = game(free, "other");
  const w = play(g, free);
  g.playerOne.respond(control, w);
  settle(g);
  expect(w.attachedTo).toBe(g.playerTwo.at(other, "clash").instanceId);
  expect(w.controller).toBe("player-one");
  g.clashToDamage();
  expect(w.attachedTo).toBeUndefined();
  expect(w.zone).toBe("accessory");
  expect(w.controller).toBe("player-one");
  expect(g.state.moveLog.find((e) => e.type === "effect.detach")?.playerId).toBe("player-two");
});
it("A saved Quick Draw Standby preserves both declarations", () => {
  const g = game();
  const w = play(g);
  const copy = Spec.fromState(structuredClone(g.state));
  settle(copy);
  expect(copy.state.cards[w.instanceId].attachedTo).toBe(
    copy.playerTwo.at(body, "clash").instanceId,
  );
  expect(w.attachedTo).toBeUndefined();
  copy.clashToDamage();
  expect(copy.state.cards[w.instanceId].attachedTo).toBeUndefined();
});
it("A saved delayed Quick Draw still unattaches exactly once at this Clash's end", () => {
  const g = game();
  const w = play(g);
  settle(g);
  const copy = Spec.fromState(structuredClone(g.state));
  copy.clashToDamage();
  expect(copy.state.cards[w.instanceId].attachedTo).toBeUndefined();
  expect(copy.state.cards[w.instanceId].detachAfterClash).toBeUndefined();
  expect(copy.state.moveLog.filter((e) => e.type === "effect.detach")).toHaveLength(1);
  expect(w.attachedTo).toBeDefined();
});
it("Quick Draw detaches at the end of a Clash canceled by removal of its attacker", () => {
  const leavingAttacker: AcActionCard = {
    ...bounce,
    id: "quick-leave-attacker",
    name: "Leave Attacker",
    effects: [{ type: "returnToHand", target: { type: "attacking" } }],
  };
  const onAttach: AcAccessoryCard = {
    ...weapon,
    abilities: [
      {
        kind: "triggered",
        text: "Return the attacker",
        trigger: { event: "attached" },
        effects: leavingAttacker.effects,
      },
    ],
  };
  const g = game(onAttach);
  const w = play(g, onAttach);
  settle(g);
  expect(g.state.clash).toBeNull();
  expect(w.attachedTo).toBeUndefined();
  expect(w.zone).toBe("accessory");
  expect(g.state.moveLog.filter((e) => e.type === "effect.detach")).toHaveLength(1);
});
it("Quick Draw's delayed instruction follows a Weapon moved to another host while still in play", () => {
  const moving: AcAccessoryCard = {
    ...weapon,
    abilities: [
      {
        kind: "triggered",
        text: "Move to Other Host",
        trigger: { event: "attached" },
        oncePerTurn: true,
        effects: [
          {
            type: "attach",
            weapon: { type: "source" },
            host: {
              type: "card",
              controller: "friendly",
              cardTypes: ["clash"],
              zones: ["clash"],
              nameIncludes: "Other Host",
            },
          },
        ],
      },
    ],
  };
  const g = game(moving);
  const w = play(g, moving);
  settle(g);
  expect(w.attachedTo).toBe(g.playerTwo.at(other, "clash").instanceId);
  expect(w.detachAfterClash).toHaveLength(1);
  g.clashToDamage();
  expect(w.attachedTo).toBeUndefined();
  expect(w.zone).toBe("accessory");
});
it("Quick Draw forgets a Weapon that leaves play and reenters before Clash end", () => {
  const returning: AcAccessoryCard = {
    ...weapon,
    abilities: [
      {
        kind: "triggered",
        text: "When attached to Attacked Clash, return and put this Weapon on Other Host",
        trigger: { event: "attached" },
        condition: { type: "hostNameIncludes", nameIncludes: body.name },
        oncePerTurn: true,
        effects: [
          { type: "returnToHand", target: { type: "source" } },
          {
            type: "tutor",
            controller: "friendly",
            target: { type: "source" },
            destination: "accessoryZone",
          },
          {
            type: "attach",
            weapon: { type: "source" },
            host: {
              type: "card",
              controller: "friendly",
              cardTypes: ["clash"],
              zones: ["clash"],
              nameIncludes: "Other Host",
            },
          },
        ],
      },
    ],
  };
  const g = game(returning);
  const w = play(g, returning);
  settle(g);
  expect(w.attachedTo).toBe(g.playerTwo.at(other, "clash").instanceId);
  expect(w.detachAfterClash).toBeUndefined();
  g.clashToDamage();
  expect(w.attachedTo).toBe(g.playerTwo.at(other, "clash").instanceId);
  expect(g.state.moveLog.some((e) => e.type === "effect.detach")).toBe(false);
});
it("The normal attach action can move an attached Weapon without a free-attach effect", () => {
  const free: AcAccessoryCard = { ...weapon, attachCost: {} };
  const g = Spec.fromFixture({
    definitions: [hero, body, other, free],
    playerOne: { contender: hero, clash: [body, other], accessory: [free] },
  });
  const w = g.playerOne.at(free, "accessory");
  g.playerOne.attach(w, g.playerOne.at(body, "clash"));
  g.playerOne.attach(w, g.playerOne.at(other, "clash"));
  expect(w.attachedTo).toBe(g.playerOne.at(other, "clash").instanceId);
  expect(g.playerOne.atk(g.playerOne.at(body, "clash"))).toBe(2);
  expect(g.playerOne.atk(g.playerOne.at(other, "clash"))).toBe(5);
  g.playerOne.attach(w, g.playerOne.at(other, "clash"));
  expect(w.attachedTo).toBe(g.playerOne.at(other, "clash").instanceId);
});
it("Normal reattachment applies global attach discounts to Weapons already in the Clash Zone", () => {
  const discounted: AcAccessoryCard = { ...weapon, attachCost: { black: 2 } };
  const helper: AcClashCard = {
    ...other,
    id: "quick-discount",
    name: "Discount Host",
    abilities: [
      {
        kind: "static",
        text: "Attach costs of Weapons you control are reduced by two black",
        attachCostReduction: { color: "black", amount: 2 },
      },
    ],
  };
  const g = Spec.fromFixture({
    definitions: [hero, body, helper, discounted],
    playerOne: { contender: hero, clash: [body, helper], accessory: [discounted] },
  });
  const w = g.playerOne.at(discounted, "accessory");
  g.playerOne.attach(w, g.playerOne.at(body, "clash"));
  g.playerOne.attach(w, g.playerOne.at(helper, "clash"));
  expect(w.attachedTo).toBe(g.playerOne.at(helper, "clash").instanceId);
});
it("Normal reattachment rejects an occupied host without removing the old attachment", () => {
  const free: AcAccessoryCard = { ...weapon, attachCost: {} };
  const g = Spec.fromFixture({
    definitions: [hero, body, other, free, secondWeapon],
    playerOne: { contender: hero, clash: [body, other], accessory: [free, secondWeapon] },
  });
  const w = g.playerOne.at(free, "accessory");
  g.playerOne.attach(w, g.playerOne.at(body, "clash"));
  g.playerOne.attach(g.playerOne.at(secondWeapon, "accessory"), g.playerOne.at(other, "clash"));
  const before = structuredClone(g.state);
  expect(g.playerOne.attachFail(w, g.playerOne.at(other, "clash"))).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("Normal reattachment requires another full attach payment", () => {
  const paid: AcAccessoryCard = { ...weapon, attachCost: { black: 2 } };
  const g = Spec.fromFixture({
    definitions: [hero, body, other, paid, resource],
    playerOne: {
      contender: hero,
      clash: [body, other],
      accessory: [paid],
      resource: [resource, resource, resource, resource],
    },
  });
  const w = g.playerOne.at(paid, "accessory");
  g.playerOne.attach(w, g.playerOne.at(body, "clash"));
  g.playerOne.attach(w, g.playerOne.at(other, "clash"));
  expect(w.attachedTo).toBe(g.playerOne.at(other, "clash").instanceId);
  expect(
    Object.values(g.state.cards).filter(
      (c) => c.owner === "player-one" && c.zone === "resource" && c.ready,
    ),
  ).toHaveLength(0);
  const before = structuredClone(g.state);
  expect(g.playerOne.attachFail(w, g.playerOne.at(body, "clash"))).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("Quick Draw's delayed unattachment keeps its original controller after an Attach observer takes the Weapon", () => {
  const thief: AcContenderCard = {
    ...hero,
    id: "quick-thief",
    name: "Thief",
    abilities: [
      {
        kind: "triggered",
        text: "Take attached opposing Weapon",
        trigger: { event: "attached" },
        observer: { controller: "opponent", cardTypes: ["accessory"] },
        effects: [{ type: "takeControl", target: { type: "eventCard" } }],
      },
    ],
  };
  const g = Spec.fromFixture({
    turnNumber: 2,
    definitions: [thief, hero, body, weapon, resource],
    playerOne: { contender: thief, clash: [body] },
    playerTwo: {
      contender: hero,
      clash: [{ card: body, ready: false }],
      accessory: [weapon],
      hand: [quick],
      resource: [resource],
    },
  });
  g.playerOne.attack(g.playerOne.at(body, "clash"), g.playerTwo.at(body, "clash"));
  const w = play(g);
  settle(g);
  expect(w.controller).toBe("player-one");
  expect(w.attachedTo).toBe(g.playerTwo.at(body, "clash").instanceId);
  g.clashToDamage();
  expect(w.attachedTo).toBeUndefined();
  expect(g.state.moveLog.find((e) => e.type === "effect.detach")?.playerId).toBe("player-two");
});
it.each(["opponent", "wrong-type", "wrong-color"] as const)(
  "Attach observers reject a %s Weapon event",
  (filter) => {
    const observer: AcContenderCard = {
      ...hero,
      id: `quick-observer-${filter}`,
      name: "Attach Observer",
      abilities: [
        {
          kind: "triggered",
          text: "Gain two health on matching attachment",
          trigger: { event: "attached" },
          observer:
            filter === "opponent"
              ? { controller: "opponent" }
              : filter === "wrong-type"
                ? { cardTypes: ["clash"] }
                : { colors: ["blue"] },
          effects: [{ type: "gainHealth", controller: "friendly", amount: 2 }],
        },
      ],
    };
    const g = Spec.fromFixture({
      turnNumber: 2,
      definitions: [hero, observer, body, weapon, resource],
      playerOne: { contender: hero, clash: [body] },
      playerTwo: {
        contender: observer,
        health: 20,
        clash: [{ card: body, ready: false }],
        accessory: [weapon],
        hand: [quick],
        resource: [resource],
      },
    });
    g.playerOne.attack(g.playerOne.at(body, "clash"), g.playerTwo.at(body, "clash"));
    play(g);
    settle(g);
    expect(g.playerTwo.health()).toBe(20);
  },
);
it("An ordinary host Attach trigger still fires only when a Weapon attaches to that host", () => {
  const host: AcClashCard = {
    ...body,
    abilities: [
      {
        kind: "triggered",
        text: "Gain two health on this host's attachment",
        trigger: { event: "attached" },
        effects: [{ type: "gainHealth", controller: "friendly", amount: 2 }],
      },
    ],
  };
  const g = Spec.fromFixture({
    turnNumber: 2,
    definitions: [hero, host, other, weapon, resource],
    playerOne: { contender: hero, clash: [host], health: 20 },
    playerTwo: {
      contender: hero,
      clash: [{ card: host, ready: false }, other],
      health: 20,
      accessory: [weapon],
      hand: [quick],
      resource: [resource],
    },
  });
  g.playerOne.attack(g.playerOne.at(host, "clash"), g.playerTwo.at(host, "clash"));
  play(g);
  settle(g);
  expect(g.playerTwo.health()).toBe(22);
  expect(g.playerOne.health()).toBe(20);
});
