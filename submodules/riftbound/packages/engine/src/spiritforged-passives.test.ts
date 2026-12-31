import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction, keyword, suggestedActions } from "./index.ts";
import type { PlayerFixture, PlayerId } from "./index.ts";
const mastermind = "sfd-088-221",
  monument = "sfd-104-221",
  industrialist = "sfd-171-221";
const unit = "ogn-219-298",
  recruit = "ogn-271-298",
  gold = "sfd-t03";
const refuge = "ogn-063-298",
  forge = "ogn-212-298",
  golem = "sfd-174-221";
const runes = {
  fury: "ogn-007-298",
  chaos: "ogn-166-298",
  mind: "ogn-089-298",
  order: "ogn-214-298",
  calm: "ogn-042-298",
  body: "ogn-126-298",
};
function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}, field = "ogn-278-298") {
  const resources = () =>
    Object.values(runes).flatMap((cardId) => Array.from({ length: 12 }, () => ({ cardId })));
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    [field, "ogn-295-298"],
  );
}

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
function deflect(game: RiftboundTestEngine, id: string) {
  return keyword(game.state, game.card(id), "deflect");
}
function scoreAction(game: RiftboundTestEngine) {
  return { type: "activate" as const, card: game.id("p1", mastermind), ability: 1 };
}
function scoreCost(game: RiftboundTestEngine) {
  game.playerOne.energy(4);
  game.playerOne.power(runes.mind, 4);
}

describe("Renata Glasc, Mastermind", () => {
  it("requires a battlefield for both manual actions and suggestions", () => {
    const game = setup({ board: [{ cardId: mastermind }] });
    scoreCost(game);
    const id = game.id("p1", mastermind);
    for (const ability of [0, 1])
      game.playerOne.expectFailure({ type: "activate", card: id, ability });
    expect(
      Array.from(suggestedActions(game.state, "p1")).some(
        (a) => a.type === "activate" && a.card === id,
      ),
    ).toBe(false);
    game.playerOne.move([id], "battlefield:0");
    game.pass();
    game.pass();
    game.settle({ triggerOrder: "listed" });
    // Movement exhausted Renata: the non-exhaust draw ability remains usable.
    expect(
      Array.from(suggestedActions(game.state, "p1")).some(
        (a) => a.type === "activate" && a.card === id && a.ability === 0,
      ),
    ).toBe(true);
    game.playerOne.activate(id, 0);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.hand).toHaveLength(1);
  });
  it("can repeatedly draw while exhausted, paying each time", () => {
    const game = setup({
      board: [{ cardId: mastermind, location: "battlefield:0", ready: false }],
    });
    const id = game.id("p1", mastermind);
    for (let i = 0; i < 2; i++) {
      game.playerOne.energy(1);
      game.playerOne.power(runes.mind);
      game.playerOne.activate(id, 0);
      game.settle({ triggerOrder: "listed" });
    }
    expect(game.playerOne.state.hand).toHaveLength(2);
    expect(game.playerOne.state.energy).toBe(0);
    expect(game.card(id).ready).toBe(false);
    game.playerOne.expectFailure({ type: "activate", card: id, ability: 0 });
  });
  it("cannot pay the scoring ability's exhaustion cost twice", () => {
    const game = setup({ board: [{ cardId: mastermind, location: "battlefield:0" }] });
    scoreCost(game);
    game.act("p1", scoreAction(game));
    game.settle({ triggerOrder: "listed" });
    scoreCost(game);
    const before = game.state;
    game.playerOne.expectFailure(scoreAction(game));
    expect(game.state).toEqual(before);
    expect(game.playerOne.state.points).toBe(1);
  });
  it("rejects insufficient or wrong-domain Power atomically", () => {
    const game = setup({ board: [{ cardId: mastermind, location: "battlefield:0" }] });
    game.playerOne.energy(4);
    game.playerOne.power(runes.order, 4);
    game.playerOne.power(runes.mind, 3);
    const before = game.state;
    game.playerOne.expectFailure(scoreAction(game));
    expect(game.state).toEqual(before);
    game.playerOne.power(runes.mind);
    game.act("p1", scoreAction(game));
    expect(game.card(scoreAction(game).card).ready).toBe(false);
    expect(game.playerOne.state.energy).toBe(0);
    expect(game.playerOne.state.points).toBe(0);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.points).toBe(1);
  });
  it("finishes scoring after its source returns to hand in response", () => {
    const game = setup({
      hand: ["ogn-104-298"],
      board: [{ cardId: mastermind, location: "battlefield:0" }],
    });
    scoreCost(game);
    game.act("p1", scoreAction(game));
    const id = game.id("p1", mastermind);
    play(game, "ogn-104-298", [[id]]);
    expect(game.card(id).zone).toBe("hand");
    expect(game.playerOne.state.points).toBe(1);
  });
  it.each([0, 1])("ability %i uses normal timing", (ability) => {
    const game = setup({
      board: [{ cardId: mastermind, location: "battlefield:0" }, { cardId: unit }],
    });
    scoreCost(game);
    game.playerOne.move([game.id("p1", unit)], "battlefield:1");
    game.playerOne.expectFailure({ type: "activate", card: game.id("p1", mastermind), ability });
    game.pass();
    game.pass();
    game.settle({ triggerOrder: "listed" });
    game.act("p1", scoreAction(game));
    game.playerOne.expectFailure({ type: "activate", card: game.id("p1", mastermind), ability });
  });
  it("Tianna prevents the point without refunding paid costs", () => {
    const game = setup(
      { board: [{ cardId: mastermind, location: "battlefield:0" }] },
      { board: [{ cardId: "sfd-060-221", location: "battlefield:1" }] },
    );
    scoreCost(game);
    game.act("p1", scoreAction(game));
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.points).toBe(0);
    expect(game.playerOne.state.energy).toBe(0);
    expect(game.card(scoreAction(game).card).ready).toBe(false);
  });
  it("can gain the final point at Forgotten Monument before the third turn", () => {
    const game = setup(
      { points: 7, board: [{ cardId: mastermind, location: "battlefield:0" }] },
      {},
      "sfd-209-221",
    );
    scoreCost(game);
    game.act("p1", scoreAction(game));
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.points).toBe(8);
    expect(game.state.winner).toBe("p1");
  });
});

