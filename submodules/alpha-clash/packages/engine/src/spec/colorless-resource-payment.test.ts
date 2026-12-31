import { expect, it } from "vite-plus/test";
import { action } from "@tcg/alpha-clash-cards";
import { Spec } from "../testing/index.ts";

const red = action({
  id: "colorless-red",
  name: "Red resource",
  colors: ["red"],
  subtype: "basic",
  cost: { total: 0 },
  effects: [],
});
const blank = action({ ...red, id: "colorless-blank", name: "Colorless resource", colors: [] });
const probe = action({
  ...red,
  id: "colorless-probe",
  name: "Payment probe",
  cost: { total: 1 },
  effects: [
    {
      type: "conditional",
      condition: { type: "paidResourceColor", color: "red" },
      then: [{ type: "gainHealth", controller: "friendly", amount: 1 }],
      otherwise: [{ type: "gainHealth", controller: "friendly", amount: 2 }],
    },
  ],
});
const pipProbe = action({
  ...probe,
  id: "colorless-pip-probe",
  cost: { total: 1, pips: { red: 1 } },
});
function settle(g: Spec) {
  while (g.state.responseWindow && !g.state.pendingChoices.length)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}

it.each(["colorless", "face-down"])(
  "106.1b: explicitly pays generic cost with a %s resource without generating a color",
  (kind) => {
    const resource = kind === "colorless" ? blank : red;
    const g = Spec.fromFixture({
      definitions: [blank, red, probe],
      playerOne: {
        health: 20,
        hand: [probe],
        resource: [{ card: resource, faceDown: kind === "face-down" }],
      },
    });
    const id = g.playerOne.at(resource, "resource").instanceId;
    g.run({
      type: "playCard",
      playerId: "player-one",
      cardId: g.playerOne.hand(probe).instanceId,
      resourcePayment: [{ cardId: id, color: "colorless" }],
    });
    const restored = Spec.fromState(JSON.parse(JSON.stringify(g.state)));
    settle(restored);
    expect(restored.playerOne.health()).toBe(22);
    expect(restored.state.cards[id].ready).toBe(false);
  },
);
it("automatic generic payment from a face-down colored card generates no printed color", () => {
  const g = Spec.fromFixture({
    definitions: [red, probe],
    playerOne: { health: 20, hand: [probe], resource: [{ card: red, faceDown: true }] },
  });
  g.playerOne.play(probe);
  settle(g);
  expect(g.playerOne.health()).toBe(22);
});
it.each(["auto", "red", "colorless"] as const)(
  "face-down resources cannot satisfy colored pips (payment=%s)",
  (payment) => {
    const g = Spec.fromFixture({
      definitions: [red, pipProbe],
      playerOne: { hand: [pipProbe], resource: [{ card: red, faceDown: true }] },
    });
    const before = structuredClone(g.state);
    expect(
      g.fail({
        type: "playCard",
        playerId: "player-one",
        cardId: g.playerOne.hand(pipProbe).instanceId,
        ...(payment !== "auto"
          ? {
              resourcePayment: [
                { cardId: g.playerOne.at(red, "resource").instanceId, color: payment },
              ],
            }
          : {}),
      }),
    ).toBeTruthy();
    expect(g.state).toEqual(before);
  },
);
it("a face-up colored resource cannot falsely declare a colorless payment", () => {
  const g = Spec.fromFixture({
    definitions: [red, probe],
    playerOne: { hand: [probe], resource: [red] },
  });
  const before = structuredClone(g.state);
  expect(
    g.fail({
      type: "playCard",
      playerId: "player-one",
      cardId: g.playerOne.hand(probe).instanceId,
      resourcePayment: [{ cardId: g.playerOne.at(red, "resource").instanceId, color: "colorless" }],
    }),
  ).toBeTruthy();
  expect(g.state).toEqual(before);
});
