import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction, might, projectGame, victoryScore } from "./index.ts";
import type { Location, PlayerFixture, PlayerId } from "./index.ts";

const green = "unl-195-219",
  brush = "unl-t03",
  climb = "ogn-276-298",
  plain = "ogn-297-298",
  pit = "ogn-283-298",
  guard = "ogn-219-298",
  retreat = "ogn-104-298";
const runes = {
  fury: "ogn-007-298",
  calm: "ogn-042-298",
  mind: "ogn-089-298",
  body: "ogn-126-298",
  chaos: "ogn-166-298",
  order: "ogn-214-298",
};
function setup(
  player: PlayerId = "p1",
  own: PlayerFixture = {},
  opposing: PlayerFixture = {},
  fields = [plain, plain],
) {
  const resources = () =>
    Object.values(runes).flatMap((cardId) => Array.from({ length: 7 }, () => ({ cardId })));
  const first: PlayerFixture = {
      legend: green,
      ...own,
      board: [...resources(), ...(own.board ?? [{ cardId: guard }, { cardId: guard }])],
    },
    second: PlayerFixture = { ...opposing, board: [...resources(), ...(opposing.board ?? [])] },
    game = new RiftboundTestEngine(
      player === "p1" ? { p1: first, p2: second } : { p1: second, p2: first },
      fields,
    );
  if (player === "p2") game.act("p1", { type: "endTurn" });
  return game;
}
function settle(game: RiftboundTestEngine) {
  for (let i = 0; i < 100; i++) {
    const state = game.state;
    if (state.prompt || !state.chain.length) return;
    game.pass();
  }
  throw new Error("Unsettled chain");
}
function one(game: RiftboundTestEngine) {
  game.pass();
  game.pass();
}
function fund(game: RiftboundTestEngine, id: string, player: PlayerId = "p1") {
  const cost = getGameplayCard(id).cost;
  game.energy(player, cost.energy);
  if (cost.power) game.power(player, runes[cost.domains[0]], cost.power);
}
function conquer(
  game: RiftboundTestEngine,
  player: PlayerId = "p1",
  location: Location = "battlefield:0",
  card = game.ids(player, guard, "board")[0],
) {
  game.act(player, { type: "move", cards: [card], destination: location });
  one(game);
  return card;
}
function accept(game: RiftboundTestEngine, player: PlayerId = "p1") {
  game.act(player, { type: "chooseTargets", targets: [] });
}
function grow(
  game: RiftboundTestEngine,
  player: PlayerId = "p1",
  location: Location = "battlefield:0",
) {
  const card = conquer(game, player, location);
  accept(game, player);
  settle(game);
  return card;
}
function nextHold(game: RiftboundTestEngine, player: PlayerId = "p1") {
  game.act(player, { type: "endTurn" });
  game.act(player === "p1" ? "p2" : "p1", { type: "endTurn" });
}
function order(game: RiftboundTestEngine, sourceIds: string[]) {
  const prompt = game.state.prompt;
  if (prompt?.type !== "orderTriggers") throw new Error("Missing simultaneous score effects");
  const ids = sourceIds.map(
    (source) => game.state.triggers.find((trigger) => trigger.source.id === source)!.id,
  );
  game.act(prompt.player, { type: "orderTriggers", ids });
}

