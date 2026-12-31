import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction, keyword, might } from "./index.ts";
import type { PlayerFixture, PlayerId } from "./index.ts";
const renekton = "ven-092-166",
  growth = "ven-081-166",
  profiteer = "ven-082-166",
  discipline = "ogn-058-298",
  stupefy = "ogn-095-298",
  retreat = "ogn-104-298",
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
        hand: [growth, profiteer, discipline, stupefy, stupefy, retreat],
        ...p1,
        board: [...resources(), ...(p1.board ?? [{ cardId: renekton }, { cardId: guard }])],
      },
      p2: { hand: [stupefy], ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    ["ogn-297-298", "ogn-297-298"],
  );
}
function start(
  game: RiftboundTestEngine,
  cardId: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  if (game.state.priority !== player) game.pass();
  const cost = getGameplayCard(cardId).cost;
  game.energy(player, cost.energy);
  if (cost.power) game.power(player, runes[cost.domains[0]], cost.power);
  const card = game.id(player, cardId, "hand");
  game.act(player, { type: "play", card, targets });
  return card;
}
function cast(
  game: RiftboundTestEngine,
  cardId: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  start(game, cardId, targets, player);
  game.resolveChain();
}
function activate(game: RiftboundTestEngine, id: string) {
  game.energy("p1", 1);
  game.act("p1", { type: "activate", card: id, ability: 0 });
}
function empowerPending(game: RiftboundTestEngine, id: string) {
  start(game, growth, [[id]]);
  game.pass();
  game.pass();
  expect(might(game.state, game.state.cards[id])).toBe(10);
  expect(game.state.cards[id].empowermentCount ?? 0).toBe(0);
  expect(game.state.chain).toHaveLength(1);
  expect(game.state.chain[0].source.id).toBe(id);
  expect(game.state.chain[0].ability.effects).toEqual([{ type: "empower", to: "self" }]);
}
function elevenAndDisempowered(game: RiftboundTestEngine) {
  const id = game.id("p1", renekton, "board");
  empowerPending(game, id);
  game.resolveChain();
  activate(game, id);
  game.resolveChain();
  expect(might(game.state, game.state.cards[id])).toBe(11);
  const target = start(game, profiteer);
  expect(game.state.prompt?.type).toBe("targets");
  game.act("p1", { type: "chooseTargets", costs: [[id]], targets: [[target]] });
  expect(game.state.cards[id].empowermentCount).toBe(0);
  game.resolveChain();
  expect(game.state.cards[target].empowermentCount).toBe(1);
  return id;
}
// Vendetta FAQ #31: "10 or more" must be newly achieved, not merely maintained.
// https://playriftbound.com/en-us/news/rules-and-releases/vendetta-rules-faq-and-clarifications/
describe("Renekton, Brute's Might threshold", () => {
  it.each([renekton, "ven-092a-166", "ven-177-166"])(
    "%s triggers once when crossing ten and empowers only when its separate ability resolves",
    (cardId) => {
      const game = setup({ board: [{ cardId }] }),
        id = game.id("p1", cardId, "board");
      empowerPending(game, id);
      expect(keyword(game.state, game.state.cards[id], "deflect")).toBe(0);
      game.resolveChain();
      expect(game.state.cards[id].empowermentCount).toBe(1);
      expect(keyword(game.state, game.state.cards[id], "deflect")).toBe(1);
      expect(keyword(game.state, game.state.cards[id], "ganking")).toBe(1);
      expect(game.state.events.filter((e) => e.type === "empowered" && e.card === id)).toHaveLength(
        1,
      );
    },
  );
  it("the FAQ's opposing Stupefy changes disempowered eleven to ten without empowering again", () => {
    const game = setup(),
      id = elevenAndDisempowered(game);
    start(game, discipline, [[game.id("p1", guard, "board")]]);
    cast(game, stupefy, [[id]], "p2");
    expect(might(game.state, game.state.cards[id])).toBe(10);
    expect(game.state.cards[id].empowermentCount).toBe(0);
    expect(keyword(game.state, game.state.cards[id], "deflect")).toBe(0);
    expect(game.state.events.filter((e) => e.type === "empowered" && e.card === id)).toHaveLength(
      1,
    );
  });
  it("the FAQ's own activated ability changes disempowered eleven to twelve without empowering again", () => {
    const game = setup(),
      id = elevenAndDisempowered(game);
    activate(game, id);
    game.resolveChain();
    expect(might(game.state, game.state.cards[id])).toBe(12);
    expect(game.state.cards[id].empowermentCount).toBe(0);
    expect(game.state.chain).toEqual([]);
  });
  it("can trigger anew after falling below ten and crossing back from nine", () => {
    const game = setup(),
      id = elevenAndDisempowered(game);
    cast(game, stupefy, [[id]]);
    cast(game, stupefy, [[id]]);
    expect(might(game.state, game.state.cards[id])).toBe(9);
    expect(game.state.cards[id].empowermentCount).toBe(0);
    activate(game, id);
    game.pass();
    game.pass();
    expect(might(game.state, game.state.cards[id])).toBe(10);
    expect(game.state.cards[id].empowermentCount).toBe(0);
    expect(game.state.chain).toHaveLength(1);
    game.resolveChain();
    expect(game.state.cards[id].empowermentCount).toBe(1);
    expect(game.state.events.filter((e) => e.type === "empowered" && e.card === id)).toHaveLength(
      2,
    );
  });
  it("an activation below the threshold costs one Energy without exhausting or triggering", () => {
    const game = setup(),
      id = game.id("p1", renekton, "board"),
      before = game.state;
    expect(game.attempt("p1", { type: "activate", card: id, ability: 0 }).ok).toBe(false);
    expect(game.state).toEqual(before);
    activate(game, id);
    expect(game.state.players.p1.energy).toBe(0);
    expect(might(game.state, game.state.cards[id])).toBe(4);
    game.resolveChain();
    expect(might(game.state, game.state.cards[id])).toBe(5);
    expect(game.state.cards[id].ready).toBe(true);
    expect(game.state.cards[id].empowermentCount ?? 0).toBe(0);
  });
  it("crossing directly from nine to fifteen also triggers, rather than requiring exactly ten", () => {
    const game = setup({ hand: [growth, growth, profiteer, stupefy, stupefy] }),
      id = elevenAndDisempowered(game);
    cast(game, stupefy, [[id]]);
    cast(game, stupefy, [[id]]);
    expect(might(game.state, game.state.cards[id])).toBe(9);
    cast(game, growth, [[id]]);
    expect(might(game.state, game.state.cards[id])).toBe(15);
    expect(game.state.cards[id].empowermentCount).toBe(1);
  });
  it.each([false, true])(
    "Mighty and ten-Might triggers from one change share an ordering choice: reverse=%s",
    (reverse) => {
      const legend = "sfd-205-221",
        game = setup({ legend, runeDeck: [runes.order] }),
        id = game.id("p1", renekton, "board"),
        source = game.id("p1", legend, "legend"),
        rune = game.id("p1", runes.order, "runeDeck");
      start(game, growth, [[id]]);
      game.pass();
      game.pass();
      const prompt = game.state.prompt;
      expect(prompt?.type).toBe("orderTriggers");
      if (prompt?.type !== "orderTriggers") throw new Error("Expected simultaneous Might triggers");
      expect(prompt.ids).toHaveLength(2);
      game.act("p1", {
        type: "orderTriggers",
        ids: reverse ? [...prompt.ids].reverse() : prompt.ids,
      });
      expect(game.state.prompt?.type).toBe("targets");
      game.act("p1", { type: "chooseTargets", targets: [] });
      expect(game.state.cards[source].ready).toBe(false);
      expect(game.state.cards[rune].zone).toBe("runeDeck");
      expect(game.state.cards[id].empowermentCount ?? 0).toBe(0);
      game.resolveChain();
      expect(game.state.cards[rune]).toMatchObject({ zone: "board", ready: false });
      expect(game.state.cards[id].empowermentCount).toBe(1);
      expect(
        game.state.events.filter((e) => e.type === "becameMighty" && e.card === id),
      ).toHaveLength(1);
    },
  );
  it("a pending threshold ability still empowers after Might drops below ten", () => {
    const game = setup(),
      id = game.id("p1", renekton, "board");
    empowerPending(game, id);
    cast(game, stupefy, [[id]], "p2");
    expect(might(game.state, game.state.cards[id])).toBe(9);
    expect(game.state.cards[id].empowermentCount).toBe(1);
  });
  it("a returned source cannot empower its later hand incarnation", () => {
    const game = setup(),
      id = game.id("p1", renekton, "board");
    empowerPending(game, id);
    cast(game, retreat, [[id]]);
    expect(game.state.cards[id].zone).toBe("hand");
    expect(game.state.cards[id].empowermentCount ?? 0).toBe(0);
  });
  it("becoming less than ten at turn end does not remove an already granted Empowered status", () => {
    const game = setup(),
      id = game.id("p1", renekton, "board");
    cast(game, growth, [[id]]);
    game.act("p1", { type: "endTurn" });
    expect(might(game.state, game.state.cards[id])).toBe(4);
    expect(game.state.cards[id].empowermentCount).toBe(1);
    expect(keyword(game.state, game.state.cards[id], "deflect")).toBe(1);
  });
  it("another Renekton's Might change does not trigger this one's self-scoped ability", () => {
    const game = setup({ board: [{ cardId: renekton }, { cardId: renekton }] }),
      [first, second] = game.ids("p1", renekton, "board");
    cast(game, growth, [[first]]);
    expect(game.state.cards[first].empowermentCount).toBe(1);
    expect(game.state.cards[second].empowermentCount ?? 0).toBe(0);
    expect(game.state.events.filter((e) => e.type === "empowered").map((e) => e.card)).toEqual([
      first,
    ]);
  });
  it("reconstructs the numeric transition and pending trigger after a JSON round trip", () => {
    const game = setup(),
      id = game.id("p1", renekton, "board");
    start(game, growth, [[id]]);
    game.pass();
    const state = game.state,
      resumed = applyAction(JSON.parse(JSON.stringify(state)), state.priority, { type: "pass" });
    game.pass();
    expect(resumed.ok).toBe(true);
    if (resumed.ok)
      expect(JSON.parse(JSON.stringify(resumed.state))).toEqual(
        JSON.parse(JSON.stringify(game.state)),
      );
    expect(game.state.chain).toHaveLength(1);
    game.resolveChain();
    expect(game.state.cards[id].empowermentCount).toBe(1);
  });
});
