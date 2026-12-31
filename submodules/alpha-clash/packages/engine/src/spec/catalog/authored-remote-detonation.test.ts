import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcAccessoryCard, AcClashCard } from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const remote = getCard("ac-ac5-140");
const red: AcActionCard = {
  id: "remote-red",
  name: "Red",
  cardType: "action",
  subtype: "basic",
  colors: ["red"],
  cost: { total: 0 },
  effects: [],
};
const body: AcClashCard = {
  id: "remote-body",
  name: "Body",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 1,
  defense: 8,
};
const relic: AcAccessoryCard = {
  id: "remote-relic",
  name: "Relic",
  cardType: "accessory",
  subtype: "relic",
  colors: [],
  cost: { total: 0 },
};
const weapon: AcAccessoryCard = {
  ...relic,
  id: "remote-weapon",
  name: "Weapon",
  subtype: "weapon",
  attachCost: {},
};
const friendlyWeapon: AcAccessoryCard = {
  ...weapon,
  id: "remote-friendly-weapon",
  name: "Friendly Weapon",
};
const unattached: AcAccessoryCard = { ...weapon, id: "remote-unattached", name: "Unattached" };
const chosen = { type: "card", zones: ["accessory", "clash"], chosen: true } as const;
const protect: AcActionCard = {
  ...red,
  id: "remote-protect",
  effects: [{ type: "preventSendingToOblivion", target: chosen, duration: "endOfTurn" }],
};
const bounce: AcActionCard = {
  ...red,
  id: "remote-bounce",
  subtype: "quick",
  counterTags: ["counter-trap"],
  effects: [{ type: "returnToHand", target: chosen }],
};
const detach: AcActionCard = {
  ...bounce,
  id: "remote-detach",
  effects: [{ type: "detach", target: chosen }],
};
const steal: AcActionCard = {
  ...bounce,
  id: "remote-steal",
  effects: [{ type: "takeControl", target: chosen }],
};
const negate: AcActionCard = { ...bounce, id: "remote-negate", effects: [{ type: "negate" }] };
const restore: AcActionCard = {
  ...bounce,
  id: "remote-restore",
  effects: [
    { type: "returnToHand", target: chosen },
    {
      type: "tutor",
      controller: "opponent",
      destination: "accessoryZone",
      target: { type: "card", zones: ["hand"], exactNames: ["Relic"], controller: "opponent" },
    },
  ],
};
function fixture(
  target: AcAccessoryCard = weapon,
  resourceCount = 1,
  setOnTurn = 1,
  extraAction?: AcActionCard,
) {
  const g = Spec.fromFixture({
    turnNumber: 2,
    activePlayer: "player-two",
    definitions: [
      red,
      body,
      relic,
      target,
      friendlyWeapon,
      unattached,
      protect,
      bounce,
      detach,
      steal,
      negate,
      restore,
      ...(extraAction ? [extraAction] : []),
    ],
    playerOne: {
      clash: [body],
      accessory: [target],
      hand: [
        protect,
        bounce,
        detach,
        steal,
        negate,
        restore,
        ...(extraAction ? [extraAction] : []),
      ],
      deck: [red, red],
    },
    playerTwo: {
      clash: [body],
      accessory: [relic, friendlyWeapon, unattached, { card: remote, faceDown: true, setOnTurn }],
      resource: Array.from({ length: resourceCount }, () => red),
      deck: [red, red],
    },
  });
  g.playerTwo.attach(friendlyWeapon, g.playerTwo.at(body, "clash"));
  g.playerTwo.endTurn();
  g.playerOne.turn("skip");
  g.playerOne.attach(
    target,
    target.subtype === "contender-weapon" ? g.playerOne.contender() : g.playerOne.at(body, "clash"),
  );
  return g;
}
function settle(g: Spec) {
  while (g.state.responseWindow && !g.state.pendingChoices.length)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function attack(g: Spec) {
  g.playerOne.attack(body, g.playerTwo.contender());
}
function respond(
  g: Spec,
  first = g.playerTwo.at(relic, "accessory"),
  second = g.playerOne.at(weapon, "clash"),
) {
  g.playerTwo.respond(remote, first, [second]);
}
function resources(g: Spec) {
  return Object.values(g.state.cards).filter(
    (c) => c.controller === "player-two" && c.zone === "resource" && c.ready,
  ).length;
}
it("uses the printed If you do instruction and red Trap cost", () => {
  expect(remote).toMatchObject({
    cardType: "accessory",
    subtype: "trap",
    cost: { total: 1, pips: { red: 1 } },
    counterTags: ["counter-attack"],
  });
  expect(remote.text).toContain("Oblivion. If you do, send target attached Weapon");
});
it("sends the friendly Accessory before the opposing attached Weapon", () => {
  const g = fixture();
  attack(g);
  respond(g);
  settle(g);
  expect(g.playerTwo.at(relic, "oblivion")).toBeDefined();
  expect(g.playerOne.at(weapon, "oblivion")).toBeDefined();
  expect(g.playerTwo.at(remote, "oblivion")).toBeDefined();
  expect(resources(g)).toBe(0);
  const sends = g.state.moveLog
    .filter((l) => l.type === "effect.sendToOblivion")
    .map((l) => l.message);
  expect(sends[0]).toContain("Relic");
  expect(sends[1]).toContain("Weapon");
});
it("can send a friendly attached Weapon as its first Accessory", () => {
  const g = fixture();
  attack(g);
  respond(g, g.playerTwo.at(friendlyWeapon, "clash"));
  settle(g);
  expect(g.playerTwo.at(friendlyWeapon, "oblivion")).toBeDefined();
  expect(g.playerOne.at(weapon, "oblivion")).toBeDefined();
});
it("allows a friendly Weapon as the second target", () => {
  const g = fixture();
  attack(g);
  respond(g, g.playerTwo.at(relic, "accessory"), g.playerTwo.at(friendlyWeapon, "clash"));
  settle(g);
  expect(g.playerTwo.at(friendlyWeapon, "oblivion")).toBeDefined();
  expect(g.playerOne.at(weapon, "clash")).toBeDefined();
});
it("includes an attached Contender Weapon in Weapon targeting", () => {
  const contenderWeapon: AcAccessoryCard = {
    ...weapon,
    id: "remote-contender-weapon",
    subtype: "contender-weapon",
  };
  const g = fixture(contenderWeapon);
  attack(g);
  respond(g, g.playerTwo.at(relic, "accessory"), g.playerOne.at(contenderWeapon, "accessory"));
  settle(g);
  expect(g.playerOne.at(contenderWeapon, "oblivion")).toBeDefined();
});
it("can send this activated Trap as the friendly non-token Accessory", () => {
  const g = fixture();
  attack(g);
  respond(g, g.playerTwo.at(remote, "accessory"));
  settle(g);
  expect(g.playerOne.at(weapon, "oblivion")).toBeDefined();
  expect(g.playerTwo.at(remote, "oblivion")).toBeDefined();
});
it("allows the same friendly attached Weapon at both target occurrences", () => {
  const g = fixture();
  attack(g);
  const target = g.playerTwo.at(friendlyWeapon, "clash");
  respond(g, target, target);
  settle(g);
  expect(g.playerTwo.at(friendlyWeapon, "oblivion")).toBeDefined();
  expect(g.state.sentToOblivionThisTurn["player-two"]).toBe(1);
});
it("does not send the second target if the first send is prevented", () => {
  const g = fixture();
  g.playerOne.play(protect, g.playerTwo.at(relic, "accessory"));
  settle(g);
  attack(g);
  respond(g);
  settle(g);
  expect(g.playerTwo.at(relic, "accessory")).toBeDefined();
  expect(g.playerOne.at(weapon, "clash")).toBeDefined();
});
it("does not undo the first send if the second send is prevented", () => {
  const g = fixture();
  g.playerOne.play(protect, g.playerOne.at(weapon, "clash"));
  settle(g);
  attack(g);
  respond(g);
  settle(g);
  expect(g.playerTwo.at(relic, "oblivion")).toBeDefined();
  expect(g.playerOne.at(weapon, "clash")).toBeDefined();
});
it.each([bounce, steal, restore])("rechecks the first target after $id", (response) => {
  const g = fixture();
  attack(g);
  const first = g.playerTwo.at(relic, "accessory");
  respond(g, first);
  g.playerOne.respond(response, first);
  settle(g);
  expect(g.playerOne.at(weapon, "clash")).toBeDefined();
  expect(first.zone).not.toBe("oblivion");
});
it("rechecks attachment when the second Weapon is detached in response", () => {
  const g = fixture();
  attack(g);
  const target = g.playerOne.at(weapon, "clash");
  respond(g);
  g.playerOne.respond(detach, target);
  settle(g);
  expect(g.playerTwo.at(relic, "oblivion")).toBeDefined();
  expect(g.playerOne.at(weapon, "accessory")).toBeDefined();
});
it("does nothing when the activation is negated", () => {
  const g = fixture();
  attack(g);
  respond(g);
  g.playerOne.respond(negate);
  settle(g);
  expect(g.playerTwo.at(relic, "accessory")).toBeDefined();
  expect(g.playerOne.at(weapon, "clash")).toBeDefined();
});
it("preserves both declared targets through a save", () => {
  const g = fixture();
  attack(g);
  respond(g);
  const saved = Spec.fromState(structuredClone(g.state));
  settle(saved);
  expect(saved.playerTwo.at(relic, "oblivion")).toBeDefined();
  expect(saved.playerOne.at(weapon, "oblivion")).toBeDefined();
});
it.each(["missing", "unattached", "enemy-first", "clash-first"] as const)(
  "rejects $kind targets before payment",
  (kind) => {
    const g = fixture();
    attack(g);
    const first =
      kind === "enemy-first"
        ? g.playerOne.at(weapon, "clash")
        : kind === "clash-first"
          ? g.playerTwo.at(body, "clash")
          : g.playerTwo.at(relic, "accessory");
    const second =
      kind === "missing"
        ? []
        : [
            kind === "unattached"
              ? g.playerTwo.at(unattached, "accessory")
              : g.playerOne.at(weapon, "clash"),
          ];
    expect(g.playerTwo.respondFail(remote, first, second)).toBeTruthy();
    expect(resources(g)).toBe(1);
    expect(g.playerTwo.at(remote, "accessory").faceDown).toBe(true);
  },
);
it("cannot activate without its red payment", () => {
  const g = fixture(weapon, 0);
  attack(g);
  expect(
    g.playerTwo.respondFail(remote, g.playerTwo.at(relic, "accessory"), [
      g.playerOne.at(weapon, "clash"),
    ]),
  ).toBeTruthy();
});
it("cannot activate on the turn it was set", () => {
  const g = fixture(weapon, 1, 3);
  attack(g);
  expect(
    g.playerTwo.respondFail(remote, g.playerTwo.at(relic, "accessory"), [
      g.playerOne.at(weapon, "clash"),
    ]),
  ).toContain("turn it was set");
});
it("rejects a token as the first Accessory before payment", () => {
  const create: AcActionCard = {
    ...red,
    id: "remote-token",
    effects: [
      {
        type: "createTokens",
        controller: "opponent",
        amount: 1,
        token: { name: "Token Relic", cardType: "accessory", subtype: "relic" },
      },
    ],
  };
  const game = fixture(weapon, 1, 1, create);
  game.playerOne.play(create);
  settle(game);
  attack(game);
  const token = Object.values(game.state.cards).find((c) => c.isToken)!;
  expect(
    game.playerTwo.respondFail(remote, token, [game.playerOne.at(weapon, "clash")]),
  ).toBeTruthy();
  expect(resources(game)).toBe(1);
});
it("allows an attached Weapon token as the second target", () => {
  const create: AcActionCard = {
    ...red,
    id: "remote-weapon-token",
    effects: [
      {
        type: "createTokens",
        amount: 1,
        token: { name: "Token Weapon", cardType: "accessory", subtype: "weapon", attachCost: {} },
      },
    ],
  };
  const game = fixture(weapon, 1, 1, create);
  game.playerOne.play(create);
  settle(game);
  const token = Object.values(game.state.cards).find((c) => c.isToken)!;
  game.playerOne.detach(weapon);
  game.playerOne.attach(token, game.playerOne.at(body, "clash"));
  attack(game);
  respond(game, game.playerTwo.at(relic, "accessory"), token);
  settle(game);
  expect(token.tokenLeftPlay).toBe(true);
  expect(game.playerTwo.at(relic, "oblivion")).toBeDefined();
});
it("requires Counter - Attack rather than an ordinary play window", () => {
  const g = fixture();
  g.playerOne.play(protect, g.playerTwo.at(relic, "accessory"));
  expect(
    g.playerTwo.respondFail(remote, g.playerTwo.at(relic, "accessory"), [
      g.playerOne.at(weapon, "clash"),
    ]),
  ).toContain("counter-play");
});
