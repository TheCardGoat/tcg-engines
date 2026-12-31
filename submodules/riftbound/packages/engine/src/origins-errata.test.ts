import { describe, expect, it } from "vitest";
import { type Action, type PlayerId, RiftboundTestEngine, applyAction } from "./index.ts";

// https://playriftbound.com/en-us/news/rules-and-releases/riftbound-origins-card-errata/
const syren = "ogn-184-298";
const unforgiven = "ogn-259-298";
const salvage = "ogn-224-298";
const seal = "ogn-040-298";
const guard = "ogn-219-298";
const body = "ogn-126-298";
const order = "ogn-214-298";
const resources = () => [...Array.from({ length: 8 }, () => ({ cardId: body })), { cardId: order }];
const fields = ["ogn-278-298", "ogn-297-298"];

function assertResumes(game: RiftboundTestEngine, player: PlayerId, action: Action) {
  const restored = applyAction(JSON.parse(JSON.stringify(game.state)), player, action);
  game.act(player, action);
  expect(JSON.parse(JSON.stringify(restored))).toEqual(
    JSON.parse(JSON.stringify({ ok: true, state: game.state })),
  );
}

describe("Origins errata: movement to a unit's base", () => {
  for (const owner of ["p1", "p2"] as const) {
    it.each([false, true])(
      `The Syren moves a unit owned by ${owner} without changing ready=%s`,
      (ready) => {
        const game = new RiftboundTestEngine(
          {
            p1: {
              board: [
                ...resources(),
                { cardId: syren },
                { cardId: guard, owner, location: "battlefield:0", ready, damage: 1, buff: 1 },
              ],
            },
          },
          fields,
        );
        const source = game.id("p1", syren);
        const unit = game.id("p1", guard);
        const version = game.state.cards[unit].version;
        game.energy("p1", 1);
        assertResumes(game, "p1", {
          type: "activate",
          card: source,
          ability: 0,
          targets: [[unit]],
        });
        expect(game.state.players.p1.energy).toBe(0);
        expect(game.state.cards[source].ready).toBe(false);
        expect(game.state.cards[unit].location).toBe("battlefield:0");
        game.resolveChain();
        expect(game.state.cards[unit]).toMatchObject({
          location: "p1:base",
          controller: "p1",
          owner,
          ready,
          damage: 1,
          buff: 1,
          version,
        });
        expect(
          game.state.events.filter((event) => event.type === "moved" && event.card === unit),
        ).toHaveLength(1);
        expect(game.state.events.filter((event) => event.type === "recalled")).toHaveLength(0);
      },
    );

    it(`Unforgiven moves a unit owned by ${owner} from its controller's base to a battlefield`, () => {
      const game = new RiftboundTestEngine(
        {
          p1: {
            legend: unforgiven,
            board: [...resources(), { cardId: guard, owner, ready: false }],
          },
        },
        fields,
      );
      const source = game.id("p1", unforgiven);
      const unit = game.id("p1", guard);
      game.energy("p1", 2);
      const before = game.state;
      expect(
        game.attempt("p1", {
          type: "activate",
          card: source,
          ability: 0,
          targets: [[unit]],
          destinations: ["p2:base"],
        }).ok,
      ).toBe(false);
      expect(game.state).toEqual(before);
      assertResumes(game, "p1", {
        type: "activate",
        card: source,
        ability: 0,
        targets: [[unit]],
        destinations: ["battlefield:0"],
      });
      game.resolveChain();
      expect(game.state.cards[unit]).toMatchObject({
        location: "battlefield:0",
        controller: "p1",
        owner,
        ready: false,
      });
      expect(game.state.cards[source].ready).toBe(false);
      expect(game.state.players.p1.energy).toBe(0);
      expect(game.state.showdown).toMatchObject({
        location: "battlefield:0",
        attacker: "p1",
        combat: false,
      });
    });
  }

  it("The Syren cannot recall a unit out of Vilemaw's movement restriction", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          board: [...resources(), { cardId: syren }, { cardId: guard, location: "battlefield:0" }],
        },
      },
      ["ogn-295-298", "ogn-297-298"],
    );
    const unit = game.id("p1", guard),
      source = game.id("p1", syren);
    game.energy("p1", 1);
    game.act("p1", { type: "activate", card: source, ability: 0, targets: [[unit]] });
    game.resolveChain();
    expect(game.state.cards[unit].location).toBe("battlefield:0");
    expect(game.state.cards[source].ready).toBe(false);
    expect(game.state.players.p1.energy).toBe(0);
    expect(
      game.state.events.some((event) => event.type === "moved" || event.type === "recalled"),
    ).toBe(false);
  });

  it("The Syren rejects base units, enemies, and gear without paying its costs", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { board: [...resources(), { cardId: syren }, { cardId: guard }, { cardId: seal }] },
        p2: { board: [{ cardId: guard, location: "battlefield:0" }] },
      },
      fields,
    );
    const source = game.id("p1", syren);
    game.energy("p1", 1);
    const before = game.state;
    for (const target of [game.id("p1", guard), game.id("p2", guard), game.id("p1", seal)]) {
      expect(
        game.attempt("p1", { type: "activate", card: source, ability: 0, targets: [[target]] }).ok,
      ).toBe(false);
      expect(game.state).toEqual(before);
    }
  });
});

describe("Origins errata: Salvage's optional gear target", () => {
  it.each(["none", "p1", "p2"] as const)("chooses %s gear and draws exactly once", (chosen) => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: [salvage], board: [...resources(), { cardId: seal }] },
        p2: { board: [{ cardId: seal }] },
      },
      fields,
    );
    const gears = [game.id("p1", seal), game.id("p2", seal)];
    game.energy("p1", 2);
    game.power("p1", order);
    const targets = chosen === "none" ? [] : [game.id(chosen, seal)];
    game.act("p1", { type: "play", card: game.id("p1", salvage), targets: [targets] });
    expect(game.state.players.p1.hand).toHaveLength(0);
    game.resolveChain();
    for (const id of gears)
      expect(game.state.cards[id].zone).toBe(targets.includes(id) ? "trash" : "board");
    expect(game.state.players.p1.hand).toHaveLength(1);
    expect(game.state.players.p1.deck).toHaveLength(19);
  });

  it("rejects two gear targets and still draws if its one target leaves before resolution", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: [salvage], board: [...resources(), { cardId: "sfd-t03" }] },
        p2: { board: [{ cardId: seal }] },
      },
      fields,
    );
    const own = game.id("p1", "sfd-t03"),
      other = game.id("p2", seal),
      spell = game.id("p1", salvage);
    game.energy("p1", 2);
    game.power("p1", order);
    const before = game.state;
    expect(game.attempt("p1", { type: "play", card: spell, targets: [[own, other]] }).ok).toBe(
      false,
    );
    expect(game.state).toEqual(before);
    game.act("p1", { type: "play", card: spell, targets: [[own]] });
    game.act("p1", { type: "activate", card: own, ability: 0, costs: [[own]] });
    expect(game.state.cards[own].zone).toBe("removed");
    game.resolveChain();
    expect(game.state.cards[other].zone).toBe("board");
    expect(game.state.players.p1.hand).toHaveLength(1);
    expect(game.state.players.p1.deck).toHaveLength(19);
    expect(
      game.state.events.filter((event) => event.type === "killed" && event.card === own),
    ).toHaveLength(1);
  });
});
