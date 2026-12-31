import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction } from "./index.ts";
import type { GameState, PlayerFixture, PlayerId } from "./index.ts";

const decree = "ogn-221-298",
  ray = "ogn-009-298",
  elder = "unl-118-219",
  phoenix = "ogn-037-298",
  guard = "ogn-219-298";
const runes = {
  fury: "ogn-007-298",
  calm: "ogn-042-298",
  mind: "ogn-089-298",
  body: "ogn-126-298",
  chaos: "ogn-166-298",
  order: "ogn-214-298",
};
function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}) {
  const resources = () =>
    Object.values(runes).flatMap((cardId) => Array.from({ length: 12 }, () => ({ cardId })));
  return new RiftboundTestEngine(
    {
      p1: {
        hand: [decree, ray],
        trash: [phoenix],
        ...p1,
        board: [...resources(), ...(p1.board ?? [])],
      },
      p2: {
        ...p2,
        board: [...resources(), ...(p2.board ?? [{ cardId: elder, location: "battlefield:0" }])],
      },
    },
    ["ogn-297-298", "ogn-297-298"],
  );
}
function cast(
  game: RiftboundTestEngine,
  cardId: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  if (game.state.priority !== player) game.pass();
  const cost = getGameplayCard(cardId).cost;
  game.energy(player, cost.energy);
  if (cost.power) game.power(player, runes[cost.domains[0]], cost.power);
  game.act(player, { type: "play", card: game.id(player, cardId, "hand"), targets });
}
function settle(game: RiftboundTestEngine) {
  for (let i = 0; i < 100; i++) {
    const state = game.state;
    if (state.prompt || !state.chain.length) return;
    game.pass();
  }
  throw new Error("Unsettled chain");
}
function decreeThenDamage(game: RiftboundTestEngine, victim: string) {
  cast(game, decree);
  settle(game);
  cast(game, ray, [[victim]]);
  game.pass();
  game.pass();
}
function payPhoenix(game: RiftboundTestEngine, player: PlayerId = "p1") {
  expect(game.state.prompt).toMatchObject({
    type: "targets",
    player,
    trigger: { source: { cardId: phoenix } },
  });
  game.energy(player, 1);
  game.power(player, runes.fury);
  game.act(player, { type: "chooseTargets", targets: [] });
  expect(game.state.players[player]).toMatchObject({ energy: 0, power: { fury: 0 } });
}