describe("Petricite Monument", () => {
  it("stacks with printed Deflect and other copies for friendly units only", () => {
    const game = setup(
      {
        board: [
          { cardId: monument },
          { cardId: monument },
          { cardId: unit },
          { cardId: "ogn-041-298", location: "battlefield:0" },
        ],
      },
      { board: [{ cardId: unit }] },
    );
    expect(deflect(game, game.id("p1", unit))).toBe(2);
    expect(deflect(game, game.id("p1", "ogn-041-298"))).toBe(4);
    expect(deflect(game, game.id("p2", unit))).toBe(0);
    expect(deflect(game, game.id("p1", monument))).toBe(0);
  });
  it.each([false, true])(
    "conditional Deflect checks other grants regardless of board order (%s)",
    (reverse) => {
      const auras = [{ cardId: refuge }, { cardId: monument }];
      if (reverse) auras.reverse();
      const game = setup({
        board: [...auras, { cardId: unit, buff: 1 }, { cardId: "ogn-232-298", buff: 1 }],
      });
      expect(deflect(game, game.id("p1", unit, "board"))).toBe(1);
      expect(deflect(game, game.id("p1", "ogn-232-298"))).toBe(2);
    },
  );
  it("Spirit's Refuge does not add a second instance to Mighty Fiora", () => {
    const game = setup({ board: [{ cardId: refuge }, { cardId: "ogn-232-298", buff: 1 }] });
    expect(deflect(game, game.id("p1", "ogn-232-298"))).toBe(1);
  });
  it("charges the enemy for choosing its protected unit", () => {
    const game = setup(
      { hand: ["ogn-058-298"], board: [{ cardId: unit }] },
      { board: [{ cardId: monument }, { cardId: unit }] },
    );
    const target = game.id("p2", unit);
    fund(game, "ogn-058-298");
    const action = {
      type: "play" as const,
      card: game.id("p1", "ogn-058-298"),
      targets: [[target]],
    };
    game.playerOne.expectFailure(action);
    game.playerOne.power(runes.order);
    game.act("p1", action);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.hand).toHaveLength(1);
  });
  it("expires on its controller's next beginning before hold scoring", () => {
    const game = setup({
      board: [{ cardId: monument }, { cardId: unit, location: "battlefield:0" }],
    });
    const id = game.id("p1", monument),
      target = game.id("p1", unit);
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    expect(game.card(id).zone).toBe("board");
    game.playerTwo.endTurn();
    expect(game.playerOne.state.points).toBe(0);
    expect(deflect(game, target)).toBe(1);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(id).zone).toBe("trash");
    expect(deflect(game, target)).toBe(0);
    expect(game.playerOne.state.points).toBe(1);
    const events = game.state.events;
    expect(events.findIndex((e) => e.type === "killed" && e.card === id)).toBeLessThan(
      events.findIndex((e) => e.type === "hold"),
    );
  });
  it("retains Spirit's Refuge's fallback grant after Temporary expires", () => {
    const game = setup({
      board: [{ cardId: refuge }, { cardId: monument }, { cardId: unit, buff: 1 }],
    });
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    game.playerTwo.endTurn();
    game.settle({ triggerOrder: "listed" });
    expect(deflect(game, game.id("p1", unit, "board"))).toBe(1);
  });
});