// Unleashed FAQ questions 1–2; current Core 183, 439–440, 466–467.
// https://playriftbound.com/en-us/news/rules-and-releases/unleashed-rules-faq-and-clarifications/
describe("Green Father creating Brush", () => {
  for (const player of ["p1", "p2"] as const)
    it.each([green, "unl-233-219", "unl-233-star-219"])(
      `${player}'s %s pays exhaust before replacing the scored battlefield on resolution`,
      (legend) => {
        const game = setup(player, { legend }),
          unit = conquer(game, player),
          source = game.id(player, legend, "legend"),
          version = game.state.cards[unit].version,
          history = [...game.state.players[player].scored];
        expect(game.state.prompt).toMatchObject({ type: "targets", player });
        expect(game.state.cards[source].ready).toBe(true);
        const before = game.state;
        expect(
          game.attempt(player, { type: "chooseTargets", targets: [["battlefield:1"]] }).ok,
        ).toBe(false);
        expect(game.state).toEqual(before);
        accept(game, player);
        expect(game.state.cards[source].ready).toBe(false);
        expect(game.state.battlefields[0].cardId).toBe(plain);
        settle(game);
        expect(game.state.battlefields[0]).toMatchObject({
          id: "battlefield:0",
          cardId: brush,
          owner: player,
          controller: player,
          replacedCards: [{ id: "battlefield:0", cardId: plain, owner: "p1" }],
        });
        expect(game.state.cards[unit]).toMatchObject({
          version,
          location: "battlefield:0",
          ready: false,
        });
        expect(game.state.players[player].scored).toEqual(history);
        expect(game.state.players[player].points).toBe(1);
        expect(game.state.prompt).toBeUndefined(); // Newly created Brush does not see the earlier score.
        expect(game.state.events.filter((event) => event.type === "played")).toEqual([]);
        expect(game.state.events.filter((event) => event.type === "banished")).toEqual([]);
        expect(
          game.state.events.filter((event) => event.type === "battlefieldCreated"),
        ).toHaveLength(1);
      },
    );
  it("may decline without exhausting or replacing, and does not observe an opponent's hold", () => {
    const game = setup("p1", {}, { board: [{ cardId: guard, location: "battlefield:1" }] });
    conquer(game);
    game.act("p1", { type: "chooseTargets", targets: [], payCost: false });
    expect(game.state.cards[game.id("p1", green, "legend")].ready).toBe(true);
    expect(game.state.battlefields[0].cardId).toBe(plain);
    game.act("p1", { type: "endTurn" });
    expect(game.state.players.p2.points).toBe(1);
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.events.filter((event) => event.type === "battlefieldCreated")).toEqual([]);
  });
  it("creates one battlefield without playing it or invoking Zilean's token-play replacement", () => {
    const game = setup("p1", { board: [{ cardId: guard }, { cardId: "unl-086-219" }] });
    grow(game);
    expect(game.state.battlefields).toHaveLength(2);
    expect(game.state.battlefields.filter((field) => field.cardId === brush)).toHaveLength(1);
    expect(game.state.players.p1.played).toBe(0);
    expect(game.state.events.filter((event) => event.type === "tokenReplacement")).toEqual([]);
  });
  it("keeps Navori Fighting Pit's pending here reference valid after replacement", () => {
    const game = setup("p1", { board: [{ cardId: guard, location: "battlefield:0" }] }, {}, [
        pit,
        plain,
      ]),
      unit = game.id("p1", guard, "board"),
      source = game.id("p1", green, "legend");
    nextHold(game);
    order(game, ["battlefield:0", source]);
    game.act("p1", { type: "chooseTargets", targets: [[unit]] });
    accept(game);
    expect(game.state.chain.map((item) => item.source.cardId)).toEqual([pit, green]);
    one(game);
    expect(game.state.battlefields[0].cardId).toBe(brush);
    expect(game.state.chain).toHaveLength(1);
    expect(game.state.cards[unit].buff).toBe(0);
    settle(game);
    expect(game.state.cards[unit].buff).toBe(1);
    expect(game.state.battlefields[0].controller).toBe("p1");
    expect(game.state.players.p1.points).toBe(1);
  });
  it("preserves contested status and boosts both players before the staged combat opens", () => {
    const dog = "ogn-165-298",
      cat = "unl-120-219",
      game = setup("p1", { board: [{ cardId: dog, location: "battlefield:0" }] }, { hand: [cat] }),
      friendly = game.id("p1", dog, "board"),
      enemy = game.id("p2", cat, "hand");
    nextHold(game);
    accept(game);
    game.pass();
    fund(game, cat, "p2");
    game.act("p2", { type: "play", card: enemy, location: "battlefield:0" });
    expect(game.state.battlefields[0]).toMatchObject({
      cardId: plain,
      controller: "p1",
      contested: "p2",
    });
    expect(game.state.showdown).toBeUndefined();
    expect(game.state.chain).toHaveLength(1);
    one(game);
    expect(game.state.battlefields[0]).toMatchObject({
      cardId: brush,
      controller: "p1",
      contested: "p2",
    });
    expect(game.state.showdown).toMatchObject({
      location: "battlefield:0",
      attacker: "p2",
      defender: "p1",
      combat: true,
    });
    expect(might(game.state, game.state.cards[friendly])).toBe(4);
    expect(might(game.state, game.state.cards[enemy])).toBe(getGameplayCard(cat).might! + 1);
  });
  it("preserves Hidden cards and publishes the original battlefield's replaced record without revealing them", () => {
    const consult = "ogn-083-298",
      game = setup("p1", { hand: [consult] });
    conquer(game, "p1", "battlefield:1");
    game.act("p1", { type: "chooseTargets", targets: [], payCost: false });
    game.power("p1", runes.mind);
    const card = game.id("p1", consult, "hand");
    game.act("p1", { type: "hide", card, location: "battlefield:1" });
    nextHold(game);
    accept(game);
    settle(game);
    expect(game.state.cards[card]).toMatchObject({ zone: "hidden", location: "battlefield:1" });
    expect(game.state.battlefields[1]).toMatchObject({
      owner: "p1",
      controller: "p1",
      replacedCards: [{ owner: "p2", cardId: plain }],
    });
    for (const viewer of ["p1", "p2", undefined] as const)
      expect(projectGame(game.state, viewer).battlefields[1].replacedCards).toEqual(
        game.state.battlefields[1].replacedCards,
      );
    expect(JSON.stringify(projectGame(game.state, "p2").hidden)).not.toContain(consult);
  });
  it("does not clear a scored location when a new token replaces its battlefield", () => {
    const game = setup("p1", { hand: [retreat] }),
      unit = grow(game);
    fund(game, retreat);
    game.act("p1", { type: "play", card: game.id("p1", retreat, "hand"), targets: [[unit]] });
    settle(game);
    expect(game.state.battlefields[0].controller).toBeUndefined();
    conquer(game, "p1", "battlefield:0", game.id("p1", guard, "board"));
    expect(game.state.players.p1.points).toBe(1);
    expect(game.state.battlefields[0].cardId).toBe(brush);
    expect(game.state.prompt).toBeUndefined();
  });
});