// Vendetta FAQ #33: a spell-generated delayed ability credits its spell and
// controller with its kill, independently of the source of the triggering damage.
// https://playriftbound.com/en-us/news/rules-and-releases/vendetta-rules-faq-and-clarifications/
describe("Imperial Decree's delayed kill attribution", () => {
  it.each([elder, "unl-118a-219"])(
    "Hextech Ray on %s triggers a separate Decree kill and a paid Phoenix replay",
    (cardId) => {
      const game = setup({}, { board: [{ cardId, location: "battlefield:0" }] }),
        victim = game.id("p2", cardId, "board"),
        spell = game.id("p1", decree, "hand"),
        bird = game.id("p1", phoenix, "trash");
      decreeThenDamage(game, victim);
      expect(game.state.cards[victim]).toMatchObject({ zone: "board", damage: 3 });
      expect(game.state.cards[spell].zone).toBe("trash");
      expect(game.state.chain).toHaveLength(1);
      expect(game.state.chain[0]).toMatchObject({
        controller: "p1",
        source: { id: spell, cardId: decree },
      });
      settle(game);
      expect(game.state.cards[victim].zone).toBe("trash");
      expect(
        game.state.events.filter((event) => event.type === "killed" && event.card === victim),
      ).toEqual([expect.objectContaining({ actor: "p1", source: spell, spell: true })]);
      expect(game.attempt("p1", { type: "chooseTargets", targets: [] }).ok).toBe(false);
      payPhoenix(game);
      expect(game.state.cards[bird].zone).toBe("trash");
      settle(game);
      expect(game.state.prompt).toMatchObject({ type: "finalizePlay", player: "p1" });
      game.act("p1", { type: "play", card: bird });
      expect(game.state.cards[bird]).toMatchObject({
        zone: "board",
        location: "p1:base",
        ready: false,
      });
      expect(game.state.players.p1).toMatchObject({ energy: 0, power: { fury: 0 } });
    },
  );

  it("opposing damage still credits Decree's controller and only that player's Phoenix", () => {
    const game = setup(
        { hand: [decree], board: [{ cardId: guard }] },
        { hand: [ray], trash: [phoenix] },
      ),
      victim = game.id("p2", elder, "board"),
      spell = game.id("p1", decree, "hand"),
      bird = game.id("p1", phoenix, "trash");
    game.act("p1", {
      type: "move",
      cards: [game.id("p1", guard, "board")],
      destination: "battlefield:0",
    });
    cast(game, decree);
    settle(game);
    cast(game, ray, [[victim]], "p2");
    settle(game);
    expect(
      game.state.events.find((event) => event.type === "killed" && event.card === victim),
    ).toMatchObject({ actor: "p1", source: spell, spell: true });
    payPhoenix(game);
    settle(game);
    game.act("p1", { type: "play", card: bird });
    expect(game.state.cards[game.id("p2", phoenix, "trash")].zone).toBe("trash");
    expect(game.state.prompt).toBeUndefined();
  });

  it("without Decree the same nonlethal Ray neither kills Elder Dragon nor triggers Phoenix", () => {
    const game = setup({ hand: [ray] }),
      victim = game.id("p2", elder, "board");
    cast(game, ray, [[victim]]);
    settle(game);
    expect(game.state.cards[victim]).toMatchObject({ zone: "board", damage: 3 });
    expect(game.state.events.filter((event) => event.type === "killed")).toEqual([]);
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.cards[game.id("p1", phoenix, "trash")].zone).toBe("trash");
  });

  it("Decree killing a friendly unit also satisfies Phoenix's spell-kill condition", () => {
    const game = setup({ board: [{ cardId: elder, location: "battlefield:0" }] }, { board: [] }),
      victim = game.id("p1", elder, "board"),
      spell = game.id("p1", decree, "hand");
    decreeThenDamage(game, victim);
    settle(game);
    expect(game.state.cards[victim].zone).toBe("trash");
    expect(
      game.state.events.find((event) => event.type === "killed" && event.card === victim),
    ).toMatchObject({ actor: "p1", source: spell, spell: true });
    payPhoenix(game);
    settle(game);
    expect(game.state.prompt?.type).toBe("finalizePlay");
  });

  it("returning the damaged unit before the delayed kill resolves produces no Phoenix trigger", () => {
    const game = setup({}, { hand: ["ogn-104-298"] }),
      victim = game.id("p2", elder, "board");
    decreeThenDamage(game, victim);
    cast(game, "ogn-104-298", [[victim]], "p2");
    settle(game);
    expect(game.state.cards[victim].zone).toBe("hand");
    expect(game.state.events.filter((event) => event.type === "killed")).toEqual([]);
    expect(game.state.prompt).toBeUndefined();
  });

  it("a death replacement prevents Decree from receiving kill credit or triggering Phoenix", () => {
    const game = setup({}, { hand: ["ogs-020-024"] }),
      victim = game.id("p2", elder, "board");
    decreeThenDamage(game, victim);
    cast(game, "ogs-020-024", [[victim]], "p2");
    settle(game);
    expect(game.state.cards[victim]).toMatchObject({
      zone: "board",
      location: "p2:base",
      damage: 0,
    });
    expect(game.state.events.filter((event) => event.type === "killed")).toEqual([]);
    expect(game.state.prompt).toBeUndefined();
  });

  it("declining Phoenix's optional payment leaves it in the Trash", () => {
    const game = setup();
    decreeThenDamage(game, game.id("p2", elder, "board"));
    settle(game);
    expect(game.state.prompt?.type).toBe("targets");
    game.act("p1", { type: "chooseTargets", targets: [], payCost: false });
    expect(game.state.cards[game.id("p1", phoenix, "trash")].zone).toBe("trash");
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.chain).toEqual([]);
  });

  it("Decree expires before a Ray played on a later turn", () => {
    const game = setup({ hand: [decree], trash: [] }, { hand: [ray] }),
      victim = game.id("p2", elder, "board");
    cast(game, decree);
    settle(game);
    expect(game.state.delayedTriggers).toHaveLength(1);
    game.act("p1", { type: "endTurn" });
    expect(game.state.delayedTriggers ?? []).toEqual([]);
    cast(game, ray, [[victim]], "p2");
    settle(game);
    expect(game.state.cards[victim]).toMatchObject({ zone: "board", damage: 3 });
    expect(game.state.events.filter((event) => event.type === "killed")).toEqual([]);
  });

  it("a serialized delayed kill retains its source and the resulting Phoenix trigger", () => {
    const game = setup(),
      victim = game.id("p2", elder, "board");
    decreeThenDamage(game, victim);
    let saved: GameState = JSON.parse(JSON.stringify(game.state));
    for (let i = 0; i < 2; i++) {
      const result = applyAction(saved, saved.priority, { type: "pass" });
      expect(result.ok).toBe(true);
      if (!result.ok) throw new Error(result.error);
      saved = result.state;
      game.pass();
    }
    expect(JSON.parse(JSON.stringify(game.state))).toEqual(JSON.parse(JSON.stringify(saved)));
    expect(saved.cards[victim].zone).toBe("trash");
    expect(saved.prompt).toMatchObject({
      type: "targets",
      player: "p1",
      trigger: { source: { cardId: phoenix } },
    });
    expect(
      saved.events.find((event) => event.type === "killed" && event.card === victim),
    ).toMatchObject({ actor: "p1", source: game.id("p1", decree, "trash"), spell: true });
  });

  it("saving before damage retains Decree's active delayed ability and its spell attribution", () => {
    const game = setup(),
      victim = game.id("p2", elder, "board"),
      spell = game.id("p1", decree, "hand");
    cast(game, decree);
    settle(game);
    game.energy("p1", 1);
    game.power("p1", runes.fury);
    let saved: GameState = JSON.parse(JSON.stringify(game.state));
    const result = applyAction(saved, "p1", {
      type: "play",
      card: game.id("p1", ray, "hand"),
      targets: [[victim]],
    });
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error(result.error);
    saved = result.state;
    for (let i = 0; i < 4; i++) {
      const next = applyAction(saved, saved.priority, { type: "pass" });
      expect(next.ok).toBe(true);
      if (!next.ok) throw new Error(next.error);
      saved = next.state;
    }
    expect(saved.cards[victim].zone).toBe("trash");
    expect(
      saved.events.find((event) => event.type === "killed" && event.card === victim),
    ).toMatchObject({ actor: "p1", source: spell, spell: true });
    expect(saved.prompt).toMatchObject({
      type: "targets",
      player: "p1",
      trigger: { source: { cardId: phoenix } },
    });
  });
});