describe("Renata Glasc, Industrialist", () => {
  it("lets Recruit tokens enter ready without a ready event or changing existing tokens", () => {
    const game = setup({
      hand: [forge, industrialist],
      board: [{ cardId: recruit, ready: false }],
    });
    const old = game.id("p1", recruit);
    play(game, industrialist);
    expect(game.card(game.id("p1", industrialist)).ready).toBe(false);
    expect(game.card(old).ready).toBe(false);
    play(game, forge);
    const created = game.ids("p1", recruit).filter((id) => id !== old);
    expect(created).toHaveLength(1);
    expect(game.card(created[0]).ready).toBe(true);
    expect(game.state.events.some((e) => e.type === "readied" && e.card === created[0])).toBe(
      false,
    );
  });
  it("overrides exhausted Gold entry and allows immediate spending", () => {
    const game = setup({ hand: [golem], board: [{ cardId: industrialist }] });
    play(game, golem);
    const tokens = game.ids("p1", gold, "board");
    expect(tokens).toHaveLength(4);
    expect(tokens.every((id) => game.card(id).ready)).toBe(true);
    expect(game.card(game.id("p1", golem)).ready).toBe(false);
    game.playerOne.activate(tokens[0], 0, { costs: [[tokens[0]]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(tokens[0]).zone).not.toBe("board");
    expect(game.playerOne.state.power).toMatchObject({ universal: 1 });
    expect(
      game.state.events.some((e) => e.type === "readied" && tokens.includes(e.card ?? "")),
    ).toBe(false);
  });
  it("applies to each token with a separately chosen location", () => {
    const game = setup({
      board: [
        { cardId: industrialist },
        { cardId: "sfd-168-221" },
        { cardId: unit, location: "battlefield:0" },
        { cardId: unit, location: "battlefield:1" },
      ],
    });
    game.playerOne.activate(game.id("p1", "sfd-168-221"), 0);
    game.settle({ triggerOrder: "listed" });
    for (const location of ["p1:base", "battlefield:0", "battlefield:1"] as const)
      game.playerOne.chooseLocation(location);
    game.settle({ triggerOrder: "listed" });
    expect(game.ids("p1", recruit)).toHaveLength(3);
    expect(game.ids("p1", recruit).every((id) => game.card(id).ready)).toBe(true);
  });
  it("uses controller rather than owner, and never grants readiness to the opponent's tokens", () => {
    const game = setup(
      { hand: [forge], board: [{ cardId: industrialist, owner: "p2" }] },
      { hand: [forge] },
    );
    play(game, forge);
    expect(game.card(game.id("p1", recruit)).ready).toBe(true);
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    play(game, forge, [], "p2");
    expect(game.card(game.id("p2", recruit)).ready).toBe(false);
  });
  it("checks the aura when the token enters after a response", () => {
    const game = setup({ hand: [forge, "ogn-104-298"], board: [{ cardId: industrialist }] });
    fund(game, forge);
    game.playerOne.play(game.id("p1", forge));
    play(game, "ogn-104-298", [[game.id("p1", industrialist)]]);
    expect(game.card(game.id("p1", recruit)).ready).toBe(false);
  });
  it("ready entry does not count as readying by an effect for Stalwart Warden", () => {
    const game = setup(
      { hand: [forge], board: [{ cardId: industrialist }] },
      { board: [{ cardId: "ogn-070-298", location: "battlefield:0" }] },
    );
    play(game, forge);
    expect(game.card(game.id("p1", recruit)).ready).toBe(true);
  });
  it("preserves entry replacement across JSON continuation", () => {
    const game = setup({ hand: [golem], board: [{ cardId: industrialist }] });
    fund(game, golem);
    game.playerOne.play(game.id("p1", golem));
    let restored = JSON.parse(JSON.stringify(game.state)) as typeof game.state;
    while (game.state.chain.length) {
      const action = { type: "pass" as const };
      const result = applyAction(restored, restored.priority, action);
      expect(result.ok).toBe(true);
      if (!result.ok) throw new Error(result.error);
      restored = result.state;
      game.pass();
    }
    expect(restored).toEqual(game.state);
    expect(game.ids("p1", gold).every((id) => restored.cards[id].ready)).toBe(true);
  });
});
