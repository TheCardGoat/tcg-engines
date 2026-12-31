import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction, might, suggestedActions } from "./index.ts";
import type { PlayerFixture, PlayerId } from "./index.ts";

const strike = "ven-034-166",
  guard = "ogn-219-298",
  small = "ogn-044-298",
  big = "ogn-088-298",
  discipline = "ogn-058-298",
  retreat = "ogn-104-298",
  wall = "ogn-064-298",
  hunker = "rad-034-167",
  portal = "sfd-078-221";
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
    Object.values(runes).flatMap((cardId) => Array.from({ length: 8 }, () => ({ cardId })));
  return new RiftboundTestEngine(
    {
      p1: {
        hand: [strike],
        ...p1,
        board: [
          ...resources(),
          { cardId: small, location: "battlefield:0" },
          { cardId: guard },
          ...(p1.board ?? []),
        ],
      },
      p2: { ...p2, board: [...resources(), { cardId: guard }, ...(p2.board ?? [])] },
    },
    ["ogn-297-298", "ogn-297-298"],
  );
}
function fund(game: RiftboundTestEngine, player: PlayerId, cardId: string, times = 1) {
  const cost = getGameplayCard(cardId).cost;
  game.energy(player, cost.energy * times);
  if (cost.power) game.power(player, runes[cost.domains[0]], cost.power * times);
}
function start(
  game: RiftboundTestEngine,
  cardId: string,
  targets: string[][],
  player: PlayerId = "p1",
) {
  if (game.state.priority !== player) game.pass();
  fund(game, player, cardId);
  const card = game.id(player, cardId, "hand");
  game.act(player, { type: "play", card, targets });
  return card;
}
function unit(game: RiftboundTestEngine) {
  return game.id("p1", guard, "board");
}
function power(game: RiftboundTestEngine, id: string) {
  return might(game.state, game.state.cards[id]);
}
function targets(game: RiftboundTestEngine) {
  return [["battlefield:0"], [unit(game)]];
}
function hide(game: RiftboundTestEngine) {
  const card = game.id("p1", strike, "hand");
  game.power("p1", runes.calm);
  game.act("p1", { type: "hide", card, location: "battlefield:0" });
  game.act("p1", { type: "endTurn" });
  game.act("p2", { type: "endTurn" });
  return card;
}
function grantRepeat(game: RiftboundTestEngine) {
  game.power("p1", runes.mind);
  game.act("p1", { type: "activate", card: game.id("p1", portal, "board"), ability: 0 });
  game.resolveChain();
}

