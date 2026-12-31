import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction, projectGame } from "./index.ts";
import type { PlayerFixture, PlayerId } from "./index.ts";

const crab = "unl-053-219",
  stare = "unl-107-219",
  small = "ogn-044-298",
  unit = "ogn-219-298",
  big = "ogn-088-298",
  retreat = "ogn-104-298",
  discipline = "ogn-058-298",
  vengeance = "ogn-229-298",
  hidden = "sfd-145-221",
  cat = "ogn-135-298",
  portal = "sfd-078-221";
const runes = {
  fury: "ogn-007-298",
  calm: "ogn-042-298",
  mind: "ogn-089-298",
  body: "ogn-126-298",
  chaos: "ogn-166-298",
  order: "ogn-214-298",
};
const resources = () =>
  Object.values(runes).flatMap((cardId) => Array.from({ length: 12 }, () => ({ cardId })));
function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}, field = "ogn-278-298") {
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    [field, "ogn-297-298"],
  );
}

function fund(game: RiftboundTestEngine, cardId: string, player: PlayerId = "p1") {
  if (game.state.priority !== player) game.pass();
  const cost = getGameplayCard(cardId).cost;
  game.asPlayer(player).energy(cost.energy);
  if (cost.power) game.asPlayer(player).power(runes[cost.domains[0]], cost.power);
}
function cast(
  game: RiftboundTestEngine,
  cardId: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  fund(game, cardId, player);
  game.asPlayer(player).play(game.id(player, cardId, "hand"), { targets });
  game.settle({ triggerOrder: "listed" });
}
function end(game: RiftboundTestEngine) {
  game.asPlayer(game.state.turnPlayer).endTurn();
  game.settle({ triggerOrder: "listed" });
}

describe("Scuttle Crab", () => {
  it("draws on play, survives at zero Might, and gains no XP merely for entering", () => {
    const game = setup({ hand: [crab], deck: [small] });
    cast(game, crab);
    expect(game.card(game.id("p1", crab)).zone).toBe("board");
    expect(game.might(game.id("p1", crab))).toBe(0);
    expect(game.playerOne.state.hand).toEqual([game.id("p1", small)]);
    expect(game.playerOne.state.xp).toBe(0);
  });
  it("can conquer and hold with zero Might", () => {
    const game = setup({ board: [{ cardId: crab }] });
    game.playerOne.move([game.id("p1", crab)], "battlefield:0");
    game.settle({ triggerOrder: "listed" });
    game.pass();
    game.pass();
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.points).toBe(1);
    end(game);
    end(game);
    expect(game.playerOne.state.points).toBe(2);
    expect(game.card(game.id("p1", crab)).zone).toBe("board");
  });
  function exposed() {
    const game = setup(
      { board: [{ cardId: crab }] },
      {
        hand: [hidden, cat, vengeance, discipline],
        board: [
          { cardId: unit, location: "battlefield:0" },
          { cardId: unit, location: "battlefield:1" },
        ],
      },
    );
    end(game);
    const facedown = game.id("p2", hidden, "hand");
    game.playerTwo.power(runes.calm);
    game.playerTwo.hide(facedown, "battlefield:0");
    expect(projectGame(game.state, "p1").hidden[0]).not.toHaveProperty("cardId");
    cast(game, vengeance, [[game.id("p1", crab)]], "p2");
    return { game, facedown };
  }
  it("reveals the current opponent hand publicly but grants facedown visibility only to its controller", () => {
    const { game, facedown } = exposed();
    expect(game.playerOne.state.xp).toBe(1);
    expect(game.playerTwo.state.xp).toBe(0);
    expect(projectGame(game.state, "p1").hidden).toContainEqual(game.card(facedown));
    expect(projectGame(game.state, "p2").hidden).toContainEqual(game.card(facedown));
    expect(projectGame(game.state).hidden[0]).not.toHaveProperty("cardId");
    const reveals = projectGame(game.state)
      .events.filter((e) => e.type === "revealed")
      .map((e) => e.card);
    expect(reveals).toEqual(expect.arrayContaining(game.playerTwo.state.hand));
    expect(reveals).not.toContain(facedown);
    expect(projectGame(game.state, "p1").players.p2.hand).toBeUndefined();
    expect(projectGame(game.state, "p1").players.p2).not.toHaveProperty("deck");
  });
  it("covers cards hidden later in the same turn, including after JSON restoration", () => {
    const { game } = exposed();
    game.playerTwo.power(runes.calm);
    const later = game.id("p2", cat, "hand");
    const restored = applyAction(JSON.parse(JSON.stringify(game.state)), "p2", {
      type: "hide",
      card: later,
      location: "battlefield:1",
    });
    expect(restored.ok).toBe(true);
    expect(projectGame(restored.state, "p1").hidden).toHaveLength(2);
    expect(projectGame(restored.state, "p1").hidden).toContainEqual(restored.state.cards[later]);
    expect(projectGame(restored.state).hidden.every((c) => !("cardId" in c))).toBe(true);
  });
  it("expires at the end of the turn in which Deathknell resolved", () => {
    const { game, facedown } = exposed();
    end(game);
    expect(game.card(facedown).zone).toBe("hidden");
    expect(projectGame(game.state, "p1").hidden[0]).not.toHaveProperty("cardId");
    expect(projectGame(game.state, "p2").hidden[0]).toHaveProperty("cardId", hidden);
    expect(game.playerOne.state.xp).toBe(1);
  });
  it("uses controller privacy for a facedown card with a different owner", () => {
    const { game, facedown } = exposed();
    end(game);
    const state = game.state;
    // Projection contract: ownership and control are independent serialized fields.
    state.cards[facedown].owner = "p1";
    expect(projectGame(state, "p1").hidden[0]).not.toHaveProperty("cardId");
    expect(projectGame(state, "p2").hidden[0]).toHaveProperty("cardId", hidden);
    expect(projectGame(state).hidden[0]).not.toHaveProperty("cardId");
  });
  it("does not grant Deathknell effects when returned to hand", () => {
    const game = setup({ board: [{ cardId: crab }], hand: [retreat] });
    cast(game, retreat, [[game.id("p1", crab)]]);
    expect(game.playerOne.state.xp).toBe(0);
    expect(game.playerOne.state.visibleHiddenOf ?? []).toEqual([]);
  });
  it("gives Deathknell to the controller rather than the owner", () => {
    const game = setup({ hand: [vengeance] }, { board: [{ cardId: crab, owner: "p1" }] });
    cast(game, vengeance, [[game.id("p2", crab)]]);
    expect(game.playerTwo.state.xp).toBe(1);
    expect(game.playerTwo.state.visibleHiddenOf).toEqual(["p1"]);
    expect(game.playerOne.state.xp).toBe(0);
  });
});