describe("Brush's continuous Might bonus", () => {
  for (const player of ["p1", "p2"] as const)
    it.each(["ogn-216-298", "ogn-135-298", "ogn-165-298", "ogn-171-298", "unl-051-219"])(
      `${player}'s %s receives its matching tag bonus only while located in Brush`,
      (cardId) => {
        const game = setup(player, { legend: undefined, board: [{ cardId }] }, {}, [brush, plain]),
          card = game.id(player, cardId, "board"),
          printed = getGameplayCard(cardId).might!;
        expect(might(game.state, game.state.cards[card])).toBe(printed);
        game.act(player, { type: "move", cards: [card], destination: "battlefield:0" });
        expect(might(game.state, game.state.cards[card])).toBe(printed + 1);
      },
    );
  it("does not boost unrelated units or units at another battlefield", () => {
    const game = setup(
        "p1",
        {
          legend: undefined,
          board: [{ cardId: guard }, { cardId: "ogn-171-298", location: "battlefield:1" }],
        },
        {},
        [brush, plain],
      ),
      unit = game.id("p1", guard, "board");
    game.act("p1", { type: "move", cards: [unit], destination: "battlefield:0" });
    expect(might(game.state, game.state.cards[unit])).toBe(4);
    expect(might(game.state, game.state.cards[game.id("p1", "ogn-171-298", "board")])).toBe(2);
  });
});