// Vendetta erratum corrects Reaction's reminder. Core 811.1.d.2–4 governs each
// Hidden target separately; 359.3.e.14 distinguishes negated moves from mistargets.
// https://playriftbound.com/en-us/news/announcements/vendetta-errata-updates/
describe("Resonating Strike's linked locations", () => {
  it("moves a ready base unit and gives it +2 Might through the current turn", () => {
    const game = setup(),
      id = unit(game);
    start(game, strike, targets(game));
    expect(game.state.cards[id].location).toBe("p1:base");
    expect(power(game, id)).toBe(4);
    game.resolveChain();
    expect(game.state.cards[id]).toMatchObject({ location: "battlefield:0", ready: true });
    expect(power(game, id)).toBe(6);
    game.act("p1", { type: "endTurn" });
    expect(power(game, id)).toBe(4);
  });
  it("moves between battlefields without Ganking and preserves exhaustion", () => {
    const game = setup({ board: [{ cardId: big, location: "battlefield:1", ready: false }] });
    const id = game.id("p1", big, "board");
    start(game, strike, [["battlefield:0"], [id]]);
    game.resolveChain();
    expect(game.state.cards[id]).toMatchObject({ location: "battlefield:0", ready: false });
    expect(power(game, id)).toBe(10);
  });
  it("plays on the opponent's closed chain outside any showdown and resolves first", () => {
    const game = setup({}, { hand: [discipline] });
    game.act("p1", { type: "endTurn" });
    const enemy = game.id("p2", guard, "board");
    start(game, discipline, [[enemy]], "p2");
    start(game, strike, targets(game));
    expect(game.state.showdown).toBeUndefined();
    expect(game.state.chain).toHaveLength(2);
    game.pass();
    game.pass();
    expect(power(game, unit(game))).toBe(6);
    expect(power(game, enemy)).toBe(4);
    expect(game.state.chain).toHaveLength(1);
    game.resolveChain();
    expect(power(game, enemy)).toBe(6);
  });
  it("rejects an uncontrolled or enemy battlefield and a unit at the chosen location", () => {
    const game = setup({}, { board: [{ cardId: big, location: "battlefield:1" }] });
    fund(game, "p1", strike);
    const card = game.id("p1", strike, "hand"),
      before = game.state;
    for (const chosen of [
      [["battlefield:1"], [unit(game)]],
      [["p1:base"], [unit(game)]],
      [["battlefield:0"], [game.id("p1", small, "board")]],
      [["battlefield:0"], [game.id("p2", guard, "board")]],
      [["battlefield:0"], [game.id("p1", runes.calm, "board")]],
      [[], [unit(game)]],
      [["battlefield:0"], []],
    ])
      expect(game.attempt("p1", { type: "play", card, targets: chosen }).ok).toBe(false);
    expect(game.state).toEqual(before);
    const neutral = setup();
    fund(neutral, "p1", strike);
    expect(
      neutral.attempt("p1", {
        type: "play",
        card: neutral.id("p1", strike, "hand"),
        targets: [["battlefield:1"], [unit(neutral)]],
      }).ok,
    ).toBe(false);
  });
  it("suggests only controlled battlefields paired with friendly units at different locations", () => {
    const game = setup({ board: [{ cardId: big, location: "battlefield:1" }] });
    fund(game, "p1", strike);
    const card = game.id("p1", strike, "hand");
    const plays = [...suggestedActions(game.state, "p1")].filter(
      (a) => a.type === "play" && a.card === card,
    );
    expect(plays).toHaveLength(4);
    for (const action of plays) {
      if (action.type !== "play") throw new Error("Expected play");
      const [field, chosen] = action.targets!;
      expect(game.state.cards[chosen[0]].location).not.toBe(field[0]);
      expect(game.attempt("p1", action).ok).toBe(true);
    }
  });
  it("still grants the Might when Hunker Down negates the move", () => {
    const game = setup({ hand: [strike, hunker] }),
      id = unit(game);
    start(game, strike, targets(game));
    start(game, hunker, [[id]]);
    game.resolveChain();
    expect(game.state.cards[id]).toMatchObject({
      location: "p1:base",
      cannotMoveBy: expect.arrayContaining(["p1", "p2"]),
    });
    expect(power(game, id)).toBe(6);
  });
  it("does not move or buff a unit that leaves the board in response", () => {
    const game = setup({ hand: [strike, retreat] }),
      id = unit(game);
    start(game, strike, targets(game));
    start(game, retreat, [[id]]);
    game.resolveChain();
    expect(game.state.cards[id].zone).toBe("hand");
    expect(game.state.cards[id].modifiers).toEqual([]);
  });
  it("retains the chosen battlefield's control while the last holder leaves on the closed chain", () => {
    const game = setup({ hand: [strike, retreat] }),
      id = unit(game);
    start(game, strike, targets(game));
    const holder = game.id("p1", small, "board");
    start(game, retreat, [[holder]]);
    game.pass();
    game.pass();
    expect(game.state.cards[holder].zone).toBe("hand");
    expect(game.state.battlefields[0].controller).toBe("p1");
    expect(game.state.cards[id].location).toBe("p1:base");
    game.resolveChain();
    expect(game.state.cards[id].location).toBe("battlefield:0");
    expect(power(game, id)).toBe(6);
  });
  it("mistargets when a response has already moved the unit to its chosen destination", () => {
    const game = setup({ hand: [strike, strike] }),
      id = unit(game);
    start(game, strike, targets(game));
    start(game, strike, targets(game));
    game.resolveChain();
    expect(game.state.cards[id].location).toBe("battlefield:0");
    expect(power(game, id)).toBe(6);
    expect(game.state.events.filter((e) => e.type === "moved" && e.card === id)).toHaveLength(1);
  });
  it("uses the unit's new location when a response moved it somewhere else", () => {
    const game = setup({
        hand: [strike, strike],
        board: [{ cardId: big, location: "battlefield:1" }],
      }),
      id = unit(game);
    start(game, strike, targets(game));
    start(game, strike, [["battlefield:1"], [id]]);
    game.resolveChain();
    expect(game.state.cards[id].location).toBe("battlefield:0");
    expect(power(game, id)).toBe(8);
  });
  it("a countered Strike neither moves nor buffs", () => {
    const game = setup({}, { hand: [wall] }),
      id = unit(game);
    const card = start(game, strike, targets(game));
    start(game, wall, [[card]], "p2");
    game.resolveChain();
    expect(game.state.cards[card].zone).toBe("trash");
    expect(game.state.cards[id].location).toBe("p1:base");
    expect(power(game, id)).toBe(4);
  });
  it.each(["base", "otherBattlefield"])(
    "Hidden may bring a unit from %s to its own battlefield",
    (origin) => {
      const game = setup({ board: [{ cardId: big, location: "battlefield:1" }] });
      const card = hide(game),
        id = origin === "base" ? unit(game) : game.id("p1", big, "board");
      const before = power(game, id);
      game.act("p1", { type: "play", card, targets: [["battlefield:0"], [id]] });
      game.resolveChain();
      expect(game.state.cards[id].location).toBe("battlefield:0");
      expect(power(game, id)).toBe(before + 2);
      expect(game.state.players.p1.energy).toBe(0);
    },
  );
  it("Hidden may choose another battlefield, but then its unit must be at the Hidden origin", () => {
    const game = setup({ board: [{ cardId: big, location: "battlefield:1" }] });
    const card = hide(game),
      id = game.id("p1", small, "board");
    const action = { type: "play" as const, card, targets: [["battlefield:1"], [id]] };
    expect([...suggestedActions(game.state, "p1")]).toContainEqual(expect.objectContaining(action));
    const invalid = { ...action, targets: [["battlefield:1"], [unit(game)]] };
    expect(game.attempt("p1", invalid).ok).toBe(false);
    expect([...suggestedActions(game.state, "p1")]).not.toContainEqual(
      expect.objectContaining(invalid),
    );
    game.act("p1", action);
    game.resolveChain();
    expect(game.state.cards[id].location).toBe("battlefield:1");
    expect(power(game, id)).toBe(4);
  });
  it("cannot play from Hidden on the turn it was hidden", () => {
    const game = setup(),
      card = game.id("p1", strike, "hand");
    game.power("p1", runes.calm);
    game.act("p1", { type: "hide", card, location: "battlefield:0" });
    expect(game.attempt("p1", { type: "play", card, targets: targets(game) }).ok).toBe(false);
  });
  it("Repeat keeps each battlefield/unit relationship and remembered unit separate", () => {
    const game = setup({ board: [{ cardId: portal }, { cardId: big, location: "battlefield:1" }] });
    grantRepeat(game);
    fund(game, "p1", strike, 2);
    const id = unit(game),
      other = game.id("p1", small, "board"),
      card = game.id("p1", strike, "hand");
    const chosen = [["battlefield:0"], [id], ["battlefield:1"], [other]];
    const action = { type: "play" as const, card, targets: chosen, repeat: [0] };
    expect(
      game.attempt("p1", {
        ...action,
        targets: [["battlefield:0"], [id], ["battlefield:1"], [game.id("p1", big, "board")]],
      }).ok,
    ).toBe(false);
    expect([...suggestedActions(game.state, "p1")]).toContainEqual(expect.objectContaining(action));
    game.act("p1", action);
    game.resolveChain();
    expect(game.state.cards[id].location).toBe("battlefield:0");
    expect(game.state.cards[other].location).toBe("battlefield:1");
    expect(power(game, id)).toBe(6);
    expect(power(game, other)).toBe(4);
  });
  it("Repeat on the same unit and destination gives the bonus only on the first valid execution", () => {
    const game = setup({ board: [{ cardId: portal }] });
    grantRepeat(game);
    fund(game, "p1", strike, 2);
    game.act("p1", {
      type: "play",
      card: game.id("p1", strike, "hand"),
      targets: [...targets(game), ...targets(game)],
      repeat: [0],
    });
    game.resolveChain();
    expect(power(game, unit(game))).toBe(6);
  });
  it("resumes resolution with linked target identities after JSON serialization", () => {
    const game = setup();
    start(game, strike, targets(game));
    game.pass();
    const saved = JSON.parse(JSON.stringify(game.state));
    const result = applyAction(saved, saved.priority, { type: "pass" });
    expect(result.ok).toBe(true);
    game.pass();
    if (result.ok)
      expect(JSON.parse(JSON.stringify(result.state))).toEqual(
        JSON.parse(JSON.stringify(game.state)),
      );
    expect(power(game, unit(game))).toBe(6);
  });
  it.each([false, true])(
    "applied movement cost pay=%s preserves the linked bonus and resumes from JSON",
    (pay) => {
      const game = setup({}, { board: [{ cardId: "rad-062-167", location: "battlefield:0" }] });
      const id = unit(game);
      start(game, strike, targets(game));
      game.resolveChain();
      expect(game.state.prompt).toMatchObject({ type: "effectPayment", player: "p1" });
      expect(power(game, id)).toBe(4);
      if (pay) {
        game.energy("p1", 1);
        game.power("p1", runes.calm);
      }
      const saved = JSON.parse(JSON.stringify(game.state));
      const action = { type: "payEffect" as const, pay };
      const resumed = applyAction(saved, "p1", action);
      expect(resumed.ok).toBe(true);
      game.act("p1", action);
      if (resumed.ok)
        expect(JSON.parse(JSON.stringify(resumed.state))).toEqual(
          JSON.parse(JSON.stringify(game.state)),
        );
      game.resolveChain();
      expect(game.state.cards[id].location).toBe(pay ? "battlefield:0" : "p1:base");
      expect(power(game, id)).toBe(6);
    },
  );
  it.each([false, true])(
    "a stolen Strike with rechoice=%s uses its new controller's legal targets",
    (rechoose) => {
      const rebuttal = "ven-152-166";
      const game = setup(
        {},
        { hand: [rebuttal], board: [{ cardId: big, location: "battlefield:1" }] },
      );
      const id = unit(game),
        enemy = game.id("p2", guard, "board");
      const card = start(game, strike, targets(game));
      start(game, rebuttal, [[card]], "p2");
      game.pass();
      game.pass();
      expect(game.state.prompt?.type).toBe("effectPayment");
      game.power("p2", runes.order);
      game.act("p2", { type: "payEffect", pay: true });
      expect(game.state.prompt?.type).toBe("spellChoices");
      if (rechoose) {
        expect(
          game.attempt("p2", { type: "remakeChoices", targets: [["battlefield:0"], [enemy]] }).ok,
        ).toBe(false);
        expect(
          game.attempt("p2", {
            type: "remakeChoices",
            targets: [["battlefield:1"], [game.id("p2", big, "board")]],
          }).ok,
        ).toBe(false);
        game.act("p2", { type: "remakeChoices", targets: [["battlefield:1"], [enemy]] });
      } else game.act("p2", { type: "keepChoices" });
      game.resolveChain();
      expect(game.state.cards[id].location).toBe("p1:base");
      expect(power(game, id)).toBe(4);
      expect(game.state.cards[enemy].location).toBe(rechoose ? "battlefield:1" : "p2:base");
      expect(power(game, enemy)).toBe(rechoose ? 6 : 4);
    },
  );
});
