import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import type { Domain } from "@tcg/riftbound-types";
import {
  RiftboundTestEngine,
  applyAction,
  suggestedActions,
  projectGame,
  keyword,
} from "../../../../engine/src/index.ts";
import type { PlayerId } from "../../../../engine/src/index.ts";
const fields = ["ogn-280-298", "ogn-297-298"];
const runeIds: Record<Domain, string> = {
  fury: "ogn-007-298",
  calm: "ogn-042-298",
  mind: "ogn-089-298",
  body: "ogn-126-298",
  chaos: "ogn-166-298",
  order: "ogn-214-298",
};
const resources = () =>
  Object.values(runeIds).flatMap((cardId) => Array.from({ length: 12 }, () => ({ cardId })));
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

describe("Divine Judgment", () => {
  const judgment = "ogn-244-298";
  function fixture() {
    return new RiftboundTestEngine(
      {
        p1: {
          hand: [judgment, "ogn-219-298", "ogn-049-298", "ogn-083-298"],
          legend: "ogn-263-298",
          champion: "ogn-197-298",
          trash: ["ogn-219-298"],
          board: [
            ...resources(),
            ...[
              "ogn-219-298",
              "ogn-049-298",
              "ogn-135-298",
              "ogn-081-298",
              "ogn-081-298",
              "ogn-081-298",
            ].map((cardId) => ({ cardId })),
          ],
        },
        p2: {
          hand: ["ogn-219-298", "ogn-049-298", "ogn-083-298"],
          board: [
            ...[runeIds.fury, runeIds.mind, runeIds.calm, runeIds.body, runeIds.order].map(
              (cardId) => ({ cardId }),
            ),
            ...[
              "ogn-088-298",
              "ogn-155-298",
              "ogn-121-298",
              "ogn-204-298",
              "ogn-204-298",
              "ogn-204-298",
            ].map((cardId) => ({ cardId })),
          ],
        },
      },
      fields,
    );
  }
  function cast(game: RiftboundTestEngine) {
    play(game, judgment);
    game.settle({ triggerOrder: "listed" });
  }
  function ownChoices(game: RiftboundTestEngine) {
    const selected: string[] = [];
    while (game.state.prompt?.type === "selectCards") {
      const prompt = game.state.prompt;
      if (prompt.type !== "selectCards") throw new Error("Missing selection");
      const cards = [...prompt.options]
        .sort(
          (a, b) =>
            Number(game.card(b).controller === prompt.player) -
            Number(game.card(a).controller === prompt.player),
        )
        .slice(0, prompt.max);
      game.asPlayer(prompt.player).chooseCards(cards);
      selected.push(...cards);
    }
    return selected;
  }
  function orderRunes(game: RiftboundTestEngine) {
    const orders: Partial<Record<PlayerId, string[]>> = {};
    while (game.state.prompt?.type === "recycleOrder") {
      const prompt = game.state.prompt;
      if (prompt.type !== "recycleOrder") throw new Error("Missing rune order");
      const cards = [...prompt.cards].reverse();
      orders[prompt.player] = cards;
      game.asPlayer(prompt.player).chooseCards(cards);
    }
    return orders;
  }
  it("preserves all eight selections, then recycles only the unchosen objects to owner decks", () => {
    const game = fixture();
    cast(game);
    const before = game.state;
    expect(before.prompt).toMatchObject({
      type: "selectCards",
      player: "p1",
      key: "self:unit",
      min: 2,
      max: 2,
    });
    const kept = ownChoices(game);
    expect(kept).toHaveLength(16);
    expect(game.state.prompt).toMatchObject({ type: "recycleOrder", player: "p1" });
    for (const card of Object.values(before.cards)) expect(game.card(card.id).zone).toBe(card.zone);
    const orders = orderRunes(game);
    for (const card of Object.values(before.cards)) {
      const current = game.card(card.id);
      if (kept.includes(card.id)) expect(current.zone).toBe(card.zone);
      else if (card.zone === "board" || card.zone === "hand") {
        const rune = getGameplayCard(card.cardId).kind === "rune";
        expect(current.zone).toBe(rune ? "runeDeck" : "deck");
        expect(game.asPlayer(card.owner).state[rune ? "runeDeck" : "deck"]).toContain(card.id);
      }
    }
    for (const player of ["p1", "p2"] as const)
      expect(game.asPlayer(player).state.runeDeck).toEqual([
        ...before.players[player].runeDeck,
        ...orders[player]!,
      ]);
    expect(game.card(game.id("p1", "ogn-263-298")).zone).toBe("legend");
    expect(game.card(game.id("p1", "ogn-197-298")).zone).toBe("champion");
    expect(game.playerOne.state.trash).toHaveLength(2); // Existing trash and the resolved spell.
    expect(
      game.state.events.filter((event) => event.type === "killed" || event.type === "discarded"),
    ).toHaveLength(0);
  });
  it("allows either player to preserve enemy objects and the same objects as the other player", () => {
    const game = fixture();
    cast(game);
    const choices = new Map<string, string[]>();
    while (game.state.prompt?.type === "selectCards") {
      const p = game.state.prompt;
      if (p.type !== "selectCards") throw new Error("Missing choice");
      const kind = p.key.split(":")[1];
      let cards: string[];
      if (kind === "hand") cards = p.options.slice(0, p.max);
      else {
        cards =
          choices.get(kind) ??
          p.options.filter((id) => game.card(id).controller === "p2").slice(0, 2);
        choices.set(kind, cards);
      }
      game.asPlayer(p.player).chooseCards(cards);
    }
    orderRunes(game);
    const units = Object.values(game.state.cards).filter(
      (c) => c.zone === "board" && getGameplayCard(c.cardId).kind === "unit",
    );
    expect(units.map((c) => c.id)).toEqual(choices.get("unit"));
    expect(units.every((c) => c.controller === "p2")).toBe(true);
    // Qiyana was chosen with no Deflect payment: these are resolution selections, not targets.
    expect(units.some((c) => c.cardId === "ogn-155-298")).toBe(true);
  });
  it("keeps hand identities private while publishing board choices", () => {
    const game = fixture();
    cast(game);
    for (let i = 0; i < 3; i++) {
      const p = game.state.prompt;
      if (p?.type !== "selectCards") throw new Error("Missing choice");
      game.asPlayer(p.player).chooseCards(p.options.slice(0, 2));
    }
    expect(game.state.prompt).toMatchObject({
      type: "selectCards",
      key: "self:hand",
      public: false,
    });
    const hidden = game.playerOne.state.hand;
    expect(projectGame(game.state, "p2").prompt).toEqual({ type: "selectCards", player: "p1" });
    expect(projectGame(game.state, "p2").choiceCards).toBeUndefined();
    expect(game.state.events.filter((e) => e.type === "selected")).toHaveLength(6);
    game.playerOne.chooseCards(hidden.slice(0, 2));
    ownChoices(game);
    orderRunes(game);
    const publicView = JSON.stringify(projectGame(game.state, "p2"));
    for (const id of hidden) expect(publicView).not.toContain(JSON.stringify(id));
  });
  it("rejects incomplete, duplicate, wrong-kind, and wrong-player selections atomically", () => {
    const game = fixture();
    cast(game);
    const p = game.state.prompt;
    if (p?.type !== "selectCards") throw new Error("Missing choice");
    const before = game.state;
    for (const cards of [
      [],
      [p.options[0]],
      [p.options[0], p.options[0]],
      p.options.slice(0, 3),
      [p.options[0], game.id("p1", "ogn-081-298")],
    ]) {
      game.playerOne.expectFailure({ type: "chooseCards", cards });
      expect(game.state).toEqual(before);
    }
    game.playerTwo.expectFailure({ type: "chooseCards", cards: p.options.slice(0, 2) });
    game.playerOne.expectFailure({ type: "pass" });
    game.playerOne.expectFailure({
      type: "rune",
      card: game.id("p1", runeIds.mind, "board"),
      mode: "power",
    });
  });
  it("uses available counts when a category has fewer than two objects, and skips empty categories", () => {
    const game = new RiftboundTestEngine(
      { p1: { hand: [judgment], board: [...resources(), { cardId: "ogn-219-298" }] } },
      fields,
    );
    cast(game);
    expect(game.state.prompt).toMatchObject({
      type: "selectCards",
      key: "self:unit",
      min: 1,
      max: 1,
    });
    const unit = game.id("p1", "ogn-219-298", "board");
    while (game.state.prompt?.type === "selectCards") {
      const p = game.state.prompt;
      if (p.type !== "selectCards") throw new Error("Missing choice");
      expect(p.key).not.toMatch(/gear|hand/);
      game.asPlayer(p.player).chooseCards(p.options.slice(0, p.max));
    }
    orderRunes(game);
    expect(game.card(unit).zone).toBe("board");
    expect(game.state.prompt).toBeUndefined();
  });
  it("makes rune owners order their own cards, validates permutations, and suggests a usable action", () => {
    const game = fixture();
    cast(game);
    ownChoices(game);
    const p = game.state.prompt;
    if (p?.type !== "recycleOrder") throw new Error("Missing rune order");
    const before = game.state;
    expect([...suggestedActions(before, p.player)]).toContainEqual({
      type: "chooseCards",
      cards: p.cards,
    });
    for (const cards of [
      p.cards.slice(1),
      [...p.cards, p.cards[0]],
      [...p.cards.slice(1), game.id("p2", runeIds.fury, "board")],
    ])
      game.asPlayer(p.player).expectFailure({ type: "chooseCards", cards });
    game.playerTwo.expectFailure({ type: "chooseCards", cards: p.cards });
    expect(game.state).toEqual(before);
    game.playerOne.chooseCards([...p.cards].reverse());
    expect(game.state.prompt).toMatchObject({ type: "recycleOrder", player: "p2" });
    expect(projectGame(game.state, "p1").prompt).toEqual({ type: "recycleOrder", player: "p2" });
  });
  it("resumes every selection and rune-order prompt from JSON with identical shuffled results", () => {
    const game = fixture();
    cast(game);
    while (
      game.state.prompt?.type === "selectCards" ||
      game.state.prompt?.type === "recycleOrder"
    ) {
      const p = game.state.prompt;
      if (p.type !== "selectCards" && p.type !== "recycleOrder") throw new Error("Missing choice");
      const cards = p.type === "selectCards" ? p.options.slice(0, p.max) : [...p.cards].reverse();
      const action = { type: "chooseCards" as const, cards };
      const result = applyAction(JSON.parse(JSON.stringify(game.state)), p.player, action);
      game.act(p.player, action);
      expect(result).toEqual({ ok: true, state: game.state });
    }
  });
  it("starts with the turn player when an opponent plays it through Blind Fury", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { deck: [judgment, "ogn-219-298"], board: [{ cardId: "ogn-219-298" }] },
        p2: {
          hand: ["ogn-025-298"],
          board: [...resources(), { cardId: "ogn-088-298", location: "battlefield:0" }],
        },
      },
      fields,
    );
    game.playerOne.move([game.id("p1", "ogn-219-298", "board")], "battlefield:0");
    game.pass();
    play(game, "ogn-025-298", [], "p2");
    game.settle({ triggerOrder: "listed" });
    if (game.state.prompt?.type === "inspectDeck")
      game.playerTwo.chooseCards([game.id("p1", judgment, "deck")]);
    const card = game.id("p2", judgment);
    expect(game.state.prompt).toMatchObject({ type: "finalizePlay", player: "p2" });
    game.playerTwo.play(card);
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt).toMatchObject({
      type: "selectCards",
      player: "p1",
      key: "opponent:unit",
    });
    while (game.state.prompt?.type === "selectCards") {
      const prompt = game.state.prompt;
      if (prompt.type !== "selectCards") throw new Error("Missing choice");
      game.asPlayer(prompt.player).chooseCards(prompt.options.slice(0, prompt.max));
    }
    orderRunes(game);
    expect(game.card(card)).toMatchObject({ owner: "p1", zone: "trash" });
  });
  it("recycles borrowed units to owners, removes tokens, and defers leave-board and recycle triggers", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: [judgment],
          board: [
            ...resources(),
            { cardId: "ogn-235-298" },
            { cardId: "ogn-219-298" },
            { cardId: "ogn-271-298" },
            { cardId: "ogn-049-298", owner: "p2" },
            { cardId: "ogn-081-298" },
            { cardId: "ogn-081-298" },
            { cardId: "ogn-186-298" },
          ],
        },
        p2: { board: [{ cardId: "ogn-235-298" }, { cardId: "ogn-088-298" }] },
      },
      fields,
    );
    const borrowed = game.id("p1", "ogn-049-298"),
      token = game.id("p1", "ogn-271-298"),
      trove = game.id("p1", "ogn-186-298");
    cast(game);
    ownChoices(game);
    expect(game.state.triggers).toHaveLength(0);
    expect(game.card(trove).zone).toBe("board");
    orderRunes(game);
    expect(game.card(borrowed)).toMatchObject({
      owner: "p2",
      controller: "p2",
      zone: "deck",
    });
    expect(game.playerTwo.state.deck).toContain(borrowed);
    expect(game.card(token).zone).toBe("removed");
    expect(game.playerOne.state.deck).not.toContain(token);
    expect(game.card(trove).zone).toBe("deck");
    const pending = [...game.state.triggers, ...game.state.chain];
    expect(pending.filter((t) => t.source.cardId === "ogn-186-298")).toHaveLength(1);
    // Core 417.1.c: both owners recycle their own cards, regardless of Judgment's controller.
    const karmas = pending.filter((t) => t.source.cardId === "ogn-235-298");
    expect(karmas.map((trigger) => trigger.controller).sort()).toEqual(["p1", "p2"]);
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt).toMatchObject({ type: "targets", player: "p1" });
    const target = game.id("p1", "ogn-219-298", "board");
    game.playerOne.chooseTargets([[target]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt).toMatchObject({ type: "targets", player: "p2" });
    const enemyKarma = game.id("p2", "ogn-235-298", "board");
    game.playerTwo.chooseTargets([[enemyKarma]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.state.cards[target].buff).toBe(1);
    expect(game.state.cards[enemyKarma].buff).toBe(1);
    expect(game.state.players.p1.hand).toHaveLength(1);
    expect(
      game.state.events.filter((e) => e.type === "killed" || e.type === "discarded"),
    ).toHaveLength(0);
  });
  it.each([true, false])(
    "handles facedown cards when battlefield control is retained: %s",
    (retain) => {
      const game = new RiftboundTestEngine(
        {
          p1: {
            hand: [judgment, "ogn-083-298"],
            board: [
              ...resources(),
              ...(retain ? [] : [{ cardId: "ogn-219-298" }, { cardId: "ogn-135-298" }]),
              { cardId: "ogn-049-298", location: "battlefield:0" },
            ],
          },
        },
        fields,
      );
      const hidden = game.id("p1", "ogn-083-298", "hand");
      game.playerOne.power(runeIds.mind, 1);
      game.playerOne.hide(hidden, "battlefield:0");
      cast(game);
      while (game.state.prompt?.type === "selectCards") {
        const prompt = game.state.prompt;
        if (prompt.type !== "selectCards") throw new Error("Missing choice");
        expect(prompt.options).not.toContain(hidden);
        game.asPlayer(prompt.player).chooseCards(prompt.options.slice(0, prompt.max));
      }
      orderRunes(game);
      expect(game.card(hidden).zone).toBe(retain ? "hidden" : "trash");
      expect(game.state.events.some((e) => e.card === hidden && e.type === "revealed")).toBe(
        !retain,
      );
    },
  );
});
