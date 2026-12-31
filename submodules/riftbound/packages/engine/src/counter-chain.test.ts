import { hasAnyCardKind } from "@tcg/riftbound-types";
import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction, suggestedActions } from "./index.ts";
import type { PlayerId } from "./index.ts";
import type { PlayerFixture } from "./test-engine.ts";
const fast = "sfd-045-221",
  riposte = "sfd-206-221",
  downwell = "sfd-147-221";
const unit = "ogn-219-298",
  big = "ogn-088-298",
  punch = "sfd-097-221",
  blade = "sfd-095-221";
const runes = {
  fury: "ogn-007-298",
  calm: "ogn-042-298",
  mind: "ogn-089-298",
  body: "ogn-126-298",
  chaos: "ogn-166-298",
  order: "ogn-214-298",
};
const resources = () =>
  Object.values(runes).flatMap((cardId) => Array.from({ length: 8 }, () => ({ cardId })));
function setup(p1: PlayerFixture, p2: PlayerFixture = {}) {
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    ["ogn-278-298", "ogn-280-298"],
  );
}

function fund(game: RiftboundTestEngine, id: string, player: PlayerId = "p1") {
  if (game.state.priority !== player) game.pass();
  const cost = getGameplayCard(id).cost;
  game.asPlayer(player).energy(cost.energy);
  if (cost.power) game.asPlayer(player).power(runes[cost.domains[0]], cost.power);
}
function start(
  game: RiftboundTestEngine,
  id: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  fund(game, id, player);
  game.asPlayer(player).play(game.id(player, id, "hand"), { targets });
}
function cast(
  game: RiftboundTestEngine,
  id: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  start(game, id, targets, player);
  game.settle({ triggerOrder: "listed" });
}