describe("recursive Brush and swapping back", () => {
  it("restores an opponent-owned battlefield while retaining the scoring player's different control", () => {
    const game = setup("p2");
    const unit = grow(game, "p2");
    nextHold(game, "p2");
    order(game, [game.id("p2", green, "legend"), "battlefield:0"]);
    game.act("p2", { type: "chooseTargets", targets: [], payCost: false });
    accept(game, "p2");
    settle(game);
    expect(game.state.battlefields[0]).toMatchObject({
      cardId: plain,
      owner: "p1",
      controller: "p2",
      objectId: "battlefield:0",
      replacedCards: [],
    });
    expect(game.state.cards[unit]).toMatchObject({ controller: "p2", location: "battlefield:0" });
    expect(game.state.players.p2.points).toBe(2);
    expect(game.state.players.p1.points).toBe(0);
  });
  it("replacing a created Baron Pit makes that token cease and supplies no original card to restore", () => {
    const baron = "unl-147-219",
      baronPit = "unl-t01",
      game = setup("p1", { hand: [baron] });
    fund(game, baron);
    game.act("p1", { type: "play", card: game.id("p1", baron, "hand") });
    const field = game.state.battlefields.find((candidate) => candidate.cardId === baronPit)!;
    expect(game.state.battlefields).toHaveLength(3);
    one(game);
    accept(game);
    settle(game);
    expect(game.state.battlefields.find((candidate) => candidate.id === field.id)).toMatchObject({
      cardId: brush,
      controller: "p1",
    });
    expect(
      game.state.battlefields.find((candidate) => candidate.id === field.id)?.replacedCards ?? [],
    ).toEqual([]);
    expect(
      game.state.events.filter(
        (event) => event.type === "battlefieldTokenCeased" && event.cardId === baronPit,
      ),
    ).toHaveLength(1);
    nextHold(game);
    order(game, [game.id("p1", green, "legend"), field.id]);
    game.act("p1", { type: "chooseTargets", targets: [], payCost: false });
    accept(game);
    settle(game);
    expect(game.state.battlefields.find((candidate) => candidate.id === field.id)?.cardId).toBe(
      brush,
    );
    expect(game.state.events.filter((event) => event.type === "battlefieldRestored")).toEqual([]);
  });
  it("lets an opponent who scores the Brush restore the card's original ownership while keeping control", () => {
    const elder = "unl-118-219",
      game = setup("p1", {}, { board: [{ cardId: elder }] });
    grow(game, "p1", "battlefield:1");
    expect(game.state.battlefields[1]).toMatchObject({
      owner: "p1",
      replacedCards: [{ owner: "p2" }],
    });
    game.act("p1", { type: "endTurn" });
    game.act("p2", {
      type: "move",
      cards: [game.id("p2", elder, "board")],
      destination: "battlefield:1",
    });
    one(game);
    for (let i = 0; i < 2; i++) {
      const prompt = game.state.prompt;
      if (prompt?.type !== "damage") throw new Error("Missing combat damage");
      game.act(prompt.player, { type: "assignDamage", order: prompt.targets });
    }
    settle(game);
    expect(game.state.prompt).toMatchObject({
      type: "targets",
      player: "p2",
      trigger: { source: { cardId: brush } },
    });
    accept(game, "p2");
    settle(game);
    expect(game.state.battlefields[1]).toMatchObject({
      cardId: plain,
      owner: "p2",
      controller: "p2",
      replacedCards: [],
    });
    expect(game.state.players.p2.points).toBe(1);
  });
  it("losing Brush's continuous Might bonus causes lethal cleanup after swapping back", () => {
    const bird = "ogn-216-298",
      flurry = "ogn-133-298",
      game = setup("p1", { hand: [flurry], board: [{ cardId: bird }] }),
      unit = game.id("p1", bird, "board");
    conquer(game, "p1", "battlefield:0", unit);
    accept(game);
    settle(game);
    nextHold(game);
    order(game, [game.id("p1", green, "legend"), "battlefield:0"]);
    game.act("p1", { type: "chooseTargets", targets: [], payCost: false });
    accept(game);
    fund(game, flurry);
    game.act("p1", { type: "play", card: game.id("p1", flurry, "hand") });
    one(game);
    expect(game.state.cards[unit]).toMatchObject({ zone: "board", damage: 1 });
    expect(might(game.state, game.state.cards[unit])).toBe(2);
    settle(game);
    expect(game.state.battlefields[0].cardId).toBe(plain);
    expect(game.state.cards[unit].zone).toBe("trash");
  });
  it.each(["green-first", "brush-first"])(
    "orders both hold effects and preserves the replacement relationship (%s)",
    (sequence) => {
      const game = setup("p1", {}, {}, [climb, plain]);
      grow(game);
      const firstToken = game.state.battlefields[0].objectId!,
        source = game.id("p1", green, "legend");
      nextHold(game);
      order(
        game,
        sequence === "green-first" ? [source, "battlefield:0"] : ["battlefield:0", source],
      );
      accept(game);
      accept(game);
      let saved = JSON.parse(JSON.stringify(game.state));
      for (let i = 0; i < 2; i++) {
        const action = { type: "pass" as const },
          player = game.state.priority;
        const result = applyAction(saved, player, action);
        game.act(player, action);
        expect(result.state).toEqual(game.state);
        saved = result.state;
      }
      settle(game);
      expect(game.state.battlefields[0].cardId).toBe(sequence === "green-first" ? brush : climb);
      expect(game.state.battlefields[0].controller).toBe("p1");
      expect(game.state.players.p1.points).toBe(2);
      expect(
        game.state.events.some(
          (event) => event.type === "battlefieldTokenCeased" && event.card === firstToken,
        ),
      ).toBe(true);
      expect(game.state.battlefields[0].replacedCards?.some((card) => card.cardId === brush)).toBe(
        false,
      );
    },
  );
  it("can Brush a Brush, let that token persist, then restore the original card on a later score", () => {
    const game = setup("p1", {}, {}, [climb, plain]);
    grow(game);
    const first = game.state.battlefields[0].objectId,
      source = game.id("p1", green, "legend");
    nextHold(game);
    order(game, ["battlefield:0", source]);
    game.act("p1", { type: "chooseTargets", targets: [], payCost: false });
    accept(game);
    settle(game);
    expect(game.state.battlefields[0]).toMatchObject({
      cardId: brush,
      replacedCards: [{ id: "battlefield:0", cardId: climb, owner: "p1" }],
    });
    expect(game.state.battlefields[0].objectId).not.toBe(first);
    expect(
      game.state.events.filter(
        (event) => event.type === "battlefieldTokenCeased" && event.card === first,
      ),
    ).toHaveLength(1);
    nextHold(game);
    order(game, [source, "battlefield:0"]);
    game.act("p1", { type: "chooseTargets", targets: [], payCost: false });
    accept(game);
    settle(game);
    expect(game.state.battlefields[0]).toMatchObject({
      cardId: climb,
      objectId: "battlefield:0",
      owner: "p1",
      controller: "p1",
      replacedCards: [],
    });
    expect(victoryScore(game.state)).toBe(9);
    expect(game.state.players.p1.points).toBe(3);
  });
  it("cannot swap back a created Brush without a replaced card", () => {
    const game = setup(
      "p1",
      { legend: undefined, board: [{ cardId: guard, location: "battlefield:0" }] },
      {},
      [brush, plain],
    );
    nextHold(game);
    accept(game);
    settle(game);
    expect(game.state.battlefields[0].cardId).toBe(brush);
    expect(game.state.events.filter((event) => event.type === "battlefieldRestored")).toEqual([]);
  });
});

