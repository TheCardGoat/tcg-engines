import { describe, expect, it } from "vitest";

import {
  RiftboundTestEngine,
  applyAction,
  suggestedActions,
} from "../../../../engine/src/index.ts";

import {
  azir,
  soldier,
  mech,
  fields,
  runes,
  resources,
  settle,
  cast,
  battle,
  attack,
} from "../testing/azir.ts";

describe("Azir, Sovereign", () => {
  it.each([false, true])(
    "Accelerate readies the unit only when its additional cost is paid (%s)",
    (accelerate) => {
      const game = new RiftboundTestEngine({ p1: { hand: [azir], board: resources() } }, fields);
      game.energy("p1", accelerate ? 5 : 4);
      if (accelerate) game.power("p1", runes.order);
      game.playerOne.play(game.id("p1", azir), { accelerate });
      settle(game);
      expect(game.state.cards[game.id("p1", azir)].ready).toBe(accelerate);
      expect(game.state.players.p1.energy).toBe(0);
    },
  );
  it("moves any chosen friendly token units together from base or another battlefield, preserving readiness", () => {
    const game = battle();
    attack(game);
    const tokens = [game.id("p1", soldier), game.id("p1", mech), game.id("p1", "ogn-271-298")];
    expect(game.state.prompt).toMatchObject({
      type: "targets",
      candidates: [tokens],
      trigger: { eventLocation: "battlefield:0" },
    });
    for (const illegal of [
      game.id("p1", azir),
      game.id("p1", "ogn-219-298"),
      game.id("p1", "sfd-t03"),
      game.id("p2", soldier),
    ])
      expect(game.attempt("p1", { type: "chooseTargets", targets: [[illegal]] })).toMatchObject({
        ok: false,
        state: game.state,
      });
    expect(suggestedActions(game.state, "p1")).toContainEqual(
      expect.objectContaining({ type: "chooseTargets", targets: [tokens] }),
    );
    game.playerOne.chooseTargets([tokens]);
    settle(game);
    for (const token of tokens)
      expect(game.state.cards[token]).toMatchObject({
        location: "battlefield:0",
        movesThisTurn: 1,
      });
    expect(game.state.cards[tokens[0]].ready).toBe(false);
    expect(game.state.cards[tokens[1]].ready).toBe(true);
    expect(game.state.cards[tokens[2]].ready).toBe(false);
    expect(game.state.showdown?.designated?.attack).toEqual(
      expect.arrayContaining(tokens.map((id) => `${id}:${game.state.cards[id].version}`)),
    );
  });
  it.each([false, true])("may decline or select no tokens (decline = %s)", (decline) => {
    const game = battle();
    attack(game);
    const before = game.state.cards[game.id("p1", soldier)];
    game.act("p1", {
      type: "chooseTargets",
      targets: decline ? [] : [[]],
      ...(decline ? { payCost: false } : {}),
    });
    settle(game);
    expect(game.state.cards[before.id]).toEqual(before);
  });
  it.each(["ogs-011-024", "ogn-104-298"])(
    "tokens remain in base after Azir leaves the battlefield via %s",
    (response) => {
      const game = battle();
      attack(game);
      const token = game.id("p1", soldier),
        source = game.id("p1", azir);
      game.playerOne.chooseTargets([[token]]);
      cast(game, response, [[source]]);
      expect(game.state.cards[source].location).not.toBe("battlefield:0");
      expect(game.state.cards[token]).toMatchObject({ location: "p1:base", ready: false });
    },
  );
  it("losing one token target does not prevent another from joining the attack", () => {
    const game = battle();
    attack(game);
    const first = game.id("p1", soldier),
      second = game.id("p1", mech);
    game.playerOne.chooseTargets([[first, second]]);
    cast(game, "ogn-104-298", [[first]]);
    expect(game.state.cards[first].zone).toBe("removed");
    expect(game.state.cards[second].location).toBe("battlefield:0");
  });
  it("does not trigger when conquering an empty battlefield or defending", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { board: [{ cardId: azir }, { cardId: soldier }] },
        p2: { board: [{ cardId: "ogn-088-298" }] },
      },
      fields,
    );
    game.playerOne.move([game.id("p1", azir)], "battlefield:0");
    settle(game);
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.chain).toEqual([]);
    game.pass();
    game.pass();
    settle(game);
    game.playerOne.endTurn();
    settle(game);
    game.playerTwo.move([game.id("p2", "ogn-088-298")], "battlefield:0");
    expect(game.state.showdown?.combat).toBe(true);
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.chain).toEqual([]);
  });
  it("serializes the attack location and selected tokens without losing continuation", () => {
    const game = battle();
    attack(game);
    const action = { type: "chooseTargets" as const, targets: [[game.id("p1", soldier)]] };
    const restored = applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action);
    game.act("p1", action);
    expect(restored.ok).toBe(true);
    expect(JSON.parse(JSON.stringify(restored.state))).toEqual(
      JSON.parse(JSON.stringify(game.state)),
    );
    settle(game);
    expect(game.state.cards[game.id("p1", soldier)].location).toBe("battlefield:0");
  });
});
