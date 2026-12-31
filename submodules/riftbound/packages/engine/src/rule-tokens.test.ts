import { testRunes as runes, runeBoard } from "./test-fixtures.ts";
import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import {
  RiftboundTestEngine,
  applyAction,
  deckIssues,
  keyword,
  suggestedActions,
  tags,
} from "./index.ts";
import type { PlayerId, Location } from "./index.ts";
const fields = ["ogn-278-298", "ogn-280-298"];
const mech = "token:mech",
  soldier = "token:sand-soldier";

function fund(game: RiftboundTestEngine, cardId: string, player: PlayerId = "p1") {
  const cost = getGameplayCard(cardId).cost;
  game.asPlayer(player).energy(cost.energy);
  if (cost.power) game.asPlayer(player).power(runes[cost.domains[0]], cost.power);
}
function play(
  game: RiftboundTestEngine,
  cardId: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  fund(game, cardId, player);
  game.asPlayer(player).play(game.id(player, cardId, "hand"), { targets });
  game.settle({ triggerOrder: "listed" });
}
function expectTokens(
  game: RiftboundTestEngine,
  cardId: string,
  count: number,
  player: PlayerId = "p1",
  location: Location = `${player}:base`,
) {
  const ids = game.ids(player, cardId, "board");
  expect(ids).toHaveLength(count);
  for (const id of ids) {
    expect(game.card(id)).toMatchObject({
      owner: player,
      controller: player,
      ready: false,
      location,
    });
    expect(game.state.events).toContainEqual(
      expect.objectContaining({ type: "played", card: id, location }),
    );
  }
  return ids;
}