describe("Brush changing the Victory Score", () => {
  it("replaces and restores one of two Aspirant's Climbs without changing the other", () => {
    const game = setup("p1", {}, {}, [climb, climb]);
    expect(victoryScore(game.state)).toBe(10);
    grow(game);
    expect(game.state.battlefields.map((field) => field.cardId)).toEqual([brush, climb]);
    expect(victoryScore(game.state)).toBe(9);
    nextHold(game);
    order(game, [game.id("p1", green, "legend"), "battlefield:0"]);
    game.act("p1", { type: "chooseTargets", targets: [], payCost: false });
    accept(game);
    settle(game);
    expect(game.state.battlefields.map((field) => field.cardId)).toEqual([climb, climb]);
    expect(victoryScore(game.state)).toBe(10);
  });
  for (const field of [plain, climb]) {
    const threshold = field === climb ? 9 : 8;
    it(`one burnout waits for its draw and cleanup before winning at ${threshold} points`, () => {
      const draw = "ogn-095-298",
        game = setup("p1", { hand: [draw], deck: [], trash: [guard] }, { points: threshold - 1 }, [
          field,
          plain,
        ]),
        selected = game.id("p1", guard, "trash");
      fund(game, draw);
      game.act("p1", {
        type: "play",
        card: game.id("p1", draw, "hand"),
        targets: [[game.id("p1", guard, "board")]],
      });
      settle(game);
      expect(game.state.winner).toBe("p2");
      expect(game.state.players.p2.points).toBe(threshold);
      expect(game.state.players.p1.hand).toEqual([selected]);
      expect(game.state.events.filter((event) => event.type === "burnout")).toHaveLength(1);
    });
    it(`a repeated empty-trash burnout wins immediately at ${threshold + 1}, after two points in the sequence`, () => {
      const draw = "ogn-095-298",
        game = setup("p1", { hand: [draw], deck: [], trash: [] }, { points: threshold - 1 }, [
          field,
          plain,
        ]);
      fund(game, draw);
      game.act("p1", {
        type: "play",
        card: game.id("p1", draw, "hand"),
        targets: [[game.id("p1", guard, "board")]],
      });
      settle(game);
      expect(game.state.winner).toBe("p2");
      expect(game.state.players.p2.points).toBe(threshold + 1);
      expect(game.state.players.p1.hand).toEqual([]);
      expect(game.state.events.filter((event) => event.type === "burnout")).toHaveLength(2);
    });
  }
  for (const player of ["p1", "p2"] as const)
    it(
      "the FAQ's tied eight-point players stay in the game when " +
        player +
        " Brushes Aspirant's Climb",
      () => {
        const game = setup(player, { points: 8 }, { points: 8 }, [climb, plain]),
          deck = game.state.players[player].deck.length;
        grow(game, player);
        expect(victoryScore(game.state)).toBe(8);
        expect(game.state.players.p1.points).toBe(8);
        expect(game.state.players.p2.points).toBe(8);
        expect(game.state.players[player].deck).toHaveLength(deck - 1);
        expect(game.state.winner).toBeUndefined();
        expect(projectGame(game.state).victoryScore).toBe(8);
        conquer(game, player, "battlefield:1", game.ids(player, guard, "board")[1]);
        expect(game.state.winner).toBe(player);
        expect(game.state.players[player].points).toBe(9);
      },
    );
  it("wins only in cleanup when replacement lowers the score and one player is ahead", () => {
    const game = setup("p1", { points: 8 }, { points: 7 }, [climb, plain]);
    conquer(game);
    accept(game);
    expect(game.state.winner).toBeUndefined();
    expect(victoryScore(game.state)).toBe(9);
    settle(game);
    expect(game.state.winner).toBe("p1");
    expect(game.state.players.p1.points).toBe(8);
  });
  it("treats a first conquest above the Victory Score as a final-point draw until every battlefield was scored", () => {
    const game = setup("p1", { legend: undefined, points: 9 }, { points: 9 }, [brush, plain]),
      before = game.state.players.p1.deck.length;
    conquer(game);
    game.act("p1", { type: "chooseTargets", targets: [], payCost: false });
    expect(game.state.players.p1.points).toBe(9);
    expect(game.state.players.p1.deck).toHaveLength(before - 1);
    expect(game.state.winner).toBeUndefined();
    conquer(game, "p1", "battlefield:1", game.ids("p1", guard, "board")[1]);
    expect(game.state.players.p1.points).toBe(10);
    expect(game.state.winner).toBe("p1");
  });
});
