import { testRunes as runeIds, runeBoard } from "./test-fixtures.ts";
import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, projectGame, applyAction, suggestedActions } from "./index.ts";
import type { PlayerId } from "./index.ts";
const fields = ["ogn-280-298", "ogn-297-298"];
function fund(game: RiftboundTestEngine, id: string, player: PlayerId = "p1") {
  const cost = getGameplayCard(id).cost;
  game.asPlayer(player).energy(cost.energy);
  if (cost.power) game.asPlayer(player).power(runeIds[cost.domains[0]], cost.power);
}
function play(
  game: RiftboundTestEngine,
  id: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  fund(game, id, player);
  game.asPlayer(player).play(game.id(player, id, "hand"), { targets });
}

describe("Hidden capacity and costs", () => {
  function fieldBoard() {
    return [...runeBoard(12), { cardId: "ogn-049-298", location: "battlefield:0" as const }];
  }
  it.each(["ogn-278-298", "ogn-280-298"])(
    "enforces hidden capacity at %s without exposing identities",
    (field) => {
      const game = new RiftboundTestEngine(
        { p1: { hand: ["ogn-083-298", "ogn-057-298", "ogn-053-298"], board: fieldBoard() } },
        [field, fields[1]],
      );
      game.playerOne.power(runeIds.mind, 3);
      const ids = game.playerOne.state.hand;
      const capacity = field === "ogn-278-298" ? 2 : 1;
      for (const id of ids.slice(0, capacity)) game.playerOne.hide(id, "battlefield:0");
      const before = game.state;
      game.playerOne.expectFailure({
        type: "hide",
        card: ids[capacity],
        location: "battlefield:0",
      });
      expect(game.state).toEqual(before);
      expect(projectGame(game.state, "p1").hidden).toHaveLength(capacity);
      for (const card of projectGame(game.state, "p2").hidden)
        expect(card).not.toHaveProperty("cardId");
      expect(game.playerOne.state.power.mind).toBe(3 - capacity);
      expect(game.playerOne.state.played).toBe(0);
    },
  );
  it("playing one Bandle Tree card frees only its slot", () => {
    const game = new RiftboundTestEngine(
      { p1: { hand: ["ogn-083-298", "ogn-057-298", "ogn-053-298"], board: fieldBoard() } },
      ["ogn-278-298", fields[1]],
    );
    const first = game.id("p1", "ogn-083-298", "hand"),
      second = game.id("p1", "ogn-057-298", "hand"),
      third = game.id("p1", "ogn-053-298", "hand");
    game.playerOne.power(runeIds.mind, 2);
    for (const card of [first, second]) game.playerOne.hide(card, "battlefield:0");
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    game.playerTwo.endTurn();
    game.settle({ triggerOrder: "listed" });
    game.playerOne.play(first);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(second).zone).toBe("hidden");
    expect(game.card(first).zone).toBe("trash");
    game.playerOne.power(runeIds.mind, 1);
    game.playerOne.hide(third, "battlefield:0");
    expect(projectGame(game.state, "p2").hidden).toHaveLength(2);
  });
  it("losing Bandle Tree removes both hidden cards", () => {
    const game = new RiftboundTestEngine(
      { p1: { hand: ["ogn-083-298", "ogn-057-298", "ogn-104-298"], board: fieldBoard() } },
      ["ogn-278-298", fields[1]],
    );
    const hidden = [game.id("p1", "ogn-083-298", "hand"), game.id("p1", "ogn-057-298", "hand")];
    game.playerOne.power(runeIds.mind, 2);
    for (const id of hidden) game.playerOne.hide(id, "battlefield:0");
    play(game, "ogn-104-298", [[game.id("p1", "ogn-049-298")]]);
    game.settle({ triggerOrder: "listed" });
    expect(hidden.map((id) => game.card(id).zone)).toEqual(["trash", "trash"]);
    expect(projectGame(game.state, "p2").hidden).toHaveLength(0);
  });
  it.each(["energy", "power"] as const)(
    "Swift Scout allows choosing the %s hide payment",
    (payment) => {
      const game = new RiftboundTestEngine(
        { p1: { legend: "ogn-263-298", hand: ["ogn-083-298"], board: fieldBoard() } },
        fields,
      );
      const card = game.id("p1", "ogn-083-298", "hand");
      game.playerOne.energy(1);
      game.playerOne.power(runeIds.chaos, 1);
      expect([...suggestedActions(game.state, "p1")]).toContainEqual(
        expect.objectContaining({ type: "hide", card }),
      );
      game.playerOne.hide(card, "battlefield:0", { payment });
      expect(game.playerOne.state.energy).toBe(payment === "energy" ? 0 : 1);
      expect(game.playerOne.state.power.chaos).toBe(payment === "power" ? 0 : 1);
      expect(game.card(game.id("p1", "ogn-263-298")).ready).toBe(true);
      game.playerOne.expectFailure({ type: "play", card });
    },
  );
  it("suggests the Energy payment without available Power and rejects it without Swift Scout", () => {
    for (const present of [true, false]) {
      const game = new RiftboundTestEngine(
        {
          p1: {
            legend: present ? "ogn-263-298" : undefined,
            hand: ["ogn-083-298"],
            board: fieldBoard(),
          },
        },
        fields,
      );
      game.playerOne.energy(1);
      const action = {
        type: "hide" as const,
        card: game.id("p1", "ogn-083-298", "hand"),
        location: "battlefield:0" as const,
        payment: "energy" as const,
      };
      expect(
        game.playerOne.hasSuggestedAction((a) => a.type === "hide" && a.payment === "energy"),
      ).toBe(present);
      expect(game.attempt("p1", action).ok).toBe(present);
    }
  });
  it.each(["champion", "friendly", "stolen"] as const)(
    "Swift Scout retrieves an owned Teemo from %s",
    (where) => {
      const game = new RiftboundTestEngine(
        {
          p1: {
            legend: "ogn-263-298",
            board: [...runeBoard(12), ...(where === "friendly" ? [{ cardId: "ogn-197-298" }] : [])],
            champion: where === "champion" ? "ogn-197-298" : undefined,
          },
          p2: { board: where === "stolen" ? [{ cardId: "ogn-197-298", owner: "p1" }] : [] },
        },
        fields,
      );
      const teemo = game.id(where === "stolen" ? "p2" : "p1", "ogn-197-298");
      const scout = game.id("p1", "ogn-263-298");
      game.playerOne.energy(1);
      game.playerOne.activate(scout, 0, { targets: [[teemo]] });
      expect(game.card(scout).ready).toBe(false);
      game.settle({ triggerOrder: "listed" });
      expect(game.card(teemo)).toMatchObject({
        zone: "hand",
        owner: "p1",
        controller: "p1",
      });
      expect(game.playerOne.state.hand).toContain(teemo);
    },
  );
  it("rejects an opponent-owned Teemo, non-Teemo unit, and Teemo in the trash", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          legend: "ogn-263-298",
          board: [
            ...runeBoard(12),
            { cardId: "ogn-197-298", owner: "p2" },
            { cardId: "ogn-049-298" },
          ],
          trash: ["ogn-121-298"],
        },
      },
      fields,
    );
    game.playerOne.energy(1);
    const before = game.state;
    for (const id of [
      game.id("p1", "ogn-197-298"),
      game.id("p1", "ogn-049-298"),
      game.id("p1", "ogn-121-298", "trash"),
    ]) {
      game.playerOne.expectFailure({
        type: "activate",
        card: game.id("p1", "ogn-263-298"),
        ability: 0,
        targets: [[id]],
      });
      expect(game.state).toEqual(before);
    }
  });
  it("Guerilla Warfare recovers both Hidden spells and units from its caster's trash", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-264-298"],
          trash: ["ogn-083-298", "ogn-197-298", "ogn-049-298"],
          board: fieldBoard(),
        },
        p2: { trash: ["ogn-083-298"] },
      },
      fields,
    );
    fund(game, "ogn-264-298");
    const spell = game.id("p1", "ogn-264-298", "hand");
    const before = game.state;
    for (const id of [
      game.id("p1", "ogn-049-298", "trash"),
      game.id("p2", "ogn-083-298", "trash"),
    ]) {
      game.playerOne.expectFailure({ type: "play", card: spell, targets: [[id]] });
      expect(game.state).toEqual(before);
    }
    const recovered = [
      game.id("p1", "ogn-083-298", "trash"),
      game.id("p1", "ogn-197-298", "trash"),
    ];
    game.playerOne.play(spell, { targets: [recovered] });
    expect(game.playerOne.state.freeHide).toBeUndefined();
    game.settle({ triggerOrder: "listed" });
    expect(recovered.map((id) => game.card(id).zone)).toEqual(["hand", "hand"]);
    expect(projectGame(game.state, "p2").players.p1.freeHide).toBe(true);
    game.playerOne.hide(recovered[0], "battlefield:0");
    expect(game.playerOne.state.energy).toBe(0);
  });
  it("free hiding permits zero recovered cards but keeps keyword, control, capacity and timing restrictions", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-264-298", "ogn-083-298", "ogn-057-298", "ogn-219-298"],
          board: fieldBoard(),
        },
      },
      fields,
    );
    play(game, "ogn-264-298", [[]]);
    game.settle({ triggerOrder: "listed" });
    const hidden = game.id("p1", "ogn-083-298", "hand");
    game.playerOne.expectFailure({ type: "hide", card: hidden, location: "battlefield:1" });
    game.playerOne.expectFailure({
      type: "hide",
      card: game.id("p1", "ogn-219-298", "hand"),
      location: "battlefield:0",
    });
    game.playerOne.hide(hidden, "battlefield:0");
    game.playerOne.expectFailure({
      type: "hide",
      card: game.id("p1", "ogn-057-298", "hand"),
      location: "battlefield:0",
    });
    game.playerOne.expectFailure({ type: "play", card: hidden });
  });
  it("free hiding expires at turn end and its serialized permission is preserved", () => {
    const game = new RiftboundTestEngine(
      { p1: { hand: ["ogn-264-298", "ogn-083-298"], board: fieldBoard() } },
      fields,
    );
    play(game, "ogn-264-298", [[]]);
    game.settle({ triggerOrder: "listed" });
    const saved = JSON.parse(JSON.stringify(game.state));
    const action = {
      type: "hide" as const,
      card: game.id("p1", "ogn-083-298", "hand"),
      location: "battlefield:0" as const,
    };
    expect(applyAction(saved, "p1", action).ok).toBe(true);
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.freeHide).toBe(false);
    game.playerTwo.endTurn();
    game.settle({ triggerOrder: "listed" });
    game.playerOne.expectFailure(action);
  });
});
