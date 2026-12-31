import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type {
  AcActionCard,
  AcAccessoryCard,
  AcClashCard,
  AcContenderCard,
} from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const metal = getCard("ac-ac3-132");
const hero: AcContenderCard = {
  id: "metal-hero",
  name: "Hero",
  cardType: "contender",
  colors: [],
  health: 30,
  attack: 0,
  defense: 0,
};
const body: AcClashCard = {
  id: "metal-body",
  name: "Body",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 2,
  defense: 10,
};
const other: AcClashCard = { ...body, id: "metal-other", name: "Other Host" };
const weapon: Extract<AcAccessoryCard, { subtype: "weapon" }> = {
  id: "metal-weapon",
  name: "Weapon",
  cardType: "accessory",
  subtype: "weapon",
  colors: [],
  cost: { total: 3 },
  attachCost: { red: 9 },
  abilities: [
    { kind: "static", text: "+3/+2", statMod: { target: { type: "self" }, attack: 3, defense: 2 } },
  ],
};
const action: AcActionCard = {
  id: "metal-action",
  name: "Damage",
  cardType: "action",
  subtype: "basic",
  colors: [],
  cost: { total: 0 },
  effects: [
    {
      type: "dealDamage",
      target: { type: "card", cardTypes: ["clash"], zones: ["clash"], chosen: true },
      amount: 1,
      damageType: "non-clash",
    },
  ],
};
const cancel: AcActionCard = {
  ...action,
  id: "metal-cancel",
  name: "Cancel",
  subtype: "quick",
  counterTags: ["counter-trap"],
  effects: [{ type: "negate" }],
};
const bounce: AcActionCard = {
  ...cancel,
  id: "metal-bounce",
  name: "Bounce",
  effects: [
    {
      type: "returnToHand",
      target: { type: "card", zones: ["clash", "accessory", "standby"], chosen: true },
    },
  ],
};
const reset: AcActionCard = {
  ...bounce,
  id: "metal-reset",
  name: "Reset Host",
  effects: [
    ...bounce.effects,
    {
      type: "tutor",
      controller: "opponent",
      target: { type: "card", controller: "any", names: [body.name], zones: ["hand"] },
      destination: "clash",
    },
  ],
};
const steal: AcActionCard = {
  ...cancel,
  id: "metal-steal",
  name: "Steal",
  effects: [
    { type: "takeControl", target: { type: "card", zones: ["clash", "accessory"], chosen: true } },
  ],
};
const multi: AcActionCard = {
  ...action,
  id: "metal-multi",
  name: "Two Targets",
  effects: [0, 1].map((index) => ({
    type: "dealDamage",
    target: {
      type: "declared",
      index,
      selector: { type: "card", cardTypes: ["clash"], zones: ["clash"] },
    },
    amount: 1,
    damageType: "non-clash",
  })),
};
function game(
  w: AcAccessoryCard = weapon,
  resources = 2,
  setOnTurn = 1,
  played: AcActionCard = action,
) {
  return Spec.fromFixture({
    turnNumber: 3,
    definitions: [
      hero,
      body,
      other,
      weapon,
      w,
      action,
      cancel,
      bounce,
      reset,
      steal,
      multi,
      played,
    ],
    playerOne: { contender: hero, clash: [body], hand: [played, cancel, bounce, reset, steal] },
    playerTwo: {
      contender: hero,
      clash: [body, other],
      resource: Array.from({ length: resources }, () => metal),
      accessory: [w, { card: metal, faceDown: true, setOnTurn }],
    },
  });
}
function begin(g: Spec, played = action) {
  return g.playerOne.play(played, g.playerTwo.at(body, "clash"));
}
function settle(g: Spec) {
  for (let i = 0; i < 32 && g.state.responseWindow && !g.state.pendingChoices.length; i++)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function answer(g: Spec, index = 1) {
  const choice = g.state.pendingChoices[0]!;
  g.run({
    type: "resolveChoice",
    playerId: choice.playerId,
    choiceId: choice.id,
    optionId: String(index),
  });
  settle(g);
}
it("attaches a cost-three Weapon to the captured Clash target without paying its attach cost", () => {
  const g = game();
  begin(g);
  const w = g.playerTwo.at(weapon, "accessory");
  const host = g.playerTwo.at(body, "clash");
  g.playerTwo.respond(metal, w);
  settle(g);
  expect(w.attachedTo).toBe(host.instanceId);
  expect(g.playerTwo.atk(host)).toBe(5);
  expect(g.playerTwo.dfn(host)).toBe(11);
  expect(g.playerTwo.at(metal, "oblivion").zone).toBe("oblivion");
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(
    g.state.moveLog.some((e) => e.type === "effect.attach" && e.message.includes("without paying")),
  ).toBe(true);
});
it("rejects a played card with no Clash target before paying", () => {
  const empty: AcActionCard = { ...action, id: "metal-empty", effects: [] };
  const g = game(weapon, 2, 1, empty);
  g.playerOne.play(empty);
  expect(g.playerTwo.respondFail(metal, g.playerTwo.at(weapon, "accessory"))).not.toBe("");
  expect(g.playerTwo.at(metal, "accessory").faceDown).toBe(true);
});
it("rejects a card targeting the opposing player's Clash", () => {
  const g = game();
  g.playerOne.play(action, g.playerOne.at(body, "clash"));
  expect(g.playerTwo.respondFail(metal, g.playerTwo.at(weapon, "accessory"))).not.toBe("");
});
it("requires exactly one declared Weapon", () => {
  const g = game();
  begin(g);
  expect(g.playerTwo.respondFail(metal)).not.toBe("");
  expect(
    g.playerTwo.respondFail(metal, g.playerTwo.at(weapon, "accessory"), [
      g.playerTwo.at(body, "clash"),
    ]),
  ).not.toBe("");
});
it("rejects cost-four Weapons before resource payment", () => {
  const costly = { ...weapon, id: "metal-costly", cost: { total: 4 } };
  const g = game(costly);
  begin(g);
  expect(g.playerTwo.respondFail(metal, g.playerTwo.at(costly, "accessory"))).not.toBe("");
  expect(Object.values(g.state.cards).filter((c) => c.zone === "resource" && c.ready)).toHaveLength(
    2,
  );
});
it("a Contender Weapon is a legal Weapon reference but cannot attach to the Clash host", () => {
  const w: AcAccessoryCard = {
    ...weapon,
    id: "metal-contender-weapon",
    subtype: "contender-weapon",
  };
  const g = game(w);
  begin(g);
  const selected = g.playerTwo.at(w, "accessory");
  g.playerTwo.respond(metal, selected);
  settle(g);
  expect(selected.attachedTo).toBeUndefined();
  expect(g.zone(selected)).toBe("accessory");
});
for (const [resources, setOnTurn] of [
  [1, 1],
  [2, 3],
])
  it(`rejects resources=${resources}, setOnTurn=${setOnTurn}`, () => {
    const g = game(weapon, resources, setOnTurn);
    begin(g);
    expect(g.playerTwo.respondFail(metal, g.playerTwo.at(weapon, "accessory"))).not.toBe("");
  });
it("negating Metal Manipulation prevents attachment but the answered Action still resolves", () => {
  const g = game();
  begin(g);
  const w = g.playerTwo.at(weapon, "accessory");
  g.playerTwo.respond(metal, w);
  g.playerOne.respond(cancel);
  settle(g);
  expect(w.attachedTo).toBeUndefined();
  expect(g.playerTwo.dfn(g.playerTwo.at(body, "clash"))).toBe(9);
});
it("a removed host is not replaced with another friendly Clash", () => {
  const g = game();
  begin(g);
  const w = g.playerTwo.at(weapon, "accessory");
  g.playerTwo.respond(metal, w);
  g.playerOne.respond(bounce, g.playerTwo.at(body, "clash"));
  settle(g);
  expect(w.attachedTo).toBeUndefined();
  expect(g.playerTwo.atk(g.playerTwo.at(other, "clash"))).toBe(2);
});
it("a host that leaves and returns is a new object and cannot receive the Weapon", () => {
  const g = game();
  begin(g);
  const w = g.playerTwo.at(weapon, "accessory");
  g.playerTwo.respond(metal, w);
  g.playerOne.respond(reset, g.playerTwo.at(body, "clash"));
  settle(g);
  expect(g.playerTwo.at(body, "clash").zone).toBe("clash");
  expect(w.attachedTo).toBeUndefined();
  expect(g.playerTwo.dfn(g.playerTwo.at(body, "clash"))).toBe(10);
});
it("a removed Weapon cannot attach", () => {
  const g = game();
  begin(g);
  const w = g.playerTwo.at(weapon, "accessory");
  g.playerTwo.respond(metal, w);
  g.playerOne.respond(bounce, w);
  settle(g);
  expect(g.zone(w)).toBe("hand");
  expect(w.attachedTo).toBeUndefined();
});
it("stealing the Weapon in response makes it ineligible", () => {
  const g = game();
  begin(g);
  const w = g.playerTwo.at(weapon, "accessory");
  g.playerTwo.respond(metal, w);
  g.playerOne.respond(steal, w);
  settle(g);
  expect(w.controller).toBe("player-one");
  expect(w.attachedTo).toBeUndefined();
});
it("stealing the host in response makes it ineligible", () => {
  const g = game();
  begin(g);
  const w = g.playerTwo.at(weapon, "accessory");
  g.playerTwo.respond(metal, w);
  g.playerOne.respond(steal, g.playerTwo.at(body, "clash"));
  settle(g);
  expect(w.attachedTo).toBeUndefined();
});
it("removing the answered Action does not erase its captured Clash target", () => {
  const g = game();
  const played = begin(g);
  const w = g.playerTwo.at(weapon, "accessory");
  g.playerTwo.respond(metal, w);
  g.playerOne.respond(bounce, played);
  settle(g);
  expect(g.zone(played)).toBe("hand");
  expect(w.attachedTo).toBe(g.playerTwo.at(body, "clash").instanceId);
  expect(g.playerTwo.dfn(g.playerTwo.at(body, "clash"))).toBe(12);
});
it("saved Standby preserves the original play's target binding", () => {
  const g = game();
  begin(g);
  g.playerTwo.respond(metal, g.playerTwo.at(weapon, "accessory"));
  const copy = Spec.fromState(structuredClone(g.state));
  settle(copy);
  expect(copy.playerTwo.at(weapon, "clash").attachedTo).toBe(
    copy.playerTwo.at(body, "clash").instanceId,
  );
});
it("multiple qualifying targets let the Trap controller choose the host", () => {
  const g = game(weapon, 2, 1, multi);
  g.playerOne.play(multi, g.playerTwo.at(body, "clash"), undefined, [
    g.playerTwo.at(other, "clash"),
  ]);
  const w = g.playerTwo.at(weapon, "accessory");
  g.playerTwo.respond(metal, w);
  settle(g);
  expect(w.attachedTo).toBeUndefined();
  expect(g.state.pendingChoices[0]?.playerId).toBe("player-two");
  answer(g);
  expect(w.attachedTo).toBe(g.playerTwo.at(other, "clash").instanceId);
});
it("saved host choice retains the captured targets and declared Weapon", () => {
  const g = game(weapon, 2, 1, multi);
  g.playerOne.play(multi, g.playerTwo.at(body, "clash"), undefined, [
    g.playerTwo.at(other, "clash"),
  ]);
  g.playerTwo.respond(metal, g.playerTwo.at(weapon, "accessory"));
  settle(g);
  const copy = Spec.fromState(structuredClone(g.state));
  answer(copy, 0);
  expect(copy.playerTwo.at(weapon, "clash").attachedTo).toBe(
    copy.playerTwo.at(body, "clash").instanceId,
  );
});

it("an occupied captured host does not redirect the Weapon to another Clash", () => {
  const setup: AcActionCard = {
    ...action,
    id: "metal-setup",
    name: "Setup",
    effects: [
      {
        type: "attach",
        weapon: { type: "card", controller: "opponent", subtypes: ["weapon"], chosen: true },
        host: {
          type: "card",
          controller: "opponent",
          cardTypes: ["clash"],
          names: [body.name],
          zones: ["clash"],
        },
      },
    ],
  };
  const occupiedWeapon = { ...weapon, id: "metal-occupied-weapon", name: "Occupied Weapon" };
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [hero, action, setup, body, other, weapon, occupiedWeapon],
    playerOne: { contender: hero, hand: [setup, action] },
    playerTwo: {
      contender: hero,
      clash: [body, other],
      resource: [metal, metal],
      accessory: [weapon, occupiedWeapon, { card: metal, faceDown: true, setOnTurn: 1 }],
    },
  });
  const blocker = g.playerTwo.at(occupiedWeapon, "accessory");
  g.playerOne.play(setup, blocker);
  settle(g);
  const selected = g.playerTwo.at(weapon, "accessory");
  begin(g);
  g.playerTwo.respond(metal, selected);
  settle(g);
  expect(selected.attachedTo).toBeUndefined();
  expect(blocker.attachedTo).toBe(g.playerTwo.at(body, "clash").instanceId);
});
it("Metal Manipulation can move a Weapon already attached to another friendly Clash", () => {
  const setup: AcActionCard = {
    ...action,
    id: "metal-setup-other",
    name: "Setup",
    effects: [
      {
        type: "attach",
        weapon: { type: "card", controller: "opponent", subtypes: ["weapon"], chosen: true },
        host: {
          type: "card",
          controller: "opponent",
          cardTypes: ["clash"],
          names: [other.name],
          zones: ["clash"],
        },
      },
    ],
  };
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [hero, action, setup, body, other, weapon],
    playerOne: { contender: hero, hand: [setup, action] },
    playerTwo: {
      contender: hero,
      clash: [body, other],
      resource: [metal, metal],
      accessory: [weapon, { card: metal, faceDown: true, setOnTurn: 1 }],
    },
  });
  const selected = g.playerTwo.at(weapon, "accessory");
  g.playerOne.play(setup, selected);
  settle(g);
  expect(selected.attachedTo).toBe(g.playerTwo.at(other, "clash").instanceId);
  begin(g);
  g.playerTwo.respond(metal, selected);
  settle(g);
  expect(selected.attachedTo).toBe(g.playerTwo.at(body, "clash").instanceId);
  expect(g.playerTwo.atk(g.playerTwo.at(other, "clash"))).toBe(2);
});
it("host choice can be answered only by the Trap controller", () => {
  const g = game(weapon, 2, 1, multi);
  g.playerOne.play(multi, g.playerTwo.at(body, "clash"), undefined, [
    g.playerTwo.at(other, "clash"),
  ]);
  g.playerTwo.respond(metal, g.playerTwo.at(weapon, "accessory"));
  settle(g);
  const choice = g.state.pendingChoices[0]!;
  expect(
    g.fail({ type: "resolveChoice", playerId: "player-one", choiceId: choice.id, optionId: "0" }),
  ).not.toBe("");
});
