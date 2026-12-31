import { testRunes as runeIds, runeBoard } from "./test-fixtures.ts";
import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, deckIssues, might, suggestedActions } from "./index.ts";
import type { PlayerFixture, PlayerId, Action, DeckList } from "./index.ts";

const unit = "ogn-219-298",
  merchant = "ogn-185-298",
  ganker = "ogs-009-024";
const fields = ["ogn-280-298", "ogn-280-298"];
function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}, battlefields = fields) {
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...runeBoard(8), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...runeBoard(8), ...(p2.board ?? [])] },
    },
    battlefields,
  );
}
function settle(game: RiftboundTestEngine) {
  for (let i = 0; i < 100; i++) {
    const s = game.state;
    if (s.winner) return;
    if (s.prompt?.type === "orderTriggers")
      game.act(s.prompt.player, { type: "orderTriggers", ids: s.prompt.ids });
    else if (s.prompt || (!s.chain.length && !s.showdown)) return;
    else game.pass();
  }
  throw new Error("Unsettled game");
}
function fund(game: RiftboundTestEngine, id: string, player: PlayerId = "p1") {
  const cost = getGameplayCard(id).cost;
  game.energy(player, cost.energy);
  if (cost.power) game.power(player, runeIds[cost.domains[0]], cost.power);
}
function cast(
  game: RiftboundTestEngine,
  id: string,
  rest: Omit<Extract<Action, { type: "play" }>, "type" | "card"> = {},
  player: PlayerId = "p1",
) {
  fund(game, id, player);
  game.act(player, { type: "play", card: game.id(player, id, "hand"), ...rest });
  settle(game);
}
// Source questions 1–16, checked against current Core 144, 349–359, 465–471, 706–711, 805, 810, 812.
// https://playriftbound.com/en-us/news/rules-and-releases/riftbound-origins-faq/
// https://cmsassets.rgpub.io/sanity/files/dsfx7636/news_live/5c7946f7c3b8c6e0faff85ab6dadc6d2e721ea94.pdf
// The final-point question also includes multiplayer examples, tracked as incomplete in the inventory.
describe("Origins FAQ: scoring", () => {
  it.each([6, 7])(
    "two conquests from %s points win, with a replacement draw only at seven",
    (points) => {
      const game = setup({ points, board: [{ cardId: unit }, { cardId: unit }] });
      const [first, second] = game.ids("p1", unit, "board");
      game.act("p1", { type: "move", cards: [first], destination: "battlefield:0" });
      expect(game.state.players.p1.points).toBe(points);
      expect(game.state.battlefields[0].controller).toBeUndefined();
      settle(game);
      expect(game.state.players.p1.points).toBe(7);
      expect(game.state.players.p1.hand).toHaveLength(points === 7 ? 1 : 0);
      expect(game.state.winner).toBeUndefined();
      game.act("p1", { type: "move", cards: [second], destination: "battlefield:1" });
      settle(game);
      expect(game.state.players.p1.points).toBe(8);
      expect(game.state.winner).toBe("p1");
    },
  );
  it("the second seat wins a Duel by holding one battlefield for its eighth point", () => {
    const game = setup({}, { points: 7, board: [{ cardId: unit, location: "battlefield:1" }] });
    expect(game.state.winner).toBeUndefined();
    game.playerOne.endTurn();
    settle(game);
    expect(game.state.players.p2.points).toBe(8);
    expect(game.state.players.p1.points).toBe(0);
    expect(game.state.winner).toBe("p2");
  });
  it("holding from six and conquering the other battlefield scores the winning point", () => {
    const game = setup({
      points: 6,
      board: [{ cardId: unit, location: "battlefield:0" }, { cardId: unit }],
    });
    game.act("p1", { type: "endTurn" });
    game.act("p2", { type: "endTurn" });
    settle(game);
    expect(game.state.players.p1.points).toBe(7);
    expect(game.state.players.p1.scored).toEqual(["battlefield:0"]);
    game.act("p1", {
      type: "move",
      cards: [game.ids("p1", unit, "board")[1]],
      destination: "battlefield:1",
    });
    settle(game);
    expect(game.state.players.p1.points).toBe(8);
    expect(game.state.winner).toBe("p1");
  });
  it("reconquering the same battlefield in one turn gives neither another point nor a card", () => {
    const ride = "ogn-173-298";
    const game = setup({ board: [{ cardId: unit }], hand: [ride] });
    const id = game.id("p1", unit, "board");
    game.act("p1", { type: "move", cards: [id], destination: "battlefield:0" });
    settle(game);
    expect(game.state.players.p1.points).toBe(1);
    cast(game, ride, { targets: [[id]], destinations: ["p1:base"] });
    expect(game.state.battlefields[0].controller).toBeUndefined();
    const hand = game.state.players.p1.hand.length;
    game.act("p1", { type: "move", cards: [id], destination: "battlefield:0" });
    settle(game);
    expect(game.state.battlefields[0].controller).toBe("p1");
    expect(game.state.players.p1.points).toBe(1);
    expect(game.state.players.p1.hand).toHaveLength(hand);
  });
});