describe("Stare Down", () => {
  it("moves only strictly smaller enemies at the chosen battlefield and gains XP", () => {
    const game = setup(
      { hand: [stare], board: [{ cardId: unit }] },
      {
        board: [
          { cardId: small, location: "battlefield:0" },
          { cardId: unit, location: "battlefield:0" },
          { cardId: big, location: "battlefield:0" },
          { cardId: small, location: "battlefield:1" },
        ],
      },
    );
    const enemies = game.ids("p2", small, "board");
    cast(game, stare, [[game.id("p1", unit, "board")], ["battlefield:0"]]);
    expect(game.card(enemies[0]).location).toBe("p2:base");
    expect(game.card(enemies[1]).location).toBe("battlefield:1");
    expect(game.card(game.id("p2", unit, "board")).location).toBe("battlefield:0");
    expect(game.card(game.id("p2", big, "board")).location).toBe("battlefield:0");
    expect(game.playerOne.state.xp).toBe(1);
  });
  it("compares the chosen unit's live Might after a response", () => {
    const game = setup(
      { hand: [stare, discipline], board: [{ cardId: small }] },
      { board: [{ cardId: small, location: "battlefield:0" }] },
    );
    const chosen = game.id("p1", small, "board"),
      enemy = game.id("p2", small, "board");
    fund(game, stare);
    game.playerOne.play(game.id("p1", stare), { targets: [[chosen], ["battlefield:0"]] });
    cast(game, discipline, [[chosen]]);
    expect(game.card(enemy).location).toBe("p2:base");
  });
  it("also compares enemy Might at resolution", () => {
    const game = setup(
      { hand: [stare], board: [{ cardId: unit }] },
      { hand: [discipline], board: [{ cardId: small, location: "battlefield:0" }] },
    );
    const enemy = game.id("p2", small, "board");
    fund(game, stare);
    game.playerOne.play(game.id("p1", stare), {
      targets: [[game.id("p1", unit, "board")], ["battlefield:0"]],
    });
    cast(game, discipline, [[enemy]], "p2");
    expect(game.card(enemy).location).toBe("battlefield:0");
    expect(game.playerOne.state.xp).toBe(1);
  });
  it("still gains XP if its chosen unit becomes a mistarget", () => {
    const game = setup(
      { hand: [stare, retreat], board: [{ cardId: unit }] },
      { board: [{ cardId: small, location: "battlefield:0" }] },
    );
    const chosen = game.id("p1", unit, "board"),
      enemy = game.id("p2", small, "board");
    fund(game, stare);
    game.playerOne.play(game.id("p1", stare), { targets: [[chosen], ["battlefield:0"]] });
    cast(game, retreat, [[chosen]]);
    expect(game.card(chosen).zone).toBe("hand");
    expect(game.card(enemy).location).toBe("battlefield:0");
    expect(game.playerOne.state.xp).toBe(1);
  });
  it("does not move friendly units at the chosen battlefield", () => {
    const game = setup({
      hand: [stare],
      board: [{ cardId: unit }, { cardId: small, location: "battlefield:0" }],
    });
    cast(game, stare, [[game.id("p1", unit, "board")], ["battlefield:0"]]);
    expect(game.card(game.id("p1", small, "board")).location).toBe("battlefield:0");
    expect(game.playerOne.state.xp).toBe(1);
  });
  it("gains XP with an empty battlefield or a zero Might chosen unit", () => {
    const game = setup({ hand: [stare], board: [{ cardId: crab }] });
    cast(game, stare, [[game.id("p1", crab)], ["battlefield:0"]]);
    expect(game.playerOne.state.xp).toBe(1);
  });
  it("does not charge Deflect for enemy units affected without being chosen", () => {
    const game = setup(
      { hand: [stare], board: [{ cardId: unit }] },
      { board: [{ cardId: "unl-t02", location: "battlefield:0" }] },
    );
    cast(game, stare, [[game.id("p1", unit, "board")], ["battlefield:0"]]);
    expect(game.card(game.id("p2", "unl-t02")).location).toBe("p2:base");
  });
  it("obeys Vilemaw's Lair's movement restriction and still grants XP", () => {
    const game = setup(
      { hand: [stare], board: [{ cardId: unit }] },
      { board: [{ cardId: small, location: "battlefield:0" }] },
      "ogn-295-298",
    );
    cast(game, stare, [[game.id("p1", unit, "board")], ["battlefield:0"]]);
    expect(game.card(game.id("p2", small, "board")).location).toBe("battlefield:0");
    expect(game.playerOne.state.xp).toBe(1);
  });
  it("emits a move and triggers Nilah's XP, preserving exhaustion", () => {
    const nilah = "unl-115-219";
    const game = setup(
      { hand: [stare], board: [{ cardId: big }] },
      { board: [{ cardId: nilah, location: "battlefield:0", ready: false }] },
    );
    cast(game, stare, [[game.id("p1", big)], ["battlefield:0"]]);
    expect(game.card(game.id("p2", nilah))).toMatchObject({
      location: "p2:base",
      ready: false,
    });
    expect(game.playerTwo.state.xp).toBe(1);
    expect(game.playerOne.state.xp).toBe(1);
  });
  it("remaps both the battlefield and comparison unit for each Repeat execution", () => {
    const game = setup(
      { hand: [stare], board: [{ cardId: unit }, { cardId: big }, { cardId: portal }] },
      {
        board: [
          { cardId: small, location: "battlefield:0" },
          { cardId: unit, location: "battlefield:1" },
        ],
      },
    );
    game.playerOne.power(runes.calm);
    game.playerOne.activate(game.id("p1", portal), 0);
    game.settle({ triggerOrder: "listed" });
    game.playerOne.energy(4);
    game.playerOne.play(game.id("p1", stare), {
      repeat: [0],
      targets: [
        [game.id("p1", unit, "board")],
        ["battlefield:0"],
        [game.id("p1", big)],
        ["battlefield:1"],
      ],
    });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(game.id("p2", small, "board")).location).toBe("p2:base");
    expect(game.card(game.id("p2", unit, "board")).location).toBe("p2:base");
    expect(game.playerOne.state.xp).toBe(2);
  });
  it("offers executable choices and rejects choosing an enemy as the comparison unit", () => {
    const game = setup(
      { hand: [stare], board: [{ cardId: unit }] },
      { board: [{ cardId: small, location: "battlefield:0" }] },
    );
    fund(game, stare);
    const before = game.state,
      card = game.id("p1", stare);
    game.playerOne.expectFailure({
      type: "play",
      card,
      targets: [[game.id("p2", small, "board")], ["battlefield:0"]],
    });
    expect(game.state).toEqual(before);
    const action = game.playerOne.findSuggestedAction((a) => a.type === "play" && a.card === card);
    expect(action).toBeDefined();
    if (!action) throw new Error("Missing Stare Down play");
    game.act("p1", action);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.xp).toBe(1);
  });
});
