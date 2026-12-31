import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction, might, projectGame, suggestedActions } from "./index.ts";
import type { Action, PlayerFixture, PlayerId } from "./index.ts";
const heron = "ven-044-166",
  discipline = "ogn-058-298",
  guard = "ogn-219-298",
  big = "ogn-088-298",
  mask = "ogn-060-298",
  wall = "ogn-064-298",
  help = "sfd-111-221",
  fizz = "sfd-140-221",
  seeker = "ogn-024-298",
  retreat = "ogn-104-298";
const runes = {
  fury: "ogn-007-298",
  calm: "ogn-042-298",
  mind: "ogn-089-298",
  body: "ogn-126-298",
  chaos: "ogn-166-298",
  order: "ogn-214-298",
};
function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}, atBattlefield = true) {
  const resources = () =>
    Object.values(runes).flatMap((cardId) => Array.from({ length: 12 }, () => ({ cardId })));
  return new RiftboundTestEngine(
    {
      p1: {
        ...p1,
        board: [
          ...resources(),
          { cardId: heron, location: atBattlefield ? "battlefield:0" : "p1:base" },
          { cardId: guard },
          ...(p1.board ?? []),
        ],
      },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    ["ogn-297-298", "ogn-297-298"],
  );
}
function settle(game: RiftboundTestEngine) {
  for (let i = 0; i < 100; i++) {
    const s = game.state;
    if (s.prompt?.type === "orderTriggers")
      game.act(s.prompt.player, { type: "orderTriggers", ids: s.prompt.ids });
    else if (s.prompt || (!s.chain.length && !s.showdown)) return;
    else game.pass();
  }
  throw new Error("Unsettled chain");
}
function fund(
  game: RiftboundTestEngine,
  player: PlayerId,
  id: string,
  energyDiscount = 0,
  powerDiscount = 0,
) {
  const cost = getGameplayCard(id).cost;
  game.energy(player, Math.max(0, cost.energy - energyDiscount));
  if (cost.power > powerDiscount)
    game.power(player, runes[cost.domains[0]], cost.power - powerDiscount);
}
function start(game: RiftboundTestEngine, player: PlayerId, id: string, targets: string[][] = []) {
  if (game.state.priority !== player) game.pass();
  fund(game, player, id);
  const card = game.id(player, id, "hand");
  game.act(player, { type: "play", card, targets });
  return card;
}
function top(game: RiftboundTestEngine) {
  game.pass();
  game.pass();
}
function prime(game: RiftboundTestEngine) {
  start(game, "p1", discipline, [[game.id("p1", guard, "board")]]);
  top(game);
  expect(game.state.players.p1.nextCardDiscounts ?? []).toEqual([]);
  expect(game.state.chain.some((item) => item.source.cardId === heron)).toBe(true);
  settle(game);
  expect(game.state.players.p1.nextCardDiscounts).toEqual([
    expect.objectContaining({ energy: 2, power: 2 }),
  ]);
}
// Official Vendetta erratum and FAQ #25: next card added to the chain after resolution.
// https://playriftbound.com/en-us/news/announcements/vendetta-errata-updates/
// https://playriftbound.com/en-us/news/rules-and-releases/vendetta-rules-faq-and-clarifications/
describe("Astral Heron's next queued card discount", () => {
  it.each(["ogn-059-298", "sfd-059-221"])(
    "discounts both resources of the next permanent %s exactly once",
    (cardId) => {
      const game = setup({ hand: [discipline, cardId, cardId] });
      prime(game);
      fund(game, "p1", cardId, 2, 2);
      const first = game.id("p1", cardId, "hand");
      game.act("p1", { type: "play", card: first });
      expect(game.state.cards[first].zone).toBe("board");
      expect(game.state.players.p1.energy).toBe(0);
      expect(game.state.players.p1.nextCardDiscounts).toEqual([]);
      settle(game);
      const second = game.id("p1", cardId, "hand");
      fund(game, "p1", cardId, 2, 2);
      expect(game.attempt("p1", { type: "play", card: second }).ok).toBe(false);
    },
  );
  it("discounts a Reaction spell's Energy and Power before that spell resolves", () => {
    const game = setup({ hand: [discipline, discipline, wall] }, { hand: [discipline] });
    const target = game.id("p1", guard, "board");
    start(game, "p1", discipline, [[target]]);
    start(game, "p1", discipline, [[target]]);
    top(game);
    top(game);
    const spell = start(game, "p2", discipline, [[game.id("p1", guard, "board")]]);
    game.pass();
    game.energy("p1", 1);
    const counter = game.id("p1", wall, "hand");
    game.act("p1", { type: "play", card: counter, targets: [[spell]] });
    expect(game.state.cards[counter].zone).toBe("chain");
    expect(game.state.players.p1.nextCardDiscounts).toEqual([]);
    settle(game);
    expect(might(game.state, game.state.cards[game.id("p1", guard, "board")])).toBe(8);
  });
  it("does not trigger until the first spell resolves and a countered spell is not that first card", () => {
    const game = setup({ hand: [discipline, discipline] }, { hand: [wall] });
    const target = game.id("p1", guard, "board"),
      first = start(game, "p1", discipline, [[target]]);
    expect(game.state.chain.filter((item) => item.source.cardId === heron)).toHaveLength(0);
    start(game, "p2", wall, [[first]]);
    settle(game);
    expect(game.state.players.p1.played).toBe(0);
    expect(game.state.players.p1.nextCardDiscounts ?? []).toEqual([]);
    prime(game);
  });
  it("does not discount a response played before the Heron ability resolves", () => {
    const game = setup({ hand: [discipline, discipline, big] });
    const target = game.id("p1", guard, "board");
    start(game, "p1", discipline, [[target]]);
    top(game);
    const response = game.id("p1", discipline, "hand");
    expect(game.attempt("p1", { type: "play", card: response, targets: [[target]] }).ok).toBe(
      false,
    );
    start(game, "p1", discipline, [[target]]);
    top(game);
    expect(game.state.players.p1.nextCardDiscounts ?? []).toEqual([]);
    settle(game);
    expect(game.state.players.p1.nextCardDiscounts).toHaveLength(1);
    fund(game, "p1", big, 2, 2);
    game.act("p1", { type: "play", card: game.id("p1", big, "hand") });
  });
  it("keeps the discount when an older unresolved spell resolves after the ability", () => {
    const game = setup({ hand: [discipline, discipline, big] });
    const target = game.id("p1", guard, "board");
    const older = start(game, "p1", discipline, [[target]]);
    start(game, "p1", discipline, [[target]]);
    top(game);
    top(game);
    expect(game.state.cards[older].zone).toBe("chain");
    expect(game.state.players.p1.nextCardDiscounts).toHaveLength(1);
    settle(game);
    expect(game.state.players.p1.nextCardDiscounts).toHaveLength(1);
    fund(game, "p1", big, 2, 2);
    game.act("p1", { type: "play", card: game.id("p1", big, "hand") });
  });
  it("does not grant the discount to Here to Help's already queued unit", () => {
    const game = setup({ hand: [help, big, mask] });
    start(game, "p1", help);
    settle(game);
    const unit = game.id("p1", big, "hand");
    game.act("p1", { type: "chooseCards", cards: [unit] });
    expect(game.state.prompt?.type).toBe("finalizePlay");
    expect(game.state.players.p1.played).toBe(1);
    expect(game.state.players.p1.nextCardDiscounts ?? []).toEqual([]);
    fund(game, "p1", big, 5, 2);
    const play: Action = { type: "play", card: unit, location: "battlefield:0" };
    expect(game.attempt("p1", play).ok).toBe(false);
    game.energy("p1", 2);
    game.power("p1", runes.mind, getGameplayCard(big).cost.power);
    game.act("p1", play);
    settle(game);
    expect(game.state.players.p1.nextCardDiscounts).toHaveLength(1);
    fund(game, "p1", mask, 2, 2);
    game.act("p1", { type: "play", card: game.id("p1", mask, "hand") });
  });
  it("discounts Fizz's later queued spell while retaining the instruction to recycle it", () => {
    const game = setup(
      { hand: [fizz], trash: [seeker] },
      { board: [{ cardId: big, location: "battlefield:1" }] },
    );
    start(game, "p1", fizz);
    const state = game.state;
    expect(state.prompt?.type).toBe("orderTriggers");
    if (state.prompt?.type !== "orderTriggers") throw new Error("Missing simultaneous triggers");
    const heronTrigger = state.triggers.find((trigger) => trigger.source.cardId === heron)!;
    const fizzTrigger = state.triggers.find((trigger) => trigger.source.cardId === fizz)!;
    game.act("p1", { type: "orderTriggers", ids: [fizzTrigger.id, heronTrigger.id] });
    expect(game.state.prompt?.type).toBe("targets");
    const spell = game.id("p1", seeker, "trash");
    game.act("p1", { type: "chooseTargets", targets: [[spell]] });
    top(game);
    expect(game.state.players.p1.nextCardDiscounts).toHaveLength(1);
    settle(game);
    expect(game.state.prompt?.type).toBe("finalizePlay");
    const action: Action = { type: "play", card: spell, targets: [[game.id("p2", big, "board")]] };
    expect([...suggestedActions(game.state, "p1")]).toContainEqual(expect.objectContaining(action));
    const before = game.state;
    const restored = applyAction(JSON.parse(JSON.stringify(before)), "p1", action);
    game.act("p1", action);
    expect(JSON.parse(JSON.stringify(restored))).toEqual(
      JSON.parse(JSON.stringify({ ok: true, state: game.state })),
    );
    expect(game.state.players.p1.nextCardDiscounts).toEqual([]);
    settle(game);
    expect(game.state.cards[spell].zone).toBe("deck");
    expect(game.state.cards[game.id("p2", big, "board")].damage).toBe(4);
  });
  it("ignores the first card while Heron is at base and does not trigger belatedly", () => {
    const game = setup({ hand: [discipline, discipline] }, {}, false);
    start(game, "p1", discipline, [[game.id("p1", guard, "board")]]);
    settle(game);
    game.act("p1", {
      type: "move",
      cards: [game.id("p1", heron, "board")],
      destination: "battlefield:0",
    });
    settle(game);
    start(game, "p1", discipline, [[game.id("p1", guard, "board")]]);
    settle(game);
    expect(game.state.players.p1.nextCardDiscounts ?? []).toEqual([]);
  });
  it("the triggered ability survives Heron leaving the battlefield before resolution", () => {
    const game = setup({ hand: [discipline, big, retreat] });
    start(game, "p1", discipline, [[game.id("p1", guard, "board")]]);
    top(game);
    const bird = game.id("p1", heron, "board");
    start(game, "p1", retreat, [[bird]]);
    settle(game);
    expect(game.state.cards[bird].zone).toBe("hand");
    expect(game.state.players.p1.nextCardDiscounts).toHaveLength(1);
    fund(game, "p1", big, 2, 2);
    game.act("p1", { type: "play", card: game.id("p1", big, "hand") });
  });
  it("stacks two Herons on the same next card and consumes both reductions", () => {
    const game = setup({
      hand: [discipline, big],
      board: [{ cardId: heron, location: "battlefield:0" }],
    });
    start(game, "p1", discipline, [[game.id("p1", guard, "board")]]);
    settle(game);
    expect(game.state.players.p1.nextCardDiscounts).toHaveLength(2);
    fund(game, "p1", big, 4, 4);
    game.act("p1", { type: "play", card: game.id("p1", big, "hand") });
    expect(game.state.players.p1.nextCardDiscounts).toEqual([]);
    expect(game.state.players.p1.energy).toBe(0);
  });
  it("failed finalization rolls back without spending the discount", () => {
    const game = setup({ hand: [discipline, big] });
    prime(game);
    const action: Action = { type: "play", card: game.id("p1", big, "hand") };
    const before = game.state;
    expect(game.attempt("p1", action)).toMatchObject({ ok: false, state: before });
    fund(game, "p1", big, 2, 2);
    game.act("p1", action);
    expect(game.state.players.p1.nextCardDiscounts).toEqual([]);
  });
  it("discounts Repeat's total Energy cost without creating another Heron trigger", () => {
    const feral = "sfd-034-221";
    const game = setup({ hand: [discipline, feral] });
    prime(game);
    const target = game.id("p1", guard, "board");
    game.energy("p1", 2);
    game.act("p1", {
      type: "play",
      card: game.id("p1", feral, "hand"),
      repeat: [0],
      targets: [[target], [target]],
    });
    expect(game.state.players.p1.energy).toBe(0);
    settle(game);
    expect(might(game.state, game.state.cards[target])).toBe(10);
    expect(game.state.players.p1.played).toBe(2);
    expect(game.state.players.p1.nextCardDiscounts).toEqual([]);
  });
  it("Power left after the printed cost reduces Deflect, while any remainder still must be paid", () => {
    const protectedUnit = "sfd-120-221";
    const game = setup(
      { hand: [discipline, seeker] },
      { board: [{ cardId: protectedUnit, location: "battlefield:1" }] },
    );
    prime(game);
    fund(game, "p1", seeker, 2, 2);
    const target = game.id("p2", protectedUnit, "board"),
      spell = game.id("p1", seeker, "hand");
    const action: Action = { type: "play", card: spell, targets: [[target]] };
    expect(game.attempt("p1", action).ok).toBe(false);
    game.power("p1", runes.order);
    game.act("p1", action);
    expect(game.state.players.p1.power.order ?? 0).toBe(0);
    expect(game.state.players.p1.nextCardDiscounts).toEqual([]);
    settle(game);
    expect(game.state.cards[target].damage).toBe(4);
  });
  it.each([false, true])(
    "token plays neither trigger nor consume Heron: discount already active=%s",
    (active) => {
      const marshal = "sfd-179-221";
      const game = setup({ hand: [discipline, mask], board: [{ cardId: marshal }] });
      if (active) prime(game);
      const before = game.state.players.p1.nextCardDiscounts ?? [];
      game.act("p1", {
        type: "move",
        cards: [game.id("p1", marshal, "board")],
        destination: "battlefield:1",
      });
      settle(game);
      expect(
        Object.values(game.state.cards).filter(
          (card) => card.cardId === "ogn-271-298" && card.zone === "board",
        ),
      ).toHaveLength(3);
      expect(game.state.players.p1.played).toBe(active ? 1 : 0);
      expect(game.state.players.p1.nextCardDiscounts ?? []).toEqual(before);
      if (!active) prime(game);
      game.act("p1", { type: "play", card: game.id("p1", mask, "hand") });
      expect(game.state.players.p1.nextCardDiscounts).toEqual([]);
    },
  );
  it("triggers for its controller's first card on the opponent's turn", () => {
    const game = setup({ hand: [discipline, discipline] }, { hand: [discipline] });
    game.act("p1", { type: "endTurn" });
    settle(game);
    const target = game.id("p1", guard, "board");
    start(game, "p2", discipline, [[target]]);
    start(game, "p1", discipline, [[target]]);
    top(game);
    top(game);
    expect(game.state.turnPlayer).toBe("p2");
    expect(game.state.players.p1.nextCardDiscounts).toHaveLength(1);
    if (game.state.priority !== "p1") game.pass();
    game.act("p1", { type: "play", card: game.id("p1", discipline, "hand"), targets: [[target]] });
    settle(game);
    expect(game.state.players.p1.played).toBe(2);
    expect(game.state.players.p1.nextCardDiscounts).toEqual([]);
    expect(might(game.state, game.state.cards[target])).toBe(10);
  });
  it("Heron played as the first card at a controlled battlefield triggers from its own entry", () => {
    const game = setup(
      { hand: [heron, mask], board: [{ cardId: guard, location: "battlefield:0" }] },
      {},
      false,
    );
    fund(game, "p1", heron);
    const bird = game.id("p1", heron, "hand");
    game.act("p1", { type: "play", card: bird, location: "battlefield:0" });
    expect(game.state.players.p1.energy).toBe(0);
    expect(game.state.chain.filter((item) => item.source.cardId === heron)).toHaveLength(1);
    settle(game);
    game.act("p1", { type: "play", card: game.id("p1", mask, "hand") });
    expect(game.state.players.p1.nextCardDiscounts).toEqual([]);
  });
  it("Heron's ability chooses no unit and cannot be countered with Not So Fast", () => {
    const fast = "sfd-045-221";
    const game = setup({ hand: [discipline, discipline] }, { hand: [fast] });
    const target = game.id("p1", guard, "board");
    start(game, "p1", discipline, [[target]]);
    top(game);
    const trigger = game.state.chain.find((item) => item.source.cardId === heron)!;
    if (game.state.priority !== "p2") game.pass();
    fund(game, "p2", fast);
    const before = game.state;
    expect(
      game.attempt("p2", {
        type: "play",
        card: game.id("p2", fast, "hand"),
        targets: [[trigger.id]],
      }),
    ).toMatchObject({ ok: false, state: before });
    settle(game);
    expect(game.state.players.p1.nextCardDiscounts).toHaveLength(1);
    game.act("p1", { type: "play", card: game.id("p1", discipline, "hand"), targets: [[target]] });
    settle(game);
    expect(game.state.players.p1.nextCardDiscounts).toEqual([]);
  });
  it("cancelling an impossible pending play preserves the unused discount for the next card", () => {
    const recall = "sfd-135-221";
    const game = setup({ hand: [fizz, mask], trash: [recall] });
    start(game, "p1", fizz);
    const state = game.state;
    expect(state.prompt?.type).toBe("orderTriggers");
    const heronTrigger = state.triggers.find((trigger) => trigger.source.cardId === heron)!;
    const fizzTrigger = state.triggers.find((trigger) => trigger.source.cardId === fizz)!;
    game.act("p1", { type: "orderTriggers", ids: [fizzTrigger.id, heronTrigger.id] });
    const spell = game.id("p1", recall, "trash");
    game.act("p1", { type: "chooseTargets", targets: [[spell]] });
    settle(game);
    expect(game.state.prompt?.type).toBe("finalizePlay");
    expect(game.state.players.p1.nextCardDiscounts).toHaveLength(1);
    game.act("p1", { type: "cancelPlay" });
    settle(game);
    expect(game.state.cards[spell].zone).toBe("trash");
    expect(game.state.players.p1.nextCardDiscounts).toHaveLength(1);
    game.act("p1", { type: "play", card: game.id("p1", mask, "hand") });
    expect(game.state.players.p1.nextCardDiscounts).toEqual([]);
  });
  it("does not reduce or consume the discount when paying an activated ability", () => {
    const equipment = "sfd-059-221";
    const game = setup({ hand: [discipline, mask], board: [{ cardId: equipment }] });
    prime(game);
    const action: Action = {
      type: "activate",
      card: game.id("p1", equipment, "board"),
      ability: 0,
      targets: [[game.id("p1", guard, "board")]],
    };
    expect(game.attempt("p1", action).ok).toBe(false);
    game.energy("p1", 1);
    game.power("p1", runes.calm);
    game.act("p1", action);
    settle(game);
    expect(game.state.players.p1.nextCardDiscounts).toHaveLength(1);
    expect(game.state.players.p1.energy).toBe(0);
    expect(game.state.players.p1.power.calm ?? 0).toBe(0);
    game.act("p1", { type: "play", card: game.id("p1", mask, "hand") });
    expect(game.state.players.p1.nextCardDiscounts).toEqual([]);
  });
  it("still requires the next card's non-resource sacrifice cost", () => {
    const patron = "ogn-208-298";
    const game = setup({ hand: [discipline, patron] });
    prime(game);
    fund(game, "p1", patron, 2, 2);
    const card = game.id("p1", patron, "hand"),
      victim = game.id("p1", guard, "board");
    expect(game.attempt("p1", { type: "play", card }).ok).toBe(false);
    expect(game.state.players.p1.nextCardDiscounts).toHaveLength(1);
    game.act("p1", { type: "play", card, costs: [[victim]] });
    settle(game);
    expect(game.state.cards[victim].zone).toBe("trash");
    expect(game.state.cards[card].zone).toBe("board");
    expect(game.state.players.p1.nextCardDiscounts).toEqual([]);
  });
  it("a free Hidden play consumes the discount without carrying unused resources to another card", () => {
    const trap = "unl-013-219";
    const game = setup({ hand: [discipline, trap, mask] });
    const hidden = game.id("p1", trap, "hand");
    game.power("p1", runes.calm);
    game.act("p1", { type: "hide", card: hidden, location: "battlefield:0" });
    game.act("p1", { type: "endTurn" });
    settle(game);
    game.act("p2", { type: "endTurn" });
    settle(game);
    prime(game);
    game.act("p1", { type: "play", card: hidden, targets: [[game.id("p1", heron, "board")]] });
    expect(game.state.players.p1.nextCardDiscounts).toEqual([]);
    expect(game.state.players.p1.energy).toBe(0);
    settle(game);
    expect(game.attempt("p1", { type: "play", card: game.id("p1", mask, "hand") }).ok).toBe(false);
  });
  it("countering the discounted spell does not refund its consumed discount", () => {
    const game = setup({ hand: [discipline, discipline, mask] }, { hand: [wall] });
    prime(game);
    const spell = game.id("p1", discipline, "hand"),
      target = game.id("p1", guard, "board");
    game.act("p1", { type: "play", card: spell, targets: [[target]] });
    start(game, "p2", wall, [[spell]]);
    settle(game);
    expect(game.state.cards[spell].zone).toBe("trash");
    expect(game.state.players.p1.nextCardDiscounts).toEqual([]);
    expect(game.attempt("p1", { type: "play", card: game.id("p1", mask, "hand") }).ok).toBe(false);
    expect(might(game.state, game.state.cards[target])).toBe(6);
  });
  it("unused discounts expire instead of carrying into the next turn", () => {
    const game = setup({ hand: [discipline, big] });
    prime(game);
    game.act("p1", { type: "endTurn" });
    settle(game);
    expect(game.state.players.p1.nextCardDiscounts).toEqual([]);
    expect(projectGame(game.state, "p2").players.p1.nextCardDiscounts).toEqual([]);
    game.act("p2", { type: "endTurn" });
    settle(game);
    fund(game, "p1", big, 2, 2);
    expect(game.attempt("p1", { type: "play", card: game.id("p1", big, "hand") }).ok).toBe(false);
  });
});
