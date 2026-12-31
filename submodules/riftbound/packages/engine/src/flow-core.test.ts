import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, keyword, might, applyAction, suggestedActions } from "./index.ts";
import type { PlayerFixture } from "./index.ts";
const brittle = "ven-003-166",
  perfect = "ven-012-166",
  dredge = "ven-049-166",
  design = "ven-051-166",
  onslaught = "ven-081-166",
  unit = "ogn-088-298",
  gear = "unl-138-219",
  counter = "ogn-064-298",
  runes = {
    fury: "ogn-007-298",
    calm: "ogn-042-298",
    mind: "ogn-089-298",
    body: "ogn-126-298",
    chaos: "ogn-166-298",
    order: "ogn-214-298",
  };
function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}) {
  const resources = () =>
    Object.values(runes).flatMap((cardId) => Array.from({ length: 10 }, () => ({ cardId })));
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    ["ogn-278-298", "ogn-297-298"],
  );
}
function settle(game: RiftboundTestEngine) {
  for (let i = 0; i < 100; i++) {
    const s = game.state;
    if (s.prompt?.type === "orderTriggers")
      game.act(s.prompt.player, { type: "orderTriggers", ids: s.prompt.ids });
    else if (s.prompt || !s.chain.length) return;
    else game.pass();
  }
  throw new Error("Unsettled");
}
function cast(
  game: RiftboundTestEngine,
  cardId: string,
  from: "hand" | "trash",
  targets: string[][] = [],
) {
  const def = getGameplayCard(cardId),
    cost = from === "trash" ? def.behavior!.flow![0] : def.cost;
  game.energy("p1", cost.energy);
  if (cost.power) game.power("p1", runes[cost.domains[0]], cost.power);
  const id = game.id("p1", cardId, from);
  game.act("p1", { type: "play", card: id, targets });
  settle(game);
  if (cardId === design) {
    game.act("p1", { type: "chooseLocation", location: "p1:base" });
    settle(game);
  }
  return id;
}
describe("Flow", () => {
  it.each([brittle, perfect, dredge, design, onslaught])(
    "%s plays from hand, then trash, and is banished",
    (cardId) => {
      const game = setup({
        hand: [cardId],
        board: [
          { cardId: unit, ready: false },
          { cardId: gear },
          { cardId: gear },
          { cardId: gear },
        ],
      });
      const targets = () =>
        cardId === brittle
          ? [[game.id("p1", gear, "board")]]
          : cardId === perfect || cardId === onslaught
            ? [[game.id("p1", unit, "board")]]
            : [];
      const id = cast(game, cardId, "hand", targets());
      expect(game.state.cards[id].zone).toBe("trash");
      expect(keyword(game.state, game.state.cards[id], "flow")).toBe(1);
      cast(game, cardId, "trash", targets());
      expect(game.state.cards[id].zone).toBe("banished");
      expect(game.state.players.p1.energy).toBe(0);
      const cost = getGameplayCard(cardId).behavior!.flow![0];
      game.energy("p1", cost.energy);
      if (cost.power) game.power("p1", runes[cost.domains[0]], cost.power);
      expect(game.attempt("p1", { type: "play", card: id, targets: targets() }).ok).toBe(false);
    },
  );
  it("uses Brittle Steel's higher Flow Energy cost", () => {
    const game = setup({ trash: [brittle], board: [{ cardId: gear }] }),
      id = game.id("p1", brittle, "trash"),
      target = game.id("p1", gear, "board");
    game.energy("p1", 2);
    game.power("p1", runes.fury);
    expect(game.attempt("p1", { type: "play", card: id, targets: [[target]] }).ok).toBe(false);
    expect(game.state.cards[id].zone).toBe("trash");
    game.energy("p1", 2);
    game.act("p1", { type: "play", card: id, targets: [[target]] });
    settle(game);
    expect(game.state.cards[target].zone).toBe("trash");
  });
  it("Perfect Execution readies and grants Assault 3", () => {
    const game = setup({ trash: [perfect], board: [{ cardId: unit, ready: false }] }),
      target = game.id("p1", unit, "board");
    cast(game, perfect, "trash", [[target]]);
    expect(game.state.cards[target].ready).toBe(true);
    expect(keyword(game.state, game.state.cards[target], "assault")).toBe(3);
  });
  it("Dredge Up draws one", () => {
    const game = setup({ trash: [dredge] }),
      hand = game.state.players.p1.hand.length;
    cast(game, dredge, "trash");
    expect(game.state.players.p1.hand.length).toBe(hand + 1);
  });
  it("Iterative Design plays one exhausted 3-Might Mech at base", () => {
    const game = setup({ trash: [design] });
    cast(game, design, "trash");
    const token = Object.values(game.state.cards).find((c) => c.cardId === "token:mech")!;
    expect(token).toMatchObject({ zone: "board", location: "p1:base", ready: false });
    expect(might(game.state, token)).toBe(3);
  });
  it("Onslaught grants +6 Might", () => {
    const game = setup({ trash: [onslaught], board: [{ cardId: unit }] }),
      target = game.id("p1", unit, "board");
    cast(game, onslaught, "trash", [[target]]);
    expect(might(game.state, game.state.cards[target])).toBe(14);
  });
  it("banishes a countered Flow spell without resolving it", () => {
    const game = setup({ trash: [dredge] }, { hand: [counter] }),
      id = game.id("p1", dredge, "trash"),
      hand = game.state.players.p1.hand.length;
    game.energy("p1", 2);
    game.act("p1", { type: "play", card: id });
    game.pass();
    game.energy("p2", 3);
    game.power("p2", runes.calm, 2);
    game.act("p2", { type: "play", card: game.id("p2", counter, "hand"), targets: [[id]] });
    settle(game);
    expect(game.state.cards[id].zone).toBe("banished");
    expect(game.state.players.p1.hand.length).toBe(hand);
  });
  it("does not grant Reaction timing", () => {
    const game = setup({ hand: [dredge], trash: [onslaught], board: [{ cardId: unit }] }),
      id = game.id("p1", onslaught, "trash");
    game.energy("p1", 6);
    game.act("p1", { type: "play", card: game.id("p1", dredge, "hand") });
    expect(
      game.attempt("p1", { type: "play", card: id, targets: [[game.id("p1", unit, "board")]] }).ok,
    ).toBe(false);
  });
  it("suggests a legal trash play and serializes its departure replacement", () => {
    const game = setup({ trash: [dredge] }),
      id = game.id("p1", dredge, "trash");
    game.energy("p1", 2);
    const action = [...suggestedActions(game.state, "p1")].find(
      (a) => a.type === "play" && a.card === id,
    )!;
    expect(action).toBeDefined();
    game.act("p1", action);
    let state = JSON.parse(JSON.stringify(game.state));
    for (let i = 0; i < 2; i++) {
      const result = applyAction(state, state.priority, { type: "pass" });
      expect(result.ok).toBe(true);
      if (result.ok) state = result.state;
    }
    expect(state.cards[id].zone).toBe("banished");
  });
});
