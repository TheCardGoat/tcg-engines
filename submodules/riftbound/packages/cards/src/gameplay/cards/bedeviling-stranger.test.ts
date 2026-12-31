import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction } from "../../../../engine/src/index.ts";
import { card as bedevilingStranger } from "./bedeviling-stranger.ts";
import { card as gust } from "./gust.ts";
import {
  stranger,
  unit,
  rune,
  resources,
  settle,
} from "../testing/radiance-innovator-good-stuff-stranger.ts";

describe("Bedeviling Stranger", () => {
  it("chooses its return target before responses and checks the threshold on resolution", () => {
    const g = new RiftboundTestEngine(
      {
        p1: { hand: [stranger], board: resources() },
        p2: {
          hand: ["ogn-104-298"],
          board: [
            ...resources(),
            ...Array.from({ length: 4 }, () => ({
              cardId: unit,
              location: "battlefield:0" as const,
            })),
          ],
        },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    const [target, other] = g.ids("p2", unit, "board");
    g.energy("p1", 2);
    g.playerOne.play(g.id("p1", stranger, "hand"));
    settle(g);
    g.playerOne.chooseTargets([["battlefield:0"], [target]]);
    if (g.state.priority !== "p2") g.pass();
    g.energy("p2", 1);
    g.playerTwo.play(g.id("p2", "ogn-104-298", "hand"), { targets: [[other]] });
    settle(g);
    expect(g.state.cards[other].zone).toBe("hand");
    expect(g.state.cards[target].zone).toBe("board");
    expect(g.state.prompt).toBeUndefined();
  });

  it("counts both players' units when played from Hidden during a showdown", () => {
    const g = new RiftboundTestEngine(
      {
        p1: {
          hand: [stranger],
          board: [...resources(), { cardId: unit, location: "battlefield:0" }],
        },
        p2: { board: Array.from({ length: 3 }, () => ({ cardId: unit })) },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    const card = g.id("p1", stranger, "hand"),
      moving = g.ids("p2", unit, "board"),
      enemy = moving[0];
    g.power("p1", rune, 1);
    g.playerOne.hide(card, "battlefield:0");
    g.playerOne.endTurn();
    settle(g);
    g.playerTwo.move(moving, "battlefield:0");
    settle(g);
    if (g.state.priority !== "p1") g.pass();
    g.playerOne.play(card);
    settle(g);
    g.playerOne.chooseTargets([["battlefield:0"], [enemy]]);
    settle(g);
    expect(g.state.cards[enemy].zone).toBe("hand");
  });

  // Official Core Rules, 2026-10-09, 811.1.d.3.a and 359.3.e.2, .5-.6:
  // https://cmsassets.rgpub.io/sanity/files/dsfx7636/news_live/5c7946f7c3b8c6e0faff85ab6dadc6d2e721ea94.pdf#page=130
  it("mistargets its Hidden play effect when Gust returns Stranger before resolution", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: [bedevilingStranger],
          board: [...resources(), { cardId: unit, location: "battlefield:0" }],
        },
        p2: {
          hand: [gust],
          board: [...resources(), ...Array.from({ length: 4 }, () => ({ cardId: unit }))],
        },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    const p1 = game.playerOne;
    const p2 = game.playerTwo;
    const source = p1.id(bedevilingStranger, "hand");
    const enemies = game.ids("p2", unit, "board");
    const target = enemies[0];

    p1.power(rune).hide(source, "battlefield:0").endTurn();
    expect(game.settle()).toEqual({ reason: "idle" });
    p2.move(enemies, "battlefield:0");
    expect(game.settle()).toEqual({ reason: "idle" });
    if (game.state.priority !== "p1") p2.pass();
    p1.play(source);
    p1.chooseTargets([["battlefield:0"], [target]]);
    const playEffect = game.state.chain[0];
    expect(game.state.chain).toHaveLength(1);
    expect(p2.card(target)).toMatchObject({ zone: "board", location: "battlefield:0" });

    if (game.state.priority !== "p2") p1.pass();
    p2.energy(1).play(gust, { targets: [[source]] });
    expect(game.state.chain).toHaveLength(2);
    game.pass();
    game.pass();

    // Gust resolves first. The finalized play effect remains on the chain.
    expect(p1.card(source).zone).toBe("hand");
    expect(p2.card(gust).zone).toBe("trash");
    expect(game.state.chain).toEqual([playEffect]);
    // Five units remain, so the four-unit condition cannot explain the failed return.
    expect(p1.card(unit, "board").location).toBe("battlefield:0");
    for (const enemy of enemies)
      expect(p2.card(enemy)).toMatchObject({ zone: "board", location: "battlefield:0" });

    expect(game.settle()).toEqual({ reason: "idle" });
    expect(game.state.chain).toHaveLength(0);
    expect(game.state.prompt).toBeUndefined();
    expect(p2.card(target)).toMatchObject({ zone: "board", location: "battlefield:0" });
    expect(p2.state.hand).not.toContain(target);
  });

  it("still returns its target after Gust removes Stranger played from hand", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: [bedevilingStranger],
          board: [...resources(), { cardId: unit, location: "battlefield:0" }],
        },
        p2: {
          hand: [gust],
          board: [
            ...resources(),
            ...Array.from({ length: 4 }, () => ({
              cardId: unit,
              location: "battlefield:1" as const,
            })),
          ],
        },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    const p1 = game.playerOne;
    const p2 = game.playerTwo;
    const source = p1.id(bedevilingStranger, "hand");
    const target = game.ids("p2", unit, "board")[0];

    p1.energy(2).play(source, { location: "battlefield:0" });
    p1.chooseTargets([["battlefield:1"], [target]]);
    if (game.state.priority !== "p2") p1.pass();
    p2.energy(1).play(gust, { targets: [[source]] });
    game.pass();
    game.pass();
    expect(p1.card(source).zone).toBe("hand");
    expect(game.state.chain).toHaveLength(1);
    expect(p2.card(target).zone).toBe("board");

    expect(game.settle()).toEqual({ reason: "idle" });
    expect(p2.card(target).zone).toBe("hand");
    expect(p2.state.hand).toContain(target);
    expect(game.state.chain).toHaveLength(0);
  });

  it.each([3, 4, 5])("offers a local enemy return only with at least four units: %s", (count) => {
    const g = new RiftboundTestEngine(
      {
        p1: { hand: [stranger], board: resources() },
        p2: {
          board: [
            ...Array.from({ length: count }, () => ({
              cardId: unit,
              location: "battlefield:0" as const,
            })),
            { cardId: unit, location: "battlefield:1" },
          ],
        },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    const enemy = g
        .ids("p2", unit, "board")
        .find((id) => g.state.cards[id].location === "battlefield:0")!,
      distant = g
        .ids("p2", unit, "board")
        .find((id) => g.state.cards[id].location === "battlefield:1")!;
    g.energy("p1", 2);
    g.playerOne.play(g.id("p1", stranger, "hand"));
    settle(g);
    const action = { type: "chooseTargets" as const, targets: [["battlefield:0"], [enemy]] };
    g.playerOne.expectFailure({ ...action, targets: [["battlefield:0"], [distant]] });
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    settle(g);
    expect(g.state.cards[enemy].zone).toBe(count >= 4 ? "hand" : "board");
  });
  it("can decline the return after choosing a qualifying battlefield", () => {
    const g = new RiftboundTestEngine(
      {
        p1: { hand: [stranger], board: resources() },
        p2: {
          board: Array.from({ length: 4 }, () => ({
            cardId: unit,
            location: "battlefield:0" as const,
          })),
        },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    g.energy("p1", 2);
    g.playerOne.play(g.id("p1", stranger, "hand"));
    settle(g);
    g.playerOne.chooseTargets([["battlefield:0"], []]);
    settle(g);
    expect(g.ids("p2", unit, "board")).toHaveLength(4);
  });
});
