import { describe, expect, it } from "vitest";
import { applyAction, suggestedActions } from "../../../../engine/src/index.ts";

import {
  conscription,
  small,
  big,
  body,
  discipline,
  rush,
  portal,
  retreat,
  nilah,
  setup,
  settle,
  play,
} from "../testing/additional-xp.ts";

describe("Conscription", () => {
  for (const buff of [0, 1])
    it(`takes an enemy unit with ${2 + buff} Might without spending XP`, () => {
      const game = setup(
        { xp: 5, hand: [conscription] },
        { board: [{ cardId: small, buff, location: "battlefield:0" }] },
      );
      const id = game.id("p2", small),
        version = game.state.cards[id].version;
      play(game, conscription, false, [[id]]);
      expect(game.state.cards[id]).toMatchObject({
        controller: "p1",
        owner: "p2",
        ready: false,
        location: "p1:base",
        version,
      });
      expect(game.state.players.p1.xp).toBe(5);
    });
  it("spends five XP to choose a larger enemy unit", () => {
    const game = setup(
      { xp: 5, hand: [conscription] },
      { board: [{ cardId: big, location: "battlefield:0" }] },
    );
    const id = game.id("p2", big),
      energy = game.state.players.p1.energy;
    game.playerOne.play(game.id("p1", conscription), {
      payAdditional: true,
      targets: [[id]],
      costOrder: ["xp"],
    });
    expect(game.state.players.p1.xp).toBe(0);
    expect(game.state.players.p1.energy).toBe(energy - 5);
    expect(game.state.cards[id].controller).toBe("p2");
    settle(game);
    expect(game.state.cards[id]).toMatchObject({
      controller: "p1",
      ready: false,
      location: "p1:base",
    });
  });
  it("does not automatically spend XP just because the balance is sufficient", () => {
    const game = setup(
      { xp: 5, hand: [conscription] },
      { board: [{ cardId: big, location: "battlefield:0" }] },
    );
    const before = game.state;
    game.playerOne.expectFailure({
      type: "play",
      card: game.id("p1", conscription),
      targets: [[game.id("p2", big)]],
    });
    expect(game.state).toEqual(before);
  });
  it("rejects an unaffordable XP payment atomically even for a small target", () => {
    const game = setup(
      { xp: 4, hand: [conscription] },
      { board: [{ cardId: small, location: "battlefield:0" }] },
    );
    const before = game.state;
    game.playerOne.expectFailure({
      type: "play",
      card: game.id("p1", conscription),
      payAdditional: true,
      targets: [[game.id("p2", small)]],
    });
    expect(game.state).toEqual(before);
  });
  it("paid mode still requires an enemy unit at a battlefield", () => {
    const game = setup(
      { xp: 5, hand: [conscription], board: [{ cardId: big, location: "battlefield:1" }] },
      { board: [{ cardId: small }] },
    );
    const before = game.state;
    for (const id of [game.id("p1", big), game.id("p2", small)])
      game.playerOne.expectFailure({
        type: "play",
        card: game.id("p1", conscription),
        payAdditional: true,
        targets: [[id]],
      });
    expect(game.state).toEqual(before);
  });
  for (const paid of [false, true])
    it(`${paid ? "paid" : "unpaid"} targets retain their chosen Might restriction after a response`, () => {
      const game = setup(
        { xp: 5, hand: [conscription] },
        {
          hand: [discipline],
          board: [{ cardId: small, location: "battlefield:0" }, { cardId: body }, { cardId: body }],
        },
      );
      const id = game.id("p2", small);
      game.playerOne.play(game.id("p1", conscription), { payAdditional: paid, targets: [[id]] });
      game.pass();
      game.energy("p2", 2);
      game.playerTwo.play(game.id("p2", discipline), { targets: [[id]] });
      settle(game);
      expect(game.state.cards[id].controller).toBe(paid ? "p1" : "p2");
      expect(game.state.cards[id].ready).toBe(!paid);
    });
  it("does not refund XP when the chosen unit leaves in response", () => {
    const game = setup(
      { xp: 5, hand: [conscription] },
      { hand: [retreat], board: [{ cardId: big, location: "battlefield:0" }, { cardId: body }] },
    );
    const id = game.id("p2", big);
    game.playerOne.play(game.id("p1", conscription), { payAdditional: true, targets: [[id]] });
    game.pass();
    game.energy("p2", 1);
    game.playerTwo.play(game.id("p2", retreat), { targets: [[id]] });
    settle(game);
    expect(game.state.cards[id]).toMatchObject({ zone: "hand", owner: "p2" });
    expect(game.state.players.p1.xp).toBe(0);
  });
  it("recalling the controlled Nilah does not trigger her movement XP", () => {
    const game = setup(
      { xp: 5, hand: [conscription] },
      { board: [{ cardId: nilah, location: "battlefield:0" }] },
    );
    const id = game.id("p2", nilah);
    play(game, conscription, true, [[id]]);
    expect(game.state.cards[id]).toMatchObject({
      controller: "p1",
      location: "p1:base",
      ready: false,
    });
    expect(game.state.events.filter((event) => event.type === "xpGained")).toHaveLength(0);
  });
  it("suggests the paid large-target choice and serializes its payment", () => {
    const game = setup(
      { xp: 5, hand: [conscription] },
      { board: [{ cardId: big, location: "battlefield:0" }] },
    );
    const action = {
      type: "play" as const,
      card: game.id("p1", conscription),
      payAdditional: true,
      targets: [[game.id("p2", big)]],
    };
    expect([...suggestedActions(game.state, "p1")]).toContainEqual(expect.objectContaining(action));
    const result = applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action);
    game.act("p1", action);
    expect(result.ok).toBe(true);
    if (result.ok)
      expect(JSON.parse(JSON.stringify(result.state))).toEqual(
        JSON.parse(JSON.stringify(game.state)),
      );
  });
  it("pays XP once when Repeat executes the paid instructions twice", () => {
    const game = setup(
      { xp: 5, hand: [conscription], board: [{ cardId: portal }] },
      {
        board: [
          { cardId: big, location: "battlefield:0" },
          { cardId: big, location: "battlefield:1" },
        ],
      },
    );
    game.playerOne.activate(game.id("p1", portal), 0, { power: ["mind"] });
    settle(game);
    const ids = game.ids("p2", big, "board");
    game.playerOne.play(game.id("p1", conscription), {
      payAdditional: true,
      repeat: [0],
      targets: ids.map((id) => [id]),
    });
    settle(game);
    expect(game.state.players.p1.xp).toBe(0);
    for (const id of ids)
      expect(game.state.cards[id]).toMatchObject({
        controller: "p1",
        location: "p1:base",
        ready: false,
      });
  });
  it("pending effect-driven plays include the paid large-target variant", () => {
    const game = setup(
      { xp: 5, hand: [rush], deck: [conscription, big] },
      { board: [{ cardId: big, location: "battlefield:0" }] },
    );
    const selected = game.state.players.p1.deck[0];
    play(game, rush);
    game.playerOne.chooseCards([selected]);
    expect(game.state.prompt?.type).toBe("finalizePlay");
    const action = {
      type: "play" as const,
      card: selected,
      payAdditional: true,
      targets: [[game.id("p2", big)]],
    };
    expect([...suggestedActions(game.state, "p1")]).toContainEqual(expect.objectContaining(action));
    game.act("p1", action);
    settle(game);
    expect(game.state.players.p1.xp).toBe(0);
    expect(game.ids("p1", big, "board")).toHaveLength(1);
  });
});