describe("rules-defined unit tokens and their producers", () => {
  it.each([mech, soldier])(
    "rejects %s in a deck even though its behavior is supported",
    (cardId) => {
      expect(
        deckIssues(
          {
            legend: "ogs-023-024",
            champion: "ogs-007-024",
            main: [cardId],
            runes: [runes.body],
            battlefields: [fields[0]],
          },
          false,
        ),
      ).toContain(`Invalid main deck card: ${cardId}`);
    },
  );

  it("Assembly Rig recycles a unit as a cost before its Mech is played on resolution", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          board: [...runeBoard(8), { cardId: "sfd-019-221" }],
          trash: ["ogn-219-298", "ogn-040-298"],
        },
      },
      fields,
    );
    const rig = game.id("p1", "sfd-019-221"),
      unit = game.id("p1", "ogn-219-298", "trash"),
      gear = game.id("p1", "ogn-040-298", "trash");
    const action = { type: "activate" as const, card: rig, ability: 0, costs: [[unit]] };
    game.playerOne.energy(1);
    game.playerOne.power(runes.fury);
    expect(game.attempt("p1", { ...action, costs: [[gear]] })).toMatchObject({
      ok: false,
      state: game.state,
    });
    expect(suggestedActions(game.state, "p1")).toContainEqual(expect.objectContaining(action));
    game.act("p1", action);
    expect(game.card(rig).ready).toBe(false);
    expect(game.card(unit).zone).toBe("deck");
    expect(game.playerOne.state.deck.at(-1)).toBe(unit);
    expect(game.ids("p1", mech)).toHaveLength(0);
    expect(game.playerOne.state.energy).toBe(0);
    expect(game.playerOne.state.power.fury).toBe(0);
    game.settle({ triggerOrder: "listed" });
    const [token] = expectTokens(game, mech, 1);
    expect(game.might(token)).toBe(3);
    expect(tags(game.state, game.card(token))).toEqual(["Mech"]);
    game.playerOne.expectFailure(action);
  });

  it("Assembly Rig leaves the trash and readiness unchanged when resource payment fails", () => {
    const game = new RiftboundTestEngine(
      { p1: { board: [{ cardId: "sfd-019-221" }], trash: ["ogn-219-298"] } },
      fields,
    );
    expect(
      game.attempt("p1", {
        type: "activate",
        card: game.id("p1", "sfd-019-221"),
        ability: 0,
        costs: [[game.id("p1", "ogn-219-298", "trash")]],
      }),
    ).toMatchObject({ ok: false, state: game.state });
  });

  it.each([false, true])(
    "Ferrous Forerunner produces Mechs on death, with Karthus = %s",
    (extra) => {
      const game = new RiftboundTestEngine(
        {
          p1: {
            legend: extra ? "ogn-236-298" : undefined,
            hand: ["ogn-229-298"],
            board: [...runeBoard(8), { cardId: "sfd-021-221", location: "battlefield:0" }],
          },
        },
        fields,
      );
      const unit = game.id("p1", "sfd-021-221");
      play(game, "ogn-229-298", [[unit]]);
      expect(game.card(unit).zone).toBe("trash");
      expectTokens(game, mech, extra ? 4 : 2);
    },
  );

  it("a stolen Forerunner gives its controller the tokens and returns the card to its owner", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { board: [{ cardId: "sfd-021-221", location: "battlefield:0" }] },
        p2: { hand: ["ogn-203-298", "ogn-229-298"], board: runeBoard(8) },
      },
      fields,
    );
    const unit = game.id("p1", "sfd-021-221");
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    play(game, "ogn-203-298", [[unit]], "p2");
    play(game, "ogn-229-298", [[unit]], "p2");
    expect(game.playerOne.state.trash).toContain(unit);
    expectTokens(game, mech, 2, "p2");
    expect(game.ids("p1", mech)).toHaveLength(0);
  });

  it.each(["none", "enemy", "friendly", "hexplate"] as const)(
    "Production Surge's discount with %s Mech support",
    (support) => {
      const game = new RiftboundTestEngine(
        {
          p1: {
            hand: ["sfd-076-221"],
            board: [
              ...runeBoard(8),
              { cardId: "sfd-073-221" },
              { cardId: "ogn-219-298" },
              ...(support === "friendly" ? [{ cardId: mech }] : []),
            ],
          },
          p2: { board: support === "enemy" ? [{ cardId: mech }] : [] },
        },
        fields,
      );
      if (support === "hexplate") {
        game.playerOne.power(runes.mind);
        game.playerOne.activate(game.id("p1", "sfd-073-221"), 0, {
          targets: [[game.id("p1", "ogn-219-298", "board")]],
        });
        game.settle({ triggerOrder: "listed" });
      }
      const discounted = support === "friendly" || support === "hexplate";
      game.playerOne.energy(2);
      game.playerOne.power(runes.mind);
      const action = { type: "play" as const, card: game.id("p1", "sfd-076-221") };
      if (!discounted) {
        expect(game.attempt("p1", action)).toMatchObject({ ok: false, state: game.state });
        game.playerOne.energy(2);
      }
      game.act("p1", action);
      game.settle({ triggerOrder: "listed" });
      expect(game.playerOne.state.energy).toBe(0);
      expect(game.playerOne.state.hand).toHaveLength(1);
      expect(game.ids("p1", mech, "board")).toHaveLength(support === "friendly" ? 2 : 1);
    },
  );

  it("Production Surge's draw finishes before the new Mech's granted Vision trigger", () => {
    const game = new RiftboundTestEngine(
      { p1: { hand: ["sfd-076-221"], board: [...runeBoard(8), { cardId: "sfd-065-221" }] } },
      fields,
    );
    const [top, second] = game.playerOne.state.deck;
    play(game, "sfd-076-221");
    expect(game.playerOne.state.hand).toContain(top);
    expect(game.state.prompt).toMatchObject({
      type: "cards",
      reason: "predict",
      options: [second],
    });
    game.playerOne.chooseCards([second]);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.deck.at(-1)).toBe(second);
    expectTokens(game, mech, 1);
  });

  it("Rumble's Might grant stacks on all friendly Mechs including itself and updates after return", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-104-298"],
          board: [
            ...runeBoard(8),
            { cardId: "sfd-089-221" },
            { cardId: "sfd-089a-221" },
            { cardId: mech },
            { cardId: "ogn-219-298" },
          ],
        },
        p2: { board: [{ cardId: mech }] },
      },
      fields,
    );
    const rumble = game.id("p1", "sfd-089-221"),
      token = game.id("p1", mech),
      plain = game.id("p1", "ogn-219-298", "board"),
      enemy = game.id("p2", mech);
    expect(game.might(rumble)).toBe(6);
    expect(game.might(token)).toBe(5);
    expect(game.might(plain)).toBe(4);
    expect(game.might(enemy)).toBe(3);
    play(game, "ogn-104-298", [[rumble]]);
    expect(game.might(rumble)).toBe(4);
    expect(game.might(token)).toBe(4);
  });

  it("losing Rumble's Might bonus destroys a lethally damaged Mech token", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-104-298"],
          board: [...runeBoard(8), { cardId: "sfd-089-221" }, { cardId: mech, damage: 3 }],
        },
      },
      fields,
    );
    const token = game.id("p1", mech);
    expect(game.might(token)).toBe(4);
    play(game, "ogn-104-298", [[game.id("p1", "sfd-089-221")]]);
    expect(game.card(token).zone).toBe("removed");
    expect(game.playerOne.state.trash).not.toContain(token);
  });

  it("Rumble plays a Mech in its base when holding, not for a Rumble in base", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          board: [{ cardId: "sfd-089-221", location: "battlefield:0" }, { cardId: "sfd-089a-221" }],
        },
      },
      fields,
    );
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    game.playerTwo.endTurn();
    game.settle({ triggerOrder: "listed" });
    const [token] = expectTokens(game, mech, 1);
    expect(game.might(token)).toBe(5);
  });

  it.each(["p1:base", "battlefield:0"] as const)(
    "Royal Guard plays a Sand Soldier at %s",
    (location) => {
      const game = new RiftboundTestEngine(
        {
          p1: {
            hand: ["sfd-157-221"],
            board: [...runeBoard(8), { cardId: "ogn-219-298", location: "battlefield:0" }],
          },
        },
        fields,
      );
      fund(game, "sfd-157-221");
      game.playerOne.play(game.id("p1", "sfd-157-221"), { location });
      game.settle({ triggerOrder: "listed" });
      const [token] = expectTokens(game, soldier, 1, "p1", location);
      expect(game.might(token)).toBe(2);
      expect(tags(game.state, game.card(token))).toEqual(["Shurima"]);
      expect(keyword(game.state, game.card(token), "temporary")).toBe(0);
    },
  );

  it("Royal Guard's live here follows a move in response to its play trigger", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["sfd-157-221", "ogs-011-024"],
          board: [...runeBoard(8), { cardId: "ogn-219-298", location: "battlefield:0" }],
        },
      },
      fields,
    );
    fund(game, "sfd-157-221");
    const guard = game.id("p1", "sfd-157-221");
    game.playerOne.play(guard, { location: "battlefield:0" });
    expect(game.card(guard).zone).toBe("board");
    expect(game.ids("p1", soldier)).toHaveLength(0);
    play(game, "ogs-011-024", [[guard]]);
    expectTokens(game, soldier, 1);
  });

  it("Royal Guard cannot play a token here after it leaves the board", () => {
    const game = new RiftboundTestEngine(
      { p1: { hand: ["sfd-157-221", "ogn-104-298"], board: runeBoard(8) } },
      fields,
    );
    fund(game, "sfd-157-221");
    const guard = game.id("p1", "sfd-157-221");
    game.playerOne.play(guard);
    play(game, "ogn-104-298", [[guard]]);
    expect(game.card(guard).zone).toBe("hand");
    expect(game.ids("p1", soldier)).toHaveLength(0);
  });

  it("a created Mech ceases to exist when returned and is absent from the hand", () => {
    const game = new RiftboundTestEngine(
      { p1: { hand: ["sfd-076-221", "ogn-104-298"], board: runeBoard(8) } },
      fields,
    );
    play(game, "sfd-076-221");
    const [token] = expectTokens(game, mech, 1);
    play(game, "ogn-104-298", [[token]]);
    expect(game.card(token).zone).toBe("removed");
    expect(game.playerOne.state.hand).not.toContain(token);
  });

  it("serializes a pending token-producing ability and continues with identical identities", () => {
    const game = new RiftboundTestEngine(
      { p1: { hand: ["sfd-076-221"], board: runeBoard(8) } },
      fields,
    );
    fund(game, "sfd-076-221");
    game.playerOne.play(game.id("p1", "sfd-076-221"));
    game.pass();
    const before = game.state;
    const replay = applyAction(JSON.parse(JSON.stringify(before)), before.priority, {
      type: "pass",
    });
    game.pass();
    expect(replay.ok).toBe(true);
    expect(JSON.parse(JSON.stringify(replay.state))).toEqual(
      JSON.parse(JSON.stringify(game.state)),
    );
    expectTokens(game, mech, 1);
  });
});
