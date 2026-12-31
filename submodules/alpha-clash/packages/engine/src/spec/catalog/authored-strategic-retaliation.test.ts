import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type {
  AcAccessoryCard,
  AcActionCard,
  AcClashCard,
  AcContenderCard,
} from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const trap = getCard("ac-ac5-026");
const hero: AcContenderCard = {
  id: "strategic-hero",
  name: "Hero",
  cardType: "contender",
  affiliation: "alpha-hunter",
  colors: ["black"],
  health: 40,
  attack: 0,
  defense: 0,
};
const black: AcActionCard = {
  id: "strategic-black",
  name: "Black",
  cardType: "action",
  subtype: "basic",
  colors: ["black"],
  cost: { total: 0 },
  effects: [],
};
const host: AcClashCard = {
  id: "strategic-host",
  name: "Host",
  cardType: "clash",
  affiliation: "alpha-hunter",
  colors: ["black"],
  cost: { total: 2 },
  attack: 1,
  defense: 8,
};
const revived: AcClashCard = {
  ...host,
  id: "strategic-revived",
  name: "Revived",
  abilities: [
    {
      kind: "triggered",
      text: "Trigger - Enter: Draw a card.",
      trigger: { event: "enterPlay" },
      effects: [{ type: "draw", controller: "friendly", amount: 1 }],
    },
  ],
};
const costly: AcClashCard = { ...host, id: "strategic-costly", cost: { total: 3 } };
const rogue: AcClashCard = { ...host, id: "strategic-rogue", affiliation: "rogue" };
const exclusive: AcClashCard = {
  ...host,
  id: "strategic-exclusive",
  name: "Exclusive",
  keywords: ["exclusive"],
};
const weapon: AcAccessoryCard = {
  id: "strategic-weapon",
  name: "Weapon",
  cardType: "accessory",
  subtype: "weapon",
  colors: ["black"],
  cost: { total: 0 },
  attachCost: {},
};
const target = { type: "card", zones: ["clash"], cardTypes: ["clash"], chosen: true } as const;
const send: AcActionCard = {
  ...black,
  id: "strategic-send",
  effects: [{ type: "sendToOblivion", target }],
};
const quickSend: AcActionCard = {
  ...send,
  id: "strategic-quick-send",
  subtype: "quick",
  counterTags: ["counter-play"],
};
const suppress: AcActionCard = {
  ...black,
  id: "strategic-suppress",
  effects: [{ type: "suppressAbilities", target }],
};
const basicDetach: AcActionCard = {
  ...black,
  id: "strategic-basic-detach",
  effects: [
    {
      type: "detach",
      target: { type: "card", cardTypes: ["accessory"], zones: ["clash"], chosen: true },
    },
  ],
};
const sacrifice: AcActionCard = {
  ...black,
  id: "strategic-sacrifice",
  cost: { total: 1, pips: { black: 1 } },
  additionalSend: {
    amount: 1,
    target: { type: "card", controller: "friendly", cardTypes: ["clash"], zones: ["clash"] },
  },
  effects: [{ type: "draw", controller: "friendly", amount: 1 }],
};
const basicBounce: AcActionCard = {
  ...black,
  id: "strategic-basic-bounce",
  effects: [{ type: "returnToHand", target }],
};
const kill: AcActionCard = {
  ...black,
  id: "strategic-kill",
  effects: [{ type: "dealDamage", target, amount: 20, damageType: "non-clash" }],
};
const bounce: AcActionCard = {
  ...black,
  id: "strategic-bounce",
  subtype: "quick",
  counterTags: ["counter-trap"],
  effects: [{ type: "returnToHand", target }],
};
const negate: AcActionCard = { ...bounce, id: "strategic-negate", effects: [{ type: "negate" }] };
const flip: AcActionCard = {
  ...bounce,
  id: "strategic-flip",
  effects: [{ type: "activatePortal" }],
};
const detach: AcActionCard = {
  ...bounce,
  id: "strategic-detach",
  effects: [
    {
      type: "detach",
      target: {
        type: "card",
        zones: ["clash"],
        cardTypes: ["accessory"],
        subtypes: ["weapon"],
        chosen: true,
      },
    },
  ],
};
const attach: AcActionCard = {
  ...black,
  id: "strategic-attach",
  effects: [
    {
      type: "attach",
      weapon: {
        type: "card",
        zones: ["accessory"],
        cardTypes: ["accessory"],
        subtypes: ["weapon"],
        chosen: true,
      },
      host: target,
    },
  ],
};
function fixture(
  open = false,
  recovered: AcClashCard = revived,
  resources = 3,
  setOnTurn = 1,
  main: AcClashCard = host,
) {
  return Spec.fromFixture({
    turnNumber: 3,
    portalOpen: open,
    definitions: [
      hero,
      black,
      main,
      recovered,
      revived,
      costly,
      rogue,
      exclusive,
      weapon,
      send,
      kill,
      quickSend,
      suppress,
      basicDetach,
      basicBounce,
      sacrifice,
      bounce,
      negate,
      flip,
      detach,
      attach,
    ],
    playerOne: {
      contender: hero,
      clash: [main],
      accessory: [weapon],
      oblivion: [revived],
      hand: [
        black,
        send,
        kill,
        attach,
        attach,
        bounce,
        negate,
        flip,
        detach,
        suppress,
        basicDetach,
        basicBounce,
        sacrifice,
      ],
      resource: [black, black],
      deck: [black, black],
    },
    playerTwo: {
      contender: hero,
      clash: [host, exclusive],
      accessory: [weapon, { card: trap, faceDown: true, setOnTurn }],
      oblivion: [recovered, costly, rogue, exclusive],
      hand: [send, kill, quickSend],
      resource: Array.from({ length: resources }, () => black),
      deck: [black, black, black],
    },
  });
}
function settle(g: Spec) {
  while (g.state.responseWindow && !g.state.pendingChoices.length)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function equip(g: Spec, enemy = false) {
  const p = enemy ? g.playerOne : g.playerTwo;
  g.run({
    type: "playCard",
    playerId: "player-one",
    cardId: g.playerOne.at(attach, "hand").instanceId,
    targetId: p.at(weapon, "accessory").instanceId,
    targetIds: [p.at(host, "clash").instanceId],
  });
  settle(g);
}
function attack(g: Spec) {
  g.playerOne.attack(g.playerOne.at(host, "clash"), g.playerTwo.contender());
}
function respond(g: Spec, ref = g.playerTwo.at(revived, "oblivion")) {
  g.playerTwo.respond(trap, ref);
  settle(g);
}
function protect(g: Spec) {
  equip(g);
  g.playerOne.play(send, g.playerTwo.at(host, "clash"));
  respond(g, g.playerTwo.at(host, "clash"));
}
function guarded(g: Spec) {
  return g.playerTwo.at(host, "clash").temporaryMods.some((m) => m.preventSendingToOblivion);
}

it("the Attack line recovers only its declared Hunter and enters it engaged", () => {
  const g = fixture(true);
  attack(g);
  const readyBefore = g.playerTwo
    .instances(black)
    .filter((c) => c.zone === "resource" && c.ready).length;
  respond(g);
  expect(g.playerTwo.at(revived, "clash").ready).toBe(false);
  expect(g.state.deckOrder["player-two"]).toHaveLength(2);
  expect(g.playerTwo.at(costly, "oblivion")).toBeDefined();
  expect(g.playerTwo.at(trap, "oblivion")).toBeDefined();
  expect(g.playerTwo.instances(black).filter((c) => c.zone === "resource" && c.ready)).toHaveLength(
    readyBefore - 2,
  );
});
it("the Play line protects the host from the answered send", () => {
  const g = fixture();
  protect(g);
  expect(guarded(g)).toBe(true);
  expect(g.playerTwo.at(host, "clash")).toBeDefined();
  expect(g.playerTwo.at(revived, "oblivion")).toBeDefined();
  expect(g.playerTwo.at(trap, "oblivion")).toBeDefined();
  expect(g.state.deckOrder["player-two"]).toHaveLength(3);
});
it("protection also blocks a later send by the protected card's controller", () => {
  const g = fixture();
  protect(g);
  g.playerOne.play(black);
  g.playerTwo.respond(quickSend, g.playerTwo.at(host, "clash"));
  settle(g);
  expect(g.playerTwo.at(host, "clash")).toBeDefined();
});
it("protection does not prevent damage defeat", () => {
  const g = fixture();
  protect(g);
  g.playerOne.play(kill, g.playerTwo.at(host, "clash"));
  settle(g);
  expect(g.playerTwo.at(host, "oblivion")).toBeDefined();
  expect(g.playerTwo.at(weapon, "accessory")).toBeDefined();
});
it("protection expires at turn end", () => {
  const g = fixture();
  protect(g);
  g.playerOne.endTurn();
  settle(g);
  g.playerTwo.turn("skip");
  g.playerTwo.play(send, g.playerTwo.at(host, "clash"));
  settle(g);
  expect(g.playerTwo.at(host, "oblivion")).toBeDefined();
});
it("the Play line can protect an opposing Hunter", () => {
  const g = fixture();
  equip(g, true);
  g.playerOne.play(send, g.playerOne.at(host, "clash"));
  respond(g, g.playerOne.at(host, "clash"));
  expect(g.playerOne.at(host, "clash").temporaryMods.some((m) => m.preventSendingToOblivion)).toBe(
    true,
  );
  expect(g.playerOne.at(host, "clash")).toBeDefined();
});
it.each([
  "expensive",
  "rogue",
  "clash zone",
  "missing",
  "enemy oblivion",
  "payment",
  "newly set",
  "mode",
])("invalid Attack %s rejects before mutation", (reason) => {
  const g = fixture(true, revived, reason === "payment" ? 1 : 3, reason === "newly set" ? 3 : 1);
  attack(g);
  let targetId: string | undefined = g.playerTwo.at(revived, "oblivion").instanceId;
  if (reason === "expensive") targetId = g.playerTwo.at(costly, "oblivion").instanceId;
  if (reason === "rogue") targetId = g.playerTwo.at(rogue, "oblivion").instanceId;
  if (reason === "clash zone") targetId = g.playerTwo.at(host, "clash").instanceId;
  if (reason === "missing") targetId = undefined;
  if (reason === "enemy oblivion") targetId = g.playerOne.at(revived, "oblivion").instanceId;
  const before = structuredClone(g.state);
  expect(
    g.fail({
      type: "respond",
      playerId: "player-two",
      cardId: g.playerTwo.at(trap, "accessory").instanceId,
      targetId,
      ...(reason === "mode" ? { modeIndex: 1 } : {}),
    }),
  ).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("the Play line requires a Weapon at declaration", () => {
  const g = fixture();
  g.playerOne.play(black);
  const before = structuredClone(g.state);
  expect(g.playerTwo.respondFail(trap, g.playerTwo.at(host, "clash"))).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("a closed Portal makes the Attack line do nothing", () => {
  const g = fixture();
  attack(g);
  respond(g);
  expect(g.playerTwo.at(revived, "oblivion")).toBeDefined();
  expect(g.state.deckOrder["player-two"]).toHaveLength(3);
});
it("an open Portal makes the Play line do nothing", () => {
  const g = fixture(true);
  equip(g);
  g.playerOne.play(send, g.playerTwo.at(host, "clash"));
  respond(g, g.playerTwo.at(host, "clash"));
  expect(g.playerTwo.at(host, "oblivion")).toBeDefined();
  expect(g.playerTwo.at(revived, "oblivion")).toBeDefined();
});
it("the selected Attack line checks the Portal at resolution after a Counter-Trap", () => {
  const g = fixture(true);
  attack(g);
  g.playerTwo.respond(trap, g.playerTwo.at(revived, "oblivion"));
  g.playerOne.respond(flip);
  settle(g);
  expect(g.state.portalOpen).toBe(false);
  expect(g.playerTwo.at(revived, "oblivion")).toBeDefined();
});
it("the selected Play line checks the Portal at resolution after a Counter-Trap", () => {
  const g = fixture();
  equip(g);
  g.playerOne.play(send, g.playerTwo.at(host, "clash"));
  g.playerTwo.respond(trap, g.playerTwo.at(host, "clash"));
  g.playerOne.respond(flip);
  settle(g);
  expect(g.state.portalOpen).toBe(true);
  expect(g.playerTwo.at(host, "oblivion")).toBeDefined();
});
it("a removed attached Weapon prevents protection at resolution", () => {
  const g = fixture();
  equip(g);
  g.playerOne.play(send, g.playerTwo.at(host, "clash"));
  g.playerTwo.respond(trap, g.playerTwo.at(host, "clash"));
  g.playerOne.respond(detach, g.playerTwo.at(weapon, "clash"));
  settle(g);
  expect(g.playerTwo.at(host, "oblivion")).toBeDefined();
});
it("negating the Trap prevents recovery", () => {
  const g = fixture(true);
  attack(g);
  g.playerTwo.respond(trap, g.playerTwo.at(revived, "oblivion"));
  g.playerOne.respond(negate);
  settle(g);
  expect(g.playerTwo.at(revived, "oblivion")).toBeDefined();
  expect(g.state.deckOrder["player-two"]).toHaveLength(3);
});
it("an Exclusive name conflict stops recovery", () => {
  const g = fixture(true, exclusive);
  attack(g);
  respond(g, g.playerTwo.at(exclusive, "oblivion"));
  expect(g.playerTwo.instances(exclusive).filter((c) => c.zone === "clash")).toHaveLength(1);
  expect(g.playerTwo.at(exclusive, "oblivion")).toBeDefined();
});
it("saved Standby retains the selected response line", () => {
  const g = fixture(true);
  attack(g);
  g.playerTwo.respond(trap, g.playerTwo.at(revived, "oblivion"));
  const saved = Spec.fromState(structuredClone(g.state));
  settle(saved);
  expect(saved.playerTwo.at(revived, "clash").ready).toBe(false);
  expect(saved.state.deckOrder["player-two"]).toHaveLength(2);
});

it("ability suppression does not remove the resolved movement protection", () => {
  const g = fixture();
  protect(g);
  g.playerOne.play(suppress, g.playerTwo.at(host, "clash"));
  settle(g);
  g.playerOne.play(black);
  g.playerTwo.respond(quickSend, g.playerTwo.at(host, "clash"));
  settle(g);
  expect(g.playerTwo.at(host, "clash")).toBeDefined();
});
it("unattachment after resolution does not end protection", () => {
  const g = fixture();
  protect(g);
  g.playerOne.play(basicDetach, g.playerTwo.at(weapon, "clash"));
  settle(g);
  g.playerOne.play(black);
  g.playerTwo.respond(quickSend, g.playerTwo.at(host, "clash"));
  settle(g);
  expect(g.playerTwo.at(host, "clash")).toBeDefined();
  expect(g.playerTwo.at(weapon, "accessory")).toBeDefined();
});

it("protection allows a return to hand", () => {
  const g = fixture();
  protect(g);
  g.playerOne.play(basicBounce, g.playerTwo.at(host, "clash"));
  settle(g);
  expect(g.playerTwo.at(host, "hand")).toBeDefined();
  expect(g.playerTwo.at(weapon, "accessory")).toBeDefined();
});

it("a protected Clash cannot pay an additional send cost", () => {
  const g = fixture();
  equip(g, true);
  g.playerOne.play(send, g.playerOne.at(host, "clash"));
  respond(g, g.playerOne.at(host, "clash"));
  const before = structuredClone(g.state);
  expect(
    g.fail({
      type: "playCard",
      playerId: "player-one",
      cardId: g.playerOne.at(sacrifice, "hand").instanceId,
      sendCostCardIds: [g.playerOne.at(host, "clash").instanceId],
    }),
  ).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("a protected Clash cannot send itself as an ability cost", () => {
  const main: AcClashCard = {
    ...host,
    abilities: [
      {
        kind: "activated",
        text: "Send this card to Oblivion: Draw a card.",
        phase: "primary",
        cost: { kind: "sendSelf" },
        effects: [{ type: "draw", controller: "friendly", amount: 1 }],
      },
    ],
  };
  const g = fixture(false, revived, 3, 1, main);
  equip(g, true);
  g.playerOne.play(send, g.playerOne.at(host, "clash"));
  respond(g, g.playerOne.at(host, "clash"));
  const before = structuredClone(g.state);
  expect(g.playerOne.activateFail(g.playerOne.at(host, "clash"))).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("protection prevents Necrotic's send after nonlethal clash damage", () => {
  const main: AcClashCard = { ...host, keywords: ["necrotic", "close-combat"] };
  const g = fixture(false, revived, 3, 1, main);
  protect(g);
  g.playerOne.attack(g.playerOne.at(host, "clash"), g.playerTwo.at(host, "clash"));
  g.clashToDamage();
  settle(g);
  expect(g.playerTwo.at(host, "clash")).toBeDefined();
  expect(g.state.moveLog.some((e) => e.type === "clash.necroticPrevented")).toBe(true);
});
