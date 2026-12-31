import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, might, projectGame } from "./index.ts";
import type { PlayerFixture, PlayerId } from "./index.ts";

const guard = "ogn-219-298",
  back = "ogn-206-298",
  retreat = "ogn-104-298",
  monk = "ogn-141-298";
const runes = {
  fury: "ogn-007-298",
  calm: "ogn-042-298",
  mind: "ogn-089-298",
  body: "ogn-126-298",
  chaos: "ogn-166-298",
  order: "ogn-214-298",
};
function setup(p1: PlayerFixture, p2: PlayerFixture = {}) {
  const resources = () =>
    Object.values(runes).flatMap((cardId) => Array.from({ length: 8 }, () => ({ cardId })));
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    ["ogn-278-298", "ogn-297-298"],
  );
}
function fund(game: RiftboundTestEngine, id: string, player: PlayerId = "p1") {
  const cost = getGameplayCard(id).cost;
  game.energy(player, cost.energy);
  if (cost.power) game.power(player, runes[cost.domains[0]], cost.power);
}
function play(game: RiftboundTestEngine, id: string, targets: string[][] = []) {
  fund(game, id);
  game.act("p1", { type: "play", card: game.id("p1", id, "hand"), targets });
}
function settle(game: RiftboundTestEngine) {
  for (let i = 0; i < 100; i++) {
    const s = game.state;
    if (s.prompt?.type === "orderTriggers")
      game.act(s.prompt.player, { type: "orderTriggers", ids: s.prompt.ids });
    else if (s.prompt || !s.chain.length) return;
    else game.pass();
  }
  throw new Error("Chain did not settle");
}
// Origins FAQ 48–52; current Core 355.2, 355.4, 355.8, 355.10.f, 355.13, 355.15.
// https://playriftbound.com/en-us/news/rules-and-releases/riftbound-origins-faq/
// https://cmsassets.rgpub.io/sanity/files/dsfx7636/news_live/5c7946f7c3b8c6e0faff85ab6dadc6d2e721ea94.pdf
describe("Origins FAQ: finalizing choices", () => {
  it("Charm fixes its destination before responses even when its target moves elsewhere", () => {
    const charm = "ogn-043-298",
      flash = "ogs-011-024";
    const game = setup(
      { hand: [charm], board: [{ cardId: guard, location: "battlefield:1" }] },
      { hand: [flash], board: [{ cardId: guard, location: "battlefield:0" }] },
    );
    const enemy = game.id("p2", guard, "board"),
      spell = game.id("p1", charm);
    fund(game, charm);
    game.act("p1", {
      type: "play",
      card: spell,
      targets: [[enemy]],
      destinations: ["battlefield:1"],
    });
    expect(game.state.chain[0].destinations).toEqual(["battlefield:1"]);
    expect(game.state.cards[enemy].location).toBe("battlefield:0");
    expect(game.state.events.filter((e) => e.type === "targeted").map((e) => e.card)).toEqual([
      enemy,
    ]);
    expect(
      game.attempt("p1", { type: "chooseTargets", targets: [[enemy]], destinations: ["p2:base"] })
        .ok,
    ).toBe(false);
    game.pass();
    fund(game, flash, "p2");
    game.act("p2", { type: "play", card: game.id("p2", flash), targets: [[enemy]] });
    game.pass();
    game.pass();
    expect(game.state.cards[enemy].location).toBe("p2:base");
    expect(game.state.chain[0].destinations).toEqual(["battlefield:1"]);
    settle(game);
    expect(game.state.cards[enemy]).toMatchObject({
      zone: "board",
      location: "battlefield:1",
      controller: "p2",
    });
  });

  it("Standard Move changes location immediately without a target or chain item", () => {
    const game = setup({ board: [{ cardId: guard }] }, { hand: ["ogn-095-298"] });
    const moved = game.id("p1", guard, "board");
    game.act("p1", { type: "move", cards: [moved], destination: "battlefield:0" });
    expect(game.state.cards[moved]).toMatchObject({ location: "battlefield:0", ready: false });
    expect(game.state.chain).toEqual([]);
    expect(game.state.events.filter((e) => e.type === "targeted")).toEqual([]);
    expect(game.state.showdown?.location).toBe("battlefield:0");
    // The opponent's Reaction sees the already-completed move during the showdown.
    game.pass();
    fund(game, "ogn-095-298", "p2");
    game.act("p2", { type: "play", card: game.id("p2", "ogn-095-298"), targets: [[moved]] });
    settle(game);
    expect(game.state.cards[moved].location).toBe("battlefield:0");
    expect(might(game.state, game.state.cards[moved])).toBe(3);
  });

  it("Back to Back requires exactly two distinct friendly units at finalization", () => {
    const game = setup(
      { hand: [back], board: [{ cardId: guard }, { cardId: guard }, { cardId: guard }] },
      { board: [{ cardId: guard }] },
    );
    const [first, second, third] = game.ids("p1", guard, "board"),
      enemy = game.id("p2", guard, "board");
    fund(game, back);
    const before = game.state,
      card = game.id("p1", back);
    for (const targets of [[], [first], [first, first], [first, enemy], [first, second, third]])
      expect(game.attempt("p1", { type: "play", card, targets: [targets] }).ok).toBe(false);
    expect(game.state).toEqual(before);
    game.act("p1", { type: "play", card, targets: [[first, second]] });
    expect(game.state.chain[0].targets[0].map((ref) => ref.id)).toEqual([first, second]);
    settle(game);
    expect([first, second, third].map((id) => might(game.state, game.state.cards[id]))).toEqual([
      6, 6, 4,
    ]);
  });

  it.each([0, 1, 2])(
    "Back to Back resolves after %s original targets leave without choosing replacements",
    (departed) => {
      const student = "ogn-103-298";
      const game = setup({
        hand: [back, ...Array<string>(departed).fill(retreat)],
        board: [{ cardId: guard }, { cardId: guard }, { cardId: guard }, { cardId: student }],
      });
      const units = game.ids("p1", guard, "board"),
        chosen = units.slice(0, 2),
        originalSpell = game.id("p1", back);
      play(game, back, [chosen]);
      for (const id of chosen.slice(0, departed)) play(game, retreat, [[id]]);
      settle(game);
      expect(game.state.prompt).toBeUndefined();
      expect(game.state.chain).toEqual([]);
      for (const id of chosen.slice(0, departed)) expect(game.state.cards[id].zone).toBe("hand");
      for (const id of chosen.slice(departed))
        expect(might(game.state, game.state.cards[id])).toBe(6);
      expect(might(game.state, game.state.cards[units[2]])).toBe(4);
      expect(game.state.cards[originalSpell].zone).toBe("trash");
      // Even with no surviving targets, Back to Back resolves and triggers Student.
      expect(might(game.state, game.state.cards[game.id("p1", student)])).toBe(3 + departed);
      game.act("p1", { type: "endTurn" });
      for (const id of chosen.slice(departed))
        expect(might(game.state, game.state.cards[id])).toBe(4);
    },
  );

  it("Jayce's two-gear activated ability requires both targets before exhausting him", () => {
    const jayce = "ven-149-166",
      tome = "ogn-032-298";
    const game = setup({
      legend: jayce,
      board: [
        { cardId: tome, ready: false },
        { cardId: tome, ready: false },
        { cardId: tome, ready: false },
        { cardId: guard },
      ],
    });
    const id = game.id("p1", jayce),
      gears = game.ids("p1", tome, "board");
    game.energy("p1", 2);
    game.power("p1", runes.fury);
    game.power("p1", runes.order);
    game.act("p1", { type: "activate", card: id, ability: game.abilityId(id, "empower") });
    settle(game);
    game.energy("p1", 1);
    const before = game.state;
    for (const targets of [
      [],
      [gears[0]],
      [gears[0], gears[0]],
      gears,
      [gears[0], game.id("p1", guard, "board")],
    ])
      expect(
        game.attempt("p1", {
          type: "activate",
          card: id,
          ability: "native:empowered:0",
          targets: [targets],
        }).ok,
      ).toBe(false);
    expect(game.state).toEqual(before);
    game.act("p1", {
      type: "activate",
      card: id,
      ability: "native:empowered:0",
      targets: [gears.slice(0, 2)],
    });
    expect(game.state.cards[id].ready).toBe(false);
    expect(gears.map((g) => game.state.cards[g].ready)).toEqual([false, false, false]);
    settle(game);
    expect(gears.map((g) => game.state.cards[g].ready)).toEqual([true, true, false]);
  });

  it.each([0, 1, 2])("Kinkou Monk finalizes with %s other friendly targets", (count) => {
    const game = setup({
      hand: [monk],
      board: Array.from({ length: count }, () => ({ cardId: guard })),
    });
    const selected = game.ids("p1", guard, "board");
    play(game, monk);
    expect(game.state.prompt?.type).toBe("targets");
    game.act("p1", { type: "chooseTargets", targets: [selected] });
    expect(selected.every((id) => game.state.cards[id].buff === 0)).toBe(true);
    settle(game);
    expect(selected.every((id) => game.state.cards[id].buff === 1)).toBe(true);
    expect(game.state.cards[game.id("p1", monk)].buff).toBe(0);
    expect(game.state.prompt).toBeUndefined();
  });
  it("Kinkou Monk rejects itself, enemy units, duplicates, and more than two targets", () => {
    const game = setup(
      {
        hand: [monk, retreat],
        board: [{ cardId: guard, buff: 1 }, { cardId: guard }, { cardId: guard }],
      },
      { board: [{ cardId: guard }] },
    );
    const [first, second, third] = game.ids("p1", guard, "board");
    play(game, monk);
    const before = game.state;
    for (const targets of [
      [game.id("p1", monk)],
      [game.id("p2", guard, "board")],
      [first, first],
      [first, second, third],
    ])
      expect(game.attempt("p1", { type: "chooseTargets", targets: [targets] }).ok).toBe(false);
    expect(game.state).toEqual(before);
    game.act("p1", { type: "chooseTargets", targets: [[first, second]] });
    play(game, retreat, [[second]]);
    settle(game);
    expect(game.state.cards[first].buff).toBe(1);
    expect(game.state.cards[second].zone).toBe("hand");
    expect(game.state.cards[third].buff).toBe(0);
    expect(game.state.prompt).toBeUndefined();
  });
});