describe("Not So Fast chain-item targeting", () => {
  it("counters an enemy spell choosing a friendly unit and appears among legal suggestions", () => {
    const game = setup({ hand: [punch] }, { hand: [fast], board: [{ cardId: unit }] });
    const target = game.id("p2", unit);
    start(game, punch, [[target]]);
    const link = game.state.chain[0].id;
    fund(game, fast, "p2");
    expect(suggestedActions(game.state, "p2")).toContainEqual(
      expect.objectContaining({ type: "play", card: game.id("p2", fast), targets: [[link]] }),
    );
    game.playerTwo.play(game.id("p2", fast), { targets: [[link]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.state.events.filter((event) => event.type === "countered")).toEqual([
      expect.objectContaining({
        card: game.id("p1", punch),
        chainItemId: link,
        player: "p2",
        source: game.id("p2", fast),
      }),
    ]);
    expect(game.might(target)).toBe(4);
    expect(game.playerOne.state.played).toBe(0);
    expect(game.card(game.id("p1", punch)).zone).toBe("trash");
  });
  it("recognizes a friendly gear choice", () => {
    const game = setup({ hand: ["sfd-135-221"] }, { hand: [fast], board: [{ cardId: blade }] });
    const gear = game.id("p2", blade);
    start(game, "sfd-135-221", [[gear]]);
    cast(game, fast, [[game.state.chain[0].id]], "p2");
    expect(game.card(gear).zone).toBe("board");
  });
  it("rejects own chain items, enemy-only choices, unchosen global effects, and a card ID in place of a chain ID", () => {
    const game = setup({ hand: [punch, fast], board: [{ cardId: unit }] }, { hand: [fast] });
    start(game, punch, [[game.id("p1", unit)]]);
    const link = game.state.chain[0].id;
    fund(game, fast);
    game.playerOne.expectFailure({ type: "play", card: game.id("p1", fast), targets: [[link]] });
    fund(game, fast, "p2");
    for (const id of [link, game.id("p1", punch)])
      game.playerTwo.expectFailure({ type: "play", card: game.id("p2", fast), targets: [[id]] });
    const global = setup({ hand: [downwell] }, { hand: [fast], board: [{ cardId: unit }] });
    start(global, downwell);
    fund(global, fast, "p2");
    global.playerTwo.expectFailure({
      type: "play",
      card: global.id("p2", fast),
      targets: [[global.state.chain[0].id]],
    });
  });
  it("counters an activated ability without destroying its source or refunding exhaustion", () => {
    const game = setup(
      { board: [{ cardId: "ogn-017-298" }] },
      { hand: [fast], board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    const gear = game.id("p1", "ogn-017-298"),
      target = game.id("p2", unit);
    game.playerOne.activate(gear, 0, { targets: [[target]] });
    cast(game, fast, [[game.state.chain[0].id]], "p2");
    expect(game.card(gear)).toMatchObject({ zone: "board", ready: false });
    expect(game.card(target).damage).toBe(0);
  });
  it("counters a play-trigger ability even after its source leaves the board", () => {
    const game = setup(
      { hand: ["ogn-051-298", "ogn-104-298"] },
      { hand: [fast], board: [{ cardId: unit }] },
    );
    start(game, "ogn-051-298");
    const source = game.id("p1", "ogn-051-298", "board"),
      target = game.id("p2", unit);
    expect(game.state.prompt?.type).toBe("targets");
    game.playerOne.chooseTargets([[target]]);
    start(game, fast, [[game.state.chain[0].id]], "p2");
    cast(game, "ogn-104-298", [[source]]);
    expect(game.card(source).zone).toBe("hand");
    expect(game.card(target).stunned).toBe(false);
  });
  it("still recognizes a battlefield choice after that unit moves to base", () => {
    const game = setup(
      { board: [{ cardId: "ogn-017-298" }] },
      { hand: [fast, "ogs-011-024"], board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    const target = game.id("p2", unit);
    game.playerOne.activate(game.id("p1", "ogn-017-298"), 0, { targets: [[target]] });
    const link = game.state.chain[0].id;
    start(game, "ogs-011-024", [[target]], "p2");
    game.pass();
    game.pass();
    expect(game.card(target).location).toBe("p2:base");
    cast(game, fast, [[link]], "p2");
    expect(game.state.chain).toEqual([]);
  });
  it("rechecks the chosen object's incarnation when resolving", () => {
    const game = setup(
      { hand: [punch] },
      { hand: [fast, "ogn-104-298"], board: [{ cardId: unit }] },
    );
    const target = game.id("p2", unit);
    start(game, punch, [[target]]);
    start(game, fast, [[game.state.chain[0].id]], "p2");
    cast(game, "ogn-104-298", [[target]], "p2");
    expect(game.card(target).zone).toBe("hand");
    // Punch First mistargets but resolves; the now-invalid counter did not remove it.
    expect(game.playerOne.state.played).toBe(1);
  });
  it("allows a response to counter Not So Fast, leaving the original ability intact", () => {
    const game = setup(
      { hand: ["ogn-064-298"], board: [{ cardId: "ogn-017-298" }] },
      { hand: [fast], board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    const target = game.id("p2", unit);
    game.playerOne.activate(game.id("p1", "ogn-017-298"), 0, { targets: [[target]] });
    start(game, fast, [[game.state.chain[0].id]], "p2");
    cast(game, "ogn-064-298", [[game.id("p2", fast)]]);
    expect(game.card(target).damage).toBe(2);
  });
  it("rechecks the chain controller after Mystic Reversal takes the original spell", () => {
    const game = setup(
      { hand: [punch] },
      { hand: [fast, "ogn-080-298"], board: [{ cardId: unit }] },
    );
    const target = game.id("p2", unit);
    start(game, punch, [[target]]);
    const spell = game.id("p1", punch),
      link = game.state.chain[0].id;
    start(game, fast, [[link]], "p2");
    cast(game, "ogn-080-298", [[spell]], "p2");
    expect(game.state.prompt?.type).toBe("spellChoices");
    game.playerTwo.keepChoices();
    game.settle({ triggerOrder: "listed" });
    expect(game.might(target)).toBe(9);
    expect(game.playerTwo.state.played).toBe(3);
  });
  it("Repeat counters two independent chain items", () => {
    const game = setup(
      {
        hand: [fast],
        board: [{ cardId: unit }, { cardId: "sfd-078-221" }, { cardId: "ogn-090-298" }],
      },
      { hand: ["ogn-095-298", "ogn-095-298"], board: [{ cardId: big }] },
    );
    game.playerOne.power(runes.mind);
    game.playerOne.activate(game.id("p1", "sfd-078-221"), 0);
    game.settle({ triggerOrder: "listed" });
    const target = game.id("p1", unit);
    game.playerOne.activate(game.id("p1", "ogn-090-298"), 0, { targets: [[game.id("p2", big)]] });
    start(game, "ogn-095-298", [[target]], "p2");
    start(game, "ogn-095-298", [[target]], "p2");
    const links = game.state.chain
      .filter((item) => item.controller === "p2")
      .map((item) => item.id);
    game.pass();
    game.playerOne.energy(4);
    game.playerOne.power(runes.calm, 2);
    game.playerOne.play(game.id("p1", fast), { repeat: [0], targets: links.map((id) => [id]) });
    game.settle({ triggerOrder: "listed" });
    expect(game.might(target)).toBe(4);
    expect(game.playerTwo.state.played).toBe(0);
    expect(game.playerTwo.state.deck).toHaveLength(20);
  });
  it("preserves an ability target across JSON serialization", () => {
    const game = setup(
      { board: [{ cardId: "ogn-017-298" }] },
      { hand: [fast], board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    game.playerOne.activate(game.id("p1", "ogn-017-298"), 0, { targets: [[game.id("p2", unit)]] });
    start(game, fast, [[game.state.chain[0].id]], "p2");
    let state = JSON.parse(JSON.stringify(game.state));
    for (let i = 0; i < 2; i++) {
      const result = applyAction(state, state.priority, { type: "pass" });
      expect(result.ok).toBe(true);
      if (!result.ok) return;
      state = result.state;
    }
    game.settle({ triggerOrder: "listed" });
    expect(JSON.parse(JSON.stringify(state))).toEqual(JSON.parse(JSON.stringify(game.state)));
  });
});
describe("Riposte", () => {
  it("uses printed Energy cost and expires the Might at turn end", () => {
    const game = setup({ hand: [punch] }, { hand: [riposte], board: [{ cardId: unit }] });
    const target = game.id("p2", unit),
      cost = getGameplayCard(punch).cost.energy;
    start(game, punch, [[target]]);
    cast(game, riposte, [[target], [game.id("p1", punch)]], "p2");
    expect(game.might(target)).toBe(4 + cost);
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    expect(game.might(target)).toBe(4);
  });
  it("may counter its controller's own spell", () => {
    const game = setup({ hand: [punch, riposte], board: [{ cardId: unit }] });
    const target = game.id("p1", unit);
    start(game, punch, [[target]]);
    cast(game, riposte, [[target], [game.id("p1", punch)]]);
    expect(game.might(target)).toBe(4 + getGameplayCard(punch).cost.energy);
    expect(game.playerOne.state.played).toBe(1);
  });
  it("still counters if its friendly unit leaves, but cannot gain Might from an absent spell", () => {
    const game = setup(
      { hand: [punch] },
      { hand: [riposte, "ogn-104-298"], board: [{ cardId: unit }] },
    );
    const target = game.id("p2", unit);
    start(game, punch, [[target]]);
    start(game, riposte, [[target], [game.id("p1", punch)]], "p2");
    cast(game, "ogn-104-298", [[target]], "p2");
    expect(game.playerOne.state.played).toBe(0);
    const absent = setup(
      { hand: [punch, "ogn-064-298"] },
      { hand: [riposte], board: [{ cardId: unit }] },
    );
    const survivor = absent.id("p2", unit);
    start(absent, punch, [[survivor]]);
    const spell = absent.id("p1", punch);
    start(absent, riposte, [[survivor], [spell]], "p2");
    cast(absent, "ogn-064-298", [[spell]]);
    expect(absent.might(survivor)).toBe(4);
  });
});
describe("Downwell", () => {
  it("returns every unit and gear to its owner, clears attachments and statuses, and removes tokens", () => {
    const game = setup(
      {
        hand: [downwell],
        board: [
          { cardId: unit, location: "battlefield:0", buff: 1, damage: 1 },
          { cardId: blade, owner: "p2" },
          { cardId: "sfd-t03" },
          { cardId: "token:sand-soldier" },
        ],
      },
      {
        board: [{ cardId: big, location: "battlefield:1" }, { cardId: "ogn-098-298" }],
        legend: "ogn-267-298",
      },
    );
    const bearer = game.id("p1", unit),
      gear = game.id("p1", blade);
    game.playerOne.energy(1);
    game.playerOne.power(runes.body);
    game.playerOne.activate(gear, 0, { targets: [[bearer]] });
    game.settle({ triggerOrder: "listed" });
    const unitsAndGear = Object.values(game.state.cards)
      .filter(
        (c) => c.zone === "board" && hasAnyCardKind(getGameplayCard(c.cardId), ["unit", "gear"]),
      )
      .map((c) => c.id);
    const runeCount = Object.values(game.state.cards).filter(
      (c) => c.zone === "board" && getGameplayCard(c.cardId).kind === "rune",
    ).length;
    cast(game, downwell);
    for (const id of unitsAndGear) {
      const c = game.card(id);
      expect(c.zone).toBe(getGameplayCard(c.cardId).token ? "removed" : "hand");
      expect(c.attachedTo).toBeUndefined();
      expect(c.buff).toBe(0);
      expect(c.damage).toBe(0);
    }
    expect(game.playerTwo.state.hand).toContain(gear);
    expect(
      Object.values(game.state.cards).filter(
        (c) => c.zone === "board" && getGameplayCard(c.cardId).kind === "rune",
      ),
    ).toHaveLength(runeCount - 2);
    expect(game.card(game.id("p2", "ogn-267-298")).zone).toBe("legend");
  });
});
