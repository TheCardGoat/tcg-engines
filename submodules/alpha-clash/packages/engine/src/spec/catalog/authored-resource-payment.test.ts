import { expect, it } from "vite-plus/test";
import type {
  AcActionCard,
  AcClashCard,
  AcContenderCard,
  AcAccessoryCard,
} from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
import type { AcResourcePayment } from "../../types.ts";

const hero: AcContenderCard = {
  id: "payment-hero",
  name: "Hero",
  cardType: "contender",
  colors: ["black"],
  health: 30,
  attack: 0,
  defense: 0,
};
const body: AcClashCard = {
  id: "payment-body",
  name: "Body",
  cardType: "clash",
  colors: ["black"],
  cost: { total: 0 },
  attack: 2,
  defense: 6,
};
const red: AcActionCard = {
  id: "payment-red",
  name: "Red",
  cardType: "action",
  subtype: "basic",
  colors: ["red"],
  cost: { total: 0 },
  effects: [],
};
const black: AcActionCard = { ...red, id: "payment-black", name: "Black", colors: ["black"] };
const multicolor: AcActionCard = {
  ...red,
  id: "payment-multi",
  name: "Blue Black",
  colors: ["blue", "black"],
};
const probe: AcActionCard = {
  ...red,
  id: "payment-probe",
  name: "Probe",
  cost: { total: 1 },
  effects: [
    {
      type: "conditional",
      condition: { type: "paidResourceColor", color: "black" },
      then: [{ type: "gainHealth", controller: "friendly", amount: 1 }],
      otherwise: [{ type: "gainHealth", controller: "friendly", amount: 2 }],
    },
  ],
};
const delayed: AcActionCard = {
  ...probe,
  id: "payment-delayed",
  effects: [{ type: "optional", prompt: "Continue?", effects: [] }, ...probe.effects],
};
const quick: AcActionCard = {
  ...probe,
  id: "payment-quick",
  subtype: "quick",
  counterTags: ["counter-play"],
};
const buff: AcActionCard = { ...probe, id: "payment-buff", subtype: "clash-buff" };
const pip: AcActionCard = { ...probe, id: "payment-pip", cost: { total: 2, pips: { black: 1 } } };
const free: AcActionCard = { ...probe, id: "payment-free", cost: { total: 0 } };
const discounted: AcActionCard = {
  ...pip,
  id: "payment-discounted",
  selfCostReduction: { pips: { black: 1 } },
};
const copy: AcActionCard = {
  ...red,
  id: "payment-copy",
  subtype: "quick",
  counterTags: ["counter-play"],
  effects: [
    {
      type: "copyAction",
      target: {
        type: "card",
        cardTypes: ["action"],
        zones: ["standby"],
        controller: "opponent",
        chosen: true,
      },
    },
  ],
};
const trap: AcAccessoryCard = {
  id: "payment-trap",
  name: "Trap",
  cardType: "accessory",
  subtype: "trap",
  colors: ["black"],
  cost: { total: 1 },
  counterTags: ["counter-play"],
  effects: probe.effects,
};
function fixture(card = probe, resources: readonly AcActionCard[] = [red, black], engaged = false) {
  return Spec.fromFixture({
    turnNumber: 3,
    definitions: [
      hero,
      body,
      red,
      black,
      multicolor,
      probe,
      delayed,
      quick,
      buff,
      pip,
      free,
      discounted,
      copy,
      trap,
      card,
      ...resources,
    ],
    playerOne: {
      contender: hero,
      health: 10,
      hand: [card],
      clash: [body],
      resource: resources.map((card) => ({ card, ready: !engaged })),
      deck: [red, red],
    },
    playerTwo: {
      contender: hero,
      health: 10,
      hand: [quick, copy],
      resource: [multicolor],
      accessory: [{ card: trap, faceDown: true, setOnTurn: 1 }],
      deck: [red, red],
    },
  });
}
function payment(
  g: Spec,
  card: AcActionCard,
  color: AcResourcePayment["color"],
  player: "player-one" | "player-two" = "player-one",
): AcResourcePayment {
  return { cardId: g.asPlayer(player).at(card, "resource").instanceId, color };
}
function settle(g: Spec) {
  while (g.state.responseWindow && !g.state.pendingChoices.length)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function play(g: Spec, card = probe, resourcePayment?: readonly AcResourcePayment[]) {
  g.run({
    type: "playCard",
    playerId: "player-one",
    cardId: g.playerOne.at(card, "hand").instanceId,
    resourcePayment,
  });
  settle(g);
}
it("explicit black payment spends only the selected resource", () => {
  const g = fixture();
  play(g, probe, [payment(g, black, "black")]);
  expect(g.playerOne.health()).toBe(11);
  expect(g.playerOne.at(black, "resource").ready).toBe(false);
  expect(g.playerOne.at(red, "resource").ready).toBe(true);
});
it("explicit red payment does not count an available black resource", () => {
  const g = fixture();
  play(g, probe, [payment(g, red, "red")]);
  expect(g.playerOne.health()).toBe(12);
  expect(g.playerOne.at(black, "resource").ready).toBe(true);
});
it.each(["blue", "black"] as const)(
  "multicolor resource generates only the chosen %s color",
  (color) => {
    const g = fixture(probe, [multicolor]);
    play(g, probe, [payment(g, multicolor, color)]);
    expect(g.playerOne.health()).toBe(color === "black" ? 11 : 12);
  },
);
it("automatic generic payment captures the first generated color, not every printed color", () => {
  const g = fixture(probe, [multicolor]);
  play(g);
  expect(g.playerOne.health()).toBe(12);
});
it("automatic specific payment captures its required color from a multicolor resource", () => {
  const g = fixture(pip, [red, multicolor]);
  play(g, pip);
  expect(g.playerOne.health()).toBe(11);
});
it("explicit payment covers specific and generic costs in either declaration order", () => {
  for (const reverse of [false, true]) {
    const g = fixture(pip);
    const entries = [payment(g, red, "red"), payment(g, black, "black")];
    play(g, pip, reverse ? entries.reverse() : entries);
    expect(g.playerOne.health()).toBe(11);
  }
});
it.each([
  "too-few",
  "too-many",
  "duplicate",
  "unknown",
  "opponent",
  "wrong-color",
  "hand",
] as const)("rejects %s payment before mutation", (kind) => {
  const g = fixture();
  const b = payment(g, black, "black");
  const entries: readonly AcResourcePayment[] =
    kind === "too-few"
      ? []
      : kind === "too-many"
        ? [b, payment(g, red, "red")]
        : kind === "duplicate"
          ? [b, b]
          : kind === "unknown"
            ? [{ cardId: "missing", color: "black" }]
            : kind === "opponent"
              ? [payment(g, multicolor, "black", "player-two")]
              : kind === "wrong-color"
                ? [{ ...b, color: "blue" }]
                : [{ cardId: g.playerOne.at(probe, "hand").instanceId, color: "red" }];
  const before = structuredClone(g.state);
  expect(
    g.fail({
      type: "playCard",
      playerId: "player-one",
      cardId: g.playerOne.at(probe, "hand").instanceId,
      resourcePayment: entries,
    }),
  ).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("rejects repeated resources even when the payment length matches the cost", () => {
  const g = fixture(pip);
  const b = payment(g, black, "black");
  const before = structuredClone(g.state);
  expect(
    g.fail({
      type: "playCard",
      playerId: "player-one",
      cardId: g.playerOne.at(pip, "hand").instanceId,
      resourcePayment: [b, b],
    }),
  ).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("rejects ready resources whose generated colors do not cover the specific cost", () => {
  const g = fixture(pip, [red, multicolor]);
  const before = structuredClone(g.state);
  expect(
    g.fail({
      type: "playCard",
      playerId: "player-one",
      cardId: g.playerOne.at(pip, "hand").instanceId,
      resourcePayment: [payment(g, red, "red"), payment(g, multicolor, "blue")],
    }),
  ).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("rejects an engaged selected resource even when another legal payment exists", () => {
  const g = Spec.fromFixture({
    definitions: [hero, black, red, probe],
    playerOne: { contender: hero, hand: [probe], resource: [{ card: black, ready: false }, red] },
  });
  const before = structuredClone(g.state);
  expect(
    g.fail({
      type: "playCard",
      playerId: "player-one",
      cardId: g.playerOne.at(probe, "hand").instanceId,
      resourcePayment: [payment(g, black, "black")],
    }),
  ).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("discounts determine the exact payment length before validation", () => {
  const g = fixture(discounted);
  play(g, discounted, [payment(g, red, "red")]);
  expect(g.playerOne.health()).toBe(12);
  expect(g.playerOne.at(black, "resource").ready).toBe(true);
});
it("zero cost records no paid colors and accepts an explicit empty payment", () => {
  const g = fixture(free);
  play(g, free, []);
  expect(g.playerOne.health()).toBe(12);
  expect(g.playerOne.at(black, "resource").ready).toBe(true);
});
it("zero cost rejects unnecessary resource generation", () => {
  const g = fixture(free);
  const before = structuredClone(g.state);
  expect(
    g.fail({
      type: "playCard",
      playerId: "player-one",
      cardId: g.playerOne.at(free, "hand").instanceId,
      resourcePayment: [payment(g, black, "black")],
    }),
  ).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("Standby stores the actual generated colors before effects resolve", () => {
  const g = fixture();
  g.run({
    type: "playCard",
    playerId: "player-one",
    cardId: g.playerOne.at(probe, "hand").instanceId,
    resourcePayment: [payment(g, black, "black")],
  });
  expect(g.state.standby.at(-1)?.paidResourceColors).toEqual(["black"]);
  expect(g.playerOne.health()).toBe(10);
});
it("saved optional choice retains payment colors through its continuation", () => {
  const g = fixture(delayed);
  play(g, delayed, [payment(g, black, "black")]);
  const saved = Spec.fromState(structuredClone(g.state));
  const choice = saved.state.pendingChoices[0];
  saved.run({
    type: "resolveChoice",
    playerId: choice.playerId,
    choiceId: choice.id,
    optionId: "yes",
  });
  settle(saved);
  expect(saved.playerOne.health()).toBe(11);
  expect(g.playerOne.health()).toBe(10);
});
it("Quick Action responses use the responding player's chosen generated color", () => {
  const g = fixture(free);
  g.playerOne.play(free);
  g.run({
    type: "respond",
    playerId: "player-two",
    cardId: g.playerTwo.at(quick, "hand").instanceId,
    resourcePayment: [payment(g, multicolor, "black", "player-two")],
  });
  settle(g);
  expect(g.playerTwo.health()).toBe(11);
  expect(g.playerOne.health()).toBe(12);
});
it("Trap activation captures its resource payment", () => {
  const g = fixture(free);
  g.playerOne.play(free);
  g.run({
    type: "respond",
    playerId: "player-two",
    cardId: g.playerTwo.at(trap, "accessory").instanceId,
    resourcePayment: [payment(g, multicolor, "black", "player-two")],
  });
  settle(g);
  expect(g.playerTwo.health()).toBe(11);
});
it("Clash Buff payment colors reach its effects", () => {
  const g = fixture(buff);
  g.playerOne.attack(g.playerOne.at(body, "clash"), g.playerTwo.contender());
  g.playerTwo.passRound();
  g.playerTwo.passRound();
  play(g, buff, [payment(g, black, "black")]);
  expect(g.playerOne.health()).toBe(11);
});
it("copied Action did not pay the original Action's resources", () => {
  const g = fixture();
  g.run({
    type: "playCard",
    playerId: "player-one",
    cardId: g.playerOne.at(probe, "hand").instanceId,
    resourcePayment: [payment(g, black, "black")],
  });
  g.playerTwo.respond(copy, g.playerOne.at(probe, "standby"));
  settle(g);
  expect(g.playerTwo.health()).toBe(12);
  expect(g.playerOne.health()).toBe(11);
});

it.each(["target", "modal"] as const)(
  "saved %s choice retains the payment through its deferred effects",
  (kind) => {
    const deferred: AcActionCard = {
      ...probe,
      id: `payment-deferred-${kind}`,
      effects:
        kind === "target"
          ? [
              {
                type: "chooseTarget",
                target: {
                  type: "card",
                  controller: "friendly",
                  cardTypes: ["clash"],
                  zones: ["clash"],
                },
                effects: probe.effects,
              },
            ]
          : [{ type: "chooseOne", options: [{ label: "Continue", effects: probe.effects }] }],
    };
    const g = fixture(deferred);
    play(g, deferred, [payment(g, black, "black")]);
    const saved = Spec.fromState(structuredClone(g.state));
    const choice = saved.state.pendingChoices[0];
    saved.run({
      type: "resolveChoice",
      playerId: choice.playerId,
      choiceId: choice.id,
      optionId: kind === "target" ? saved.playerOne.at(body, "clash").instanceId : "0",
    });
    settle(saved);
    expect(saved.playerOne.health()).toBe(11);
  },
);