describe("Origins FAQ: Standard Move and effect movement", () => {
  it("offers and executes a Standard Move back to base without Ganking", () => {
    const game = setup({ board: [{ cardId: unit, location: "battlefield:0" }] });
    const id = game.id("p1", unit, "board"),
      action = { type: "move" as const, cards: [id], destination: "p1:base" as const };
    expect([...suggestedActions(game.state, "p1")]).toContainEqual(action);
    game.act("p1", action);
    expect(game.state.cards[id]).toMatchObject({ location: "p1:base", ready: false });
    expect(game.state.battlefields[0].controller).toBeUndefined();
    const before = game.state;
    expect(game.attempt("p1", { type: "move", cards: [id], destination: "battlefield:0" }).ok).toBe(
      false,
    );
    expect(game.state).toEqual(before);
  });
  it("moves a mixed-origin group together and resolves movement triggers before starting its showdown", () => {
    const game = setup({
      hand: [unit],
      board: [
        { cardId: unit },
        { cardId: merchant },
        { cardId: ganker, location: "battlefield:1" },
      ],
    });
    const ids = [game.id("p1", unit, "board"), game.id("p1", merchant), game.id("p1", ganker)];
    game.act("p1", { type: "move", cards: ids, destination: "battlefield:0" });
    for (const id of ids)
      expect(game.state.cards[id]).toMatchObject({ location: "battlefield:0", ready: false });
    const moves = game.state.events.filter((e) => e.type === "moved");
    const exhausts = game.state.events.filter((e) => e.type === "exhausted");
    expect(moves.map((e) => e.card)).toEqual(ids);
    expect(exhausts.map((e) => e.card)).toEqual(ids);
    expect(Math.max(...exhausts.map((e) => e.sequence))).toBeLessThan(
      Math.min(...moves.map((e) => e.sequence)),
    );
    expect(game.state.chain).toHaveLength(1);
    expect(game.state.showdown).toBeUndefined();
    settle(game);
    expect(game.state.prompt).toMatchObject({ type: "cards", reason: "discard" });
    game.act("p1", { type: "chooseCards", cards: [game.id("p1", unit, "hand")] });
    expect(game.state.players.p1.hand).toHaveLength(1);
    expect(game.state.showdown).toMatchObject({ location: "battlefield:0", combat: false });
    settle(game);
    expect(game.state.players.p1.points).toBe(1);
  });
  it.each(["noGanking", "exhausted"] as const)(
    "rejects an entire group when one member is %s",
    (reason) => {
      const game = setup({
        board: [
          { cardId: unit },
          {
            cardId: reason === "noGanking" ? unit : ganker,
            location: "battlefield:1",
            ready: reason !== "exhausted",
          },
        ],
      });
      const ids = Object.values(game.state.cards)
        .filter((c) => c.zone === "board" && getGameplayCard(c.cardId).kind === "unit")
        .map((c) => c.id);
      const before = game.state;
      expect(
        game.attempt("p1", { type: "move", cards: ids, destination: "battlefield:0" }).ok,
      ).toBe(false);
      expect(game.state).toEqual(before);
    },
  );
  it.each([false, true])("Charm preserves an enemy unit's ready=%s state", (ready) => {
    const charm = "ogn-043-298";
    const game = setup({ hand: [charm] }, { board: [{ cardId: unit, ready }] });
    const id = game.id("p2", unit);
    cast(game, charm, { targets: [[id]], destinations: ["battlefield:0"] });
    expect(game.state.cards[id]).toMatchObject({
      location: "battlefield:0",
      ready,
      controller: "p2",
    });
    expect(game.state.events.some((e) => e.type === "exhausted" && e.card === id)).toBe(false);
  });
  it("rejects late Standard Move reinforcements but permits an Action movement spell during combat", () => {
    const ride = "ogn-173-298";
    const game = setup(
      { hand: [ride], board: [{ cardId: unit }, { cardId: unit }] },
      { board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    const [attacker, reserve] = game.ids("p1", unit, "board");
    game.act("p1", { type: "move", cards: [attacker], destination: "battlefield:0" });
    const before = game.state;
    expect(
      game.attempt("p1", { type: "move", cards: [reserve], destination: "battlefield:0" }).ok,
    ).toBe(false);
    expect(game.state).toEqual(before);
    fund(game, ride);
    game.act("p1", {
      type: "play",
      card: game.id("p1", ride),
      targets: [[reserve]],
      destinations: ["battlefield:0"],
    });
    game.resolveChain();
    expect(game.state.cards[reserve]).toMatchObject({ location: "battlefield:0", ready: true });
    expect(game.state.showdown).toMatchObject({
      location: "battlefield:0",
      attacker: "p1",
      combat: true,
    });
    game.pass();
    game.pass();
    expect(game.state.prompt).toMatchObject({ type: "damage", player: "p1", amount: 8 });
  });
  it("cannot Standard Move on a closed chain even during its controller's Main Phase", () => {
    const spell = "ogn-005-298";
    const game = setup(
      { hand: [spell], board: [{ cardId: unit }] },
      { board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    fund(game, spell);
    game.act("p1", { type: "play", card: game.id("p1", spell), targets: [[game.id("p2", unit)]] });
    const before = game.state;
    expect(
      game.attempt("p1", {
        type: "move",
        cards: [game.id("p1", unit, "board")],
        destination: "battlefield:1",
      }).ok,
    ).toBe(false);
    expect(game.state).toEqual(before);
  });
  it("heals marked damage at both bases and other battlefields at turn end", () => {
    const game = setup(
      {
        board: [
          { cardId: unit, damage: 1 },
          { cardId: unit, damage: 2, location: "battlefield:0" },
        ],
      },
      {
        board: [
          { cardId: unit, damage: 1 },
          { cardId: unit, damage: 3, location: "battlefield:1" },
        ],
      },
    );
    game.act("p1", { type: "endTurn" });
    settle(game);
    for (const id of [...game.ids("p1", unit, "board"), ...game.ids("p2", unit, "board")])
      expect(game.state.cards[id].damage).toBe(0);
  });
});

describe("Origins FAQ: resources, Accelerate, Mighty, and Legion", () => {
  it("Energy from a different-domain rune pays a unit's numerical cost", () => {
    const rearguard = "ogn-010-298";
    const game = new RiftboundTestEngine(
      { p1: { hand: [rearguard], board: [{ cardId: runeIds.body }, { cardId: runeIds.body }] } },
      fields,
    );
    game.energy("p1", 2);
    game.act("p1", { type: "play", card: game.id("p1", rearguard) });
    expect(game.state.players.p1.energy).toBe(0);
    expect(game.state.cards[game.id("p1", rearguard)]).toMatchObject({
      zone: "board",
      ready: false,
    });
  });
  it.each([
    ["ogn-040-298", "fury"],
    ["ogn-081-298", "calm"],
    ["ogn-120-298", "mind"],
    ["ogn-163-298", "body"],
    ["ogn-204-298", "chaos"],
    ["ogn-245-298", "order"],
  ] as const)(
    "Seal %s adds %s Power without recycling and can be used next turn",
    (seal, domain) => {
      const game = new RiftboundTestEngine({ p1: { board: [{ cardId: seal }] } }, fields);
      const id = game.id("p1", seal),
        activate = { type: "activate" as const, card: id, ability: 0 };
      expect(game.attempt("p1", { type: "rune", card: id, mode: "energy" }).ok).toBe(false);
      game.act("p1", activate);
      expect(game.state.players.p1).toMatchObject({
        energy: 0,
        power: { [domain]: 1 },
        runeDeck: [],
      });
      expect(game.state.cards[id]).toMatchObject({ zone: "board", ready: false });
      expect(game.state.chain).toHaveLength(0);
      expect(game.attempt("p1", activate).ok).toBe(false);
      game.act("p1", { type: "endTurn" });
      game.act("p2", { type: "endTurn" });
      expect(game.state.cards[id].ready).toBe(true);
      game.act("p1", activate);
      expect(game.state.players.p1.power[domain]).toBe(1);
      expect(game.state.cards[id].zone).toBe("board");
    },
  );
  it.each([11, 12, 13])("constructed rune count %s is legal only at twelve", (count) => {
    const deck: DeckList = {
      legend: "ogs-023-024",
      champion: "ogs-007-024",
      main: [],
      runes: Array<string>(count).fill(runeIds.body),
      battlefields: fields,
    };
    expect(deckIssues(deck).includes("Rune deck requires exactly 12 runes")).toBe(count !== 12);
  });
  it("empty Rune Deck causes no penalty and recycled runes can be channeled again", () => {
    const game = new RiftboundTestEngine(
      { p1: { board: Array.from({ length: 12 }, () => ({ cardId: runeIds.body })) } },
      fields,
    );
    game.act("p1", { type: "endTurn" });
    game.act("p2", { type: "endTurn" });
    expect(game.ids("p1", runeIds.body, "board")).toHaveLength(12);
    expect(game.state.players.p2.points).toBe(0);
    const recycled = game.id("p1", runeIds.body, "board");
    game.act("p1", { type: "rune", card: recycled, mode: "power" });
    expect(game.ids("p1", runeIds.body, "board")).toHaveLength(11);
    game.act("p1", { type: "endTurn" });
    game.act("p2", { type: "endTurn" });
    expect(game.ids("p1", runeIds.body, "board")).toHaveLength(12);
    expect(game.state.cards[recycled]).toMatchObject({ zone: "board", ready: true });
    expect(game.state.players.p1.runeDeck).toHaveLength(0);
    expect(game.state.players.p2.points).toBe(0);
  });
  it("Accelerate needs its extra Energy and matching Power, and enters ready only after paying both", () => {
    const rearguard = "ogn-010-298";
    const game = setup({ hand: [rearguard] });
    const action = { type: "play" as const, card: game.id("p1", rearguard), accelerate: true };
    game.energy("p1", 2);
    game.power("p1", runeIds.calm);
    expect(game.attempt("p1", action).ok).toBe(false);
    game.energy("p1", 1);
    expect(game.attempt("p1", action).ok).toBe(false);
    game.power("p1", runeIds.fury);
    game.act("p1", action);
    expect(game.state.players.p1.energy).toBe(0);
    expect(game.state.players.p1.power.fury).toBe(0);
    expect(game.state.players.p1.power.calm).toBe(1);
    expect(game.state.cards[game.id("p1", rearguard)].ready).toBe(true);
  });
  it.each([false, true])(
    "Relentless Storm checks current entry Might, including battlefield aura=%s",
    (aura) => {
      const storm = "ogn-249-298";
      const game = setup(
        {
          legend: storm,
          hand: [unit],
          runeDeck: [runeIds.fury],
          board: [{ cardId: unit, location: "battlefield:0" }],
        },
        {},
        [aura ? "ogn-294-298" : fields[0], fields[1]],
      );
      fund(game, unit);
      game.act("p1", {
        type: "play",
        card: game.id("p1", unit, "hand"),
        location: "battlefield:0",
      });
      expect(might(game.state, game.state.cards[game.ids("p1", unit, "board")[0]])).toBe(
        aura ? 5 : 4,
      );
      if (!aura) {
        expect(game.state.prompt).toBeUndefined();
        expect(game.state.players.p1.runeDeck).toHaveLength(1);
      } else {
        expect(game.state.prompt).toMatchObject({ type: "targets", player: "p1" });
        game.act("p1", { type: "chooseTargets", targets: [], payCost: true });
        settle(game);
        expect(game.state.cards[game.id("p1", storm)].ready).toBe(false);
        expect(game.state.players.p1.runeDeck).toHaveLength(0);
        const channels = game.state.events.filter((e) => e.type === "channel");
        expect(channels).toHaveLength(1);
        expect(game.state.cards[channels[0].card!]).toMatchObject({ zone: "board", ready: false });
      }
    },
  );
  it("playing a token and activating abilities do not enable Legion; a later card does", () => {
    const garen = "ogn-265-298",
      disc = "ogn-021-298",
      glory = "ogn-217-298";
    const game = setup({ legend: garen, hand: [glory, glory], board: [{ cardId: disc }] });
    game.energy("p1", 1);
    game.act("p1", { type: "activate", card: game.id("p1", garen), ability: 0 });
    settle(game);
    game.act("p1", { type: "chooseLocation", location: "p1:base" });
    settle(game);
    expect(game.ids("p1", "ogn-271-298", "board")).toHaveLength(1);
    expect(game.state.players.p1.finalized).toBe(0);
    const activate = { type: "activate" as const, card: game.id("p1", disc), ability: 0 };
    expect(game.attempt("p1", activate).ok).toBe(false);
    const first = game.id("p1", glory, "hand");
    cast(game, glory);
    expect(game.state.cards[first].buff).toBe(0);
    game.act("p1", activate);
    settle(game);
    const second = game.id("p1", glory, "hand");
    cast(game, glory);
    expect(game.state.cards[second]).toMatchObject({ ready: true, buff: 1 });
  });
});

describe("Origins FAQ: boundary checks", () => {
  it("suggests returning legal groups from battlefields while excluding units whose return is prohibited", () => {
    const game = setup(
      {
        board: [
          { cardId: unit, location: "battlefield:0" },
          { cardId: unit, location: "battlefield:0" },
          { cardId: unit, location: "battlefield:1" },
          { cardId: unit },
        ],
      },
      {},
      [fields[0], "ogn-295-298"],
    );
    const [first, second, blocked, alreadyBase] = game.ids("p1", unit, "board");
    const suggestions = [...suggestedActions(game.state, "p1")].filter(
      (a) => a.type === "move" && a.destination === "p1:base",
    );
    expect(suggestions).toEqual([
      { type: "move", cards: [first, second], destination: "p1:base" },
      { type: "move", cards: [first], destination: "p1:base" },
      { type: "move", cards: [second], destination: "p1:base" },
    ]);
    game.act("p1", { type: "move", cards: [first, second], destination: "p1:base" });
    for (const id of [first, second])
      expect(game.state.cards[id]).toMatchObject({ location: "p1:base", ready: false });
    expect(game.state.cards[blocked]).toMatchObject({ location: "battlefield:1", ready: true });
    expect(game.state.cards[alreadyBase]).toMatchObject({ location: "p1:base", ready: true });
  });
  it("runes can exhaust then recycle on the opponent's closed chain after receiving priority", () => {
    const spell = "ogn-005-298";
    const game = setup({ hand: [spell] }, { board: [{ cardId: unit, location: "battlefield:0" }] });
    fund(game, spell);
    game.act("p1", { type: "play", card: game.id("p1", spell), targets: [[game.id("p2", unit)]] });
    const rune = game.id("p2", runeIds.calm, "board"),
      action = { type: "rune" as const, card: rune, mode: "energy" as const };
    const before = game.state;
    expect(game.attempt("p2", action).ok).toBe(false);
    expect(game.state).toEqual(before);
    game.pass();
    game.act("p2", action);
    game.act("p2", { type: "rune", card: rune, mode: "power" });
    expect(game.state.players.p2).toMatchObject({
      energy: 1,
      power: { calm: 1 },
      runeDeck: [rune],
    });
    expect(game.state.chain).toHaveLength(1);
    expect(game.state.priority).toBe("p2");
    expect(game.state.cards[game.id("p2", unit)].damage).toBe(0);
  });
  it("matching Power alone cannot pay Accelerate without the extra Energy", () => {
    const rearguard = "ogn-010-298";
    const game = setup({ hand: [rearguard] });
    game.energy("p1", 2);
    game.power("p1", runeIds.fury);
    const before = game.state,
      action = { type: "play" as const, card: game.id("p1", rearguard), accelerate: true };
    expect(game.attempt("p1", action).ok).toBe(false);
    expect(game.state).toEqual(before);
    game.energy("p1", 1);
    game.act("p1", action);
    expect(game.state.players.p1).toMatchObject({ energy: 0, power: { fury: 0 } });
    expect(game.state.cards[game.id("p1", rearguard)].ready).toBe(true);
  });
  it("Relentless Storm can decline one printed-Mighty entry and channel on the next", () => {
    const storm = "ogn-249-298",
      mighty = "ogn-049-298";
    const game = setup({ legend: storm, hand: [mighty, mighty], runeDeck: [runeIds.body] });
    cast(game, mighty);
    expect(game.state.prompt).toMatchObject({
      type: "targets",
      trigger: { source: { cardId: storm } },
    });
    game.act("p1", { type: "chooseTargets", targets: [], payCost: false });
    settle(game);
    expect(game.state.cards[game.id("p1", storm)].ready).toBe(true);
    expect(game.state.players.p1.runeDeck).toHaveLength(1);
    cast(game, mighty);
    game.act("p1", { type: "chooseTargets", targets: [], payCost: true });
    settle(game);
    expect(game.state.cards[game.id("p1", storm)].ready).toBe(false);
    expect(game.state.players.p1.runeDeck).toHaveLength(0);
    expect(game.state.events.filter((e) => e.type === "channel")).toHaveLength(1);
  });
});
