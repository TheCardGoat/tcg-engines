import { describe, expect, it } from "vite-plus/test";
import type { AcAccessoryCard } from "@tcg/alpha-clash-types";
import { Spec } from "../testing/index.ts";
import { projectState } from "../index.ts";

const relic: AcAccessoryCard = {
  id: "test-exhaust-relic",
  name: "Exhaust test relic",
  cardType: "accessory",
  subtype: "relic",
  colors: ["white"],
  cost: { total: 0 },
  abilities: [
    {
      kind: "activated",
      text: "Exhaust: Draw a card.",
      cost: { kind: "exhaust", target: { type: "source" } },
      effects: [{ type: "draw", controller: "friendly", amount: 1 }],
    },
    {
      kind: "activated",
      text: "Ready this card.",
      effects: [{ type: "ready", target: { type: "source" } }],
    },
    {
      kind: "activated",
      text: "Return this card to your hand.",
      effects: [{ type: "returnToHand", target: { type: "source" } }],
    },
    {
      kind: "activated",
      text: "Exhaust target resource you control.",
      effects: [
        {
          type: "exhaust",
          target: { type: "card", controller: "friendly", zones: ["resource"], chosen: true },
        },
      ],
    },
  ],
};

describe("703.18 Exhaust (rulebook v8.0)", () => {
  it("engages, rejects a second payment, skips one Ready Step, then clears", () => {
    const game = Spec.fromFixture({ definitions: [relic], playerOne: { accessory: [relic] } });
    const { playerOne: p1, playerTwo: p2 } = game;
    const source = p1.at(relic, "accessory");
    const handBefore = p1.handCount();
    p1.activate(source, 0);
    expect(p1.ready(source)).toBe(false);
    expect(
      projectState(game.state, "spectator").cards.find(
        (card) => card.instanceId === source.instanceId,
      )?.exhausted,
    ).toBe(true);
    expect(p1.handCount()).toBe(handBefore + 1);
    expect(p1.activateFail(source, 0)).toContain("exhaust cost");
    expect(p1.handCount()).toBe(handBefore + 1);
    p1.endTurn();
    p2.turn("skip");
    p2.endTurn();
    p1.turn("skip");
    expect(p1.ready(source)).toBe(false);
    expect(source.exhausted).toBe(false);
    expect(
      projectState(game.state, "player-two").cards.find(
        (card) => card.instanceId === source.instanceId,
      )?.exhausted,
    ).toBe(false);
    p1.endTurn();
    p2.turn("skip");
    p2.endTurn();
    p1.turn("skip");
    expect(p1.ready(source)).toBe(true);
  });

  it("allows an engaged card to exhaust, and effect-based readying keeps Exhaust", () => {
    const game = Spec.fromFixture({
      definitions: [relic],
      playerOne: { accessory: [{ card: relic, ready: false }] },
    });
    const p1 = game.playerOne;
    const source = p1.at(relic, "accessory");
    p1.activate(source, 0);
    p1.activate(source, 1);
    expect(p1.ready(source)).toBe(true);
    expect(p1.activateFail(source, 0)).toContain("exhaust cost");
    p1.endTurn();
    game.playerTwo.turn("skip");
    game.playerTwo.endTurn();
    p1.turn("skip");
    // Exhaust blocks Ready Step readying; it does not engage a card already ready.
    expect(p1.ready(source)).toBe(true);
    p1.activate(source, 0);
    expect(p1.ready(source)).toBe(false);
  });

  it("removes Exhaust when the card leaves play", () => {
    const game = Spec.fromFixture({ definitions: [relic], playerOne: { accessory: [relic] } });
    const p1 = game.playerOne;
    const source = p1.at(relic, "accessory");
    p1.activate(source, 0);
    p1.activate(source, 2);
    expect(source.exhausted).toBe(false);
    p1.play(source);
    game.playerTwo.passRound();
    expect(p1.ready(source)).toBe(true);
    p1.activate(source, 0);
    expect(p1.ready(source)).toBe(false);
  });

  it("exhausts resources through effects and skips their next Ready Step", () => {
    const game = Spec.fromFixture({
      definitions: [relic],
      playerOne: { accessory: [relic], resource: [relic] },
    });
    const p1 = game.playerOne;
    const resource = p1.at(relic, "resource");
    p1.activate(p1.at(relic, "accessory"), 3, resource);
    expect(p1.ready(resource)).toBe(false);
    p1.endTurn();
    game.playerTwo.turn("skip");
    game.playerTwo.endTurn();
    p1.turn("skip");
    expect(p1.ready(resource)).toBe(false);
    expect(resource.exhausted).toBe(false);
  });
});