describe("Origins FAQ: optional rune targets and mandatory resolution choices", () => {
  for (const kind of ["Sona", "Dark Child", "Targon's Peak"] as const) {
    for (const count of [0, 1, kind === "Sona" ? 4 : 2]) {
      it(`${kind} resolves with only ${count} runes available`, () => {
        const game = new RiftboundTestEngine(
          {
            p1: {
              ...(kind === "Dark Child" ? { legend: "ogs-017-024" } : {}),
              board: [
                ...Array.from({ length: count }, () => ({ cardId: runes.body, ready: false })),
                {
                  cardId: kind === "Sona" ? "ogn-073-298" : guard,
                  location: kind === "Sona" ? "battlefield:0" : "p1:base",
                },
              ],
            },
          },
          [kind === "Targon's Peak" ? "ogn-289-298" : "ogn-278-298", "ogn-297-298"],
        );
        const selected = game.ids("p1", runes.body, "board");
        if (kind === "Targon's Peak") {
          game.act("p1", {
            type: "move",
            cards: [game.id("p1", guard, "board")],
            destination: "battlefield:0",
          });
          game.pass();
          game.pass();
          settle(game);
          expect(game.state.prompt).toBeUndefined();
          expect(selected.every((id) => !game.state.cards[id].ready)).toBe(true);
        }
        game.act("p1", { type: "endTurn" });
        expect(game.state.prompt?.type).toBe("targets");
        game.act("p1", { type: "chooseTargets", targets: [selected] });
        expect(
          projectGame(game.state, "p2")
            .chain.at(-1)
            ?.targets[0].map((ref) => ref.id),
        ).toEqual(selected);
        expect(selected.every((id) => !game.state.cards[id].ready)).toBe(true);
        settle(game);
        expect(selected.every((id) => game.state.cards[id].ready)).toBe(true);
        expect(game.state.turnPlayer).toBe("p2");
      });
    }
  }

  it.each([0, 1, 2])(
    "Sigil chooses during resolution after %s runes were recycled in response",
    (recycled) => {
      const game = new RiftboundTestEngine(
        { p1: { board: [{ cardId: guard }, { cardId: runes.body }, { cardId: runes.body }] } },
        ["ogn-287-298", "ogn-297-298"],
      );
      const ids = game.ids("p1", runes.body, "board");
      game.act("p1", {
        type: "move",
        cards: [game.id("p1", guard, "board")],
        destination: "battlefield:0",
      });
      game.pass();
      game.pass();
      expect(game.state.prompt).toBeUndefined();
      expect(game.state.chain).toHaveLength(1);
      expect(game.state.chain[0].targets).toEqual([]);
      for (const id of ids.slice(0, recycled))
        game.act("p1", { type: "rune", card: id, mode: "power" });
      settle(game);
      if (recycled < 2) {
        expect(game.state.prompt).toMatchObject({
          type: "cards",
          reason: "recycle",
          min: 1,
          max: 1,
          options: ids.slice(recycled),
        });
        const before = game.state;
        expect(game.attempt("p1", { type: "chooseCards", cards: [] }).ok).toBe(false);
        expect(game.attempt("p1", { type: "pass" }).ok).toBe(false);
        expect(game.attempt("p1", { type: "rune", card: ids[recycled], mode: "power" }).ok).toBe(
          false,
        );
        if (recycled)
          expect(game.attempt("p1", { type: "chooseCards", cards: [ids[0]] }).ok).toBe(false);
        expect(game.state).toEqual(before);
        game.act("p1", { type: "chooseCards", cards: [ids[recycled]] });
      }
      expect(game.state.prompt).toBeUndefined();
      expect(game.state.chain).toEqual([]);
      expect(game.state.players.p1.power.body ?? 0).toBe(recycled);
      expect(game.state.events.filter((e) => e.type === "targeted")).toEqual([]);
      expect(game.ids("p1", runes.body, "board")).toHaveLength(recycled === 0 ? 1 : 0);
    },
  );
});
