import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction, might, suggestedActions } from "./index.ts";
import type { PlayerFixture, PlayerId } from "./index.ts";
// Unleashed FAQ, Control of Battlefield Abilities; current Core 190.6.c / 191.5.b.
// https://playriftbound.com/en-us/news/rules-and-releases/unleashed-rules-faq-and-clarifications/
const hall = "unl-205-219",
  guard = "ogn-219-298",
  mech = "ogn-088-298";
const consult = "ogn-083-298",
  defy = "ogn-045-298",
  flash = "ogs-011-024";
const runes = {
  fury: "ogn-007-298",
  calm: "ogn-042-298",
  mind: "ogn-089-298",
  body: "ogn-126-298",
  chaos: "ogn-166-298",
  order: "ogn-214-298",
};
function setup(p1: PlayerFixture, p2: PlayerFixture = {}, fields = [hall, "ogn-297-298"]) {
  const resources = () =>
    Object.values(runes).flatMap((cardId) => Array.from({ length: 8 }, () => ({ cardId })));
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    fields,
  );
}
function start(
  game: RiftboundTestEngine,
  cardId: string,
  player: PlayerId = "p1",
  targets: string[][] = [],
) {
  if (game.state.priority !== player) game.pass();
  const cost = getGameplayCard(cardId).cost;
  game.energy(player, cost.energy);
  if (cost.power) game.power(player, runes[cost.domains[0]], cost.power);
  game.act(player, { type: "play", card: game.id(player, cardId, "hand"), targets });
}
function settle(game: RiftboundTestEngine) {
  for (let i = 0; i < 100; i++) {
    const s = game.state;
    if (s.prompt?.type === "orderTriggers")
      game.act(s.prompt.player, { type: "orderTriggers", ids: s.prompt.ids });
    else if (s.prompt || !s.chain.length) return;
    else game.pass();
  }
  throw new Error("Unsettled chain");
}
function choose(game: RiftboundTestEngine, player: PlayerId, unit?: string) {
  expect(game.state.prompt).toMatchObject({ type: "targets", player });
  game.act(player, { type: "chooseTargets", targets: unit ? [[unit]] : [], payCost: !!unit });
}
const power = (game: RiftboundTestEngine, unit: string) =>
  might(game.state, game.state.cards[unit]);
describe("Abandoned Hall's spell-player control", () => {
  it("triggers on spell resolution, chooses a friendly unit here, and expires at turn end", () => {
    const game = setup(
      {
        hand: [consult],
        board: [
          { cardId: guard, location: "battlefield:0" },
          { cardId: guard },
          { cardId: guard, location: "battlefield:1" },
        ],
      },
      { board: [{ cardId: mech }] },
    );
    const [unit, base, elsewhere] = game.ids("p1", guard, "board");
    start(game, consult);
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.chain).toHaveLength(1);
    expect(power(game, unit)).toBe(4);
    settle(game);
    expect(game.state.cards[game.id("p1", consult)].zone).toBe("trash");
    expect(game.state.prompt).toMatchObject({ type: "targets", player: "p1" });
    const before = game.state;
    for (const target of [base, elsewhere, game.id("p2", mech), "battlefield:0"])
      expect(
        game.attempt("p1", { type: "chooseTargets", targets: [[target]], payCost: true }).ok,
      ).toBe(false);
    expect(game.state).toEqual(before);
    const action = { type: "chooseTargets" as const, targets: [[unit]], payCost: true };
    expect([...suggestedActions(game.state, "p1")]).toContainEqual(
      expect.objectContaining({ type: "chooseTargets", targets: [[unit]] }),
    );
    const restored = applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action);
    game.act("p1", action);
    expect(restored).toEqual({ ok: true, state: game.state });
    expect(game.state.chain.at(-1)).toMatchObject({
      controller: "p1",
      source: { id: "battlefield:0", cardId: hall },
    });
    expect(power(game, unit)).toBe(4);
    settle(game);
    expect(power(game, unit)).toBe(5);
    expect(power(game, base)).toBe(4);
    expect(power(game, elsewhere)).toBe(4);
    game.act("p1", { type: "endTurn" });
    expect(power(game, unit)).toBe(4);
  });
  it.each(["p1", "p2"] as const)(
    "%s controls its own trigger during combat regardless of battlefield ownership or control",
    (player) => {
      const game = setup(
        { hand: [consult], board: [{ cardId: guard }] },
        { hand: [consult], board: [{ cardId: mech, location: "battlefield:0" }] },
      );
      const attacker = game.id("p1", guard, "board"),
        defender = game.id("p2", mech);
      game.act("p1", { type: "move", cards: [attacker], destination: "battlefield:0" });
      expect(game.state.battlefields[0]).toMatchObject({
        owner: "p1",
        controller: "p2",
        contested: "p1",
      });
      const target = player === "p1" ? attacker : defender;
      const initial = power(game, target);
      start(game, consult, player);
      settle(game);
      expect(game.state.prompt).toMatchObject({ type: "targets", player });
      const opponent = player === "p1" ? "p2" : "p1";
      expect(
        game.attempt(opponent, { type: "chooseTargets", targets: [[target]], payCost: true }).ok,
      ).toBe(false);
      expect(
        game.attempt(player, {
          type: "chooseTargets",
          targets: [[player === "p1" ? defender : attacker]],
          payCost: true,
        }).ok,
      ).toBe(false);
      choose(game, player, target);
      expect(game.state.chain.at(-1)?.controller).toBe(player);
      settle(game);
      expect(power(game, target)).toBe(initial + 1);
      expect(game.state.battlefields[0].controller).toBe("p2");
    },
  );
  it("may decline with a legal target and grants no Might", () => {
    const game = setup({ hand: [consult], board: [{ cardId: guard, location: "battlefield:0" }] });
    start(game, consult);
    settle(game);
    choose(game, "p1");
    settle(game);
    expect(power(game, game.id("p1", guard, "board"))).toBe(4);
    expect(game.state.chain).toEqual([]);
    expect(game.state.prompt).toBeUndefined();
  });
  it.each([false, true])(
    "does not let a spell player choose an enemy unit when no friendly unit is here (occupied=%s)",
    (occupied) => {
      const game = setup(
        { hand: [consult], board: [{ cardId: guard }] },
        { board: occupied ? [{ cardId: mech, location: "battlefield:0" }] : [] },
      );
      start(game, consult);
      settle(game);
      if (game.state.prompt) choose(game, "p1");
      expect(game.state.chain).toEqual([]);
      expect(power(game, game.id("p1", guard, "board"))).toBe(4);
      if (occupied) expect(power(game, game.id("p2", mech))).toBe(8);
    },
  );
  it("ignores unit plays and activated abilities", () => {
    const cannon = "ogn-017-298";
    const game = setup(
      { hand: [guard], board: [{ cardId: cannon }, { cardId: guard, location: "battlefield:0" }] },
      { board: [{ cardId: mech, location: "battlefield:1" }] },
    );
    const unit = game.id("p1", guard, "board");
    start(game, guard);
    settle(game);
    expect(game.state.prompt).toBeUndefined();
    game.act("p1", {
      type: "activate",
      card: game.id("p1", cannon),
      ability: 0,
      targets: [[game.id("p2", mech)]],
    });
    settle(game);
    expect(game.state.prompt).toBeUndefined();
    expect(power(game, unit)).toBe(4);
  });
  it("a countered spell does not trigger Hall, but the opponent's resolved counter does", () => {
    const game = setup(
      { hand: [consult], board: [{ cardId: guard }] },
      { hand: [defy], board: [{ cardId: mech, location: "battlefield:0" }] },
    );
    const unit = game.id("p1", guard, "board"),
      enemy = game.id("p2", mech);
    game.act("p1", { type: "move", cards: [unit], destination: "battlefield:0" });
    start(game, consult);
    start(game, defy, "p2", [[game.id("p1", consult)]]);
    settle(game);
    choose(game, "p2", enemy);
    settle(game);
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.chain).toEqual([]);
    expect(power(game, enemy)).toBe(9);
    expect(power(game, unit)).toBe(4);
    expect(game.state.cards[game.id("p1", consult)].zone).toBe("trash");
    expect(game.state.players.p1.hand).toEqual([]); // The countered draw did not resolve.
  });
  it("each resolved spell creates its own optional trigger", () => {
    const game = setup({
      hand: [consult, consult],
      board: [{ cardId: guard, location: "battlefield:0" }],
    });
    const unit = game.id("p1", guard, "board");
    for (let n = 0; n < 2; n++) {
      start(game, consult);
      settle(game);
      choose(game, "p1", unit);
      settle(game);
    }
    expect(power(game, unit)).toBe(6);
  });
  it("two Halls trigger independently and each restricts its choice to its own battlefield", () => {
    const game = setup(
      {
        hand: [consult],
        board: [
          { cardId: guard, location: "battlefield:0" },
          { cardId: guard, location: "battlefield:1" },
        ],
      },
      {},
      [hall, hall],
    );
    start(game, consult);
    settle(game);
    const chosen: string[] = [];
    for (let i = 0; i < 2; i++) {
      const prompt = game.state.prompt;
      if (prompt?.type !== "targets") throw new Error("Expected Hall target choice");
      const location = prompt.trigger.source.location;
      const unit = game
        .ids("p1", guard, "board")
        .find((id) => game.state.cards[id].location === location)!;
      const elsewhere = game.ids("p1", guard, "board").find((id) => id !== unit)!;
      expect(
        game.attempt("p1", { type: "chooseTargets", targets: [[elsewhere]], payCost: true }).ok,
      ).toBe(false);
      choose(game, "p1", unit);
      chosen.push(unit);
      settle(game);
    }
    expect(new Set(chosen).size).toBe(2);
    expect(chosen.map((unit) => power(game, unit))).toEqual([5, 5]);
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.chain).toEqual([]);
  });
  it("a repeated spell resolves both effects but triggers Hall only once", () => {
    const feral = "sfd-034-221";
    const game = setup({ hand: [feral], board: [{ cardId: guard, location: "battlefield:0" }] });
    const unit = game.id("p1", guard, "board");
    const cost = getGameplayCard(feral).cost;
    game.energy("p1", cost.energy + 2);
    if (cost.power) game.power("p1", runes[cost.domains[0]], cost.power);
    game.act("p1", {
      type: "play",
      card: game.id("p1", feral),
      targets: [[unit], [unit]],
      repeat: [0],
    });
    settle(game);
    expect(power(game, unit)).toBe(8);
    choose(game, "p1", unit);
    settle(game);
    expect(power(game, unit)).toBe(9);
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.chain).toEqual([]);
  });
  it("a selected unit moved to base in response receives no Might", () => {
    const game = setup({
      hand: [consult, flash],
      board: [{ cardId: guard, location: "battlefield:0" }],
    });
    const unit = game.id("p1", guard, "board");
    start(game, consult);
    settle(game);
    choose(game, "p1", unit);
    start(game, flash, "p1", [[unit]]);
    settle(game);
    if (game.state.prompt) choose(game, "p1");
    settle(game);
    expect(game.state.cards[unit].location).toBe("p1:base");
    expect(power(game, unit)).toBe(4);
  });
  it("a stolen spell triggers Hall for its resolving controller, not its owner", () => {
    const rebuttal = "ven-152-166";
    const game = setup(
      { hand: [consult], board: [{ cardId: guard }] },
      { hand: [rebuttal], board: [{ cardId: mech, location: "battlefield:0" }] },
    );
    const attacker = game.id("p1", guard, "board"),
      defender = game.id("p2", mech);
    game.act("p1", { type: "move", cards: [attacker], destination: "battlefield:0" });
    start(game, consult);
    start(game, rebuttal, "p2", [[game.id("p1", consult)]]);
    settle(game);
    expect(game.state.prompt).toMatchObject({ type: "effectPayment", player: "p2" });
    game.power("p2", runes.order);
    game.act("p2", { type: "payEffect", pay: true });
    settle(game);
    expect(game.state.prompt?.type).toBe("spellChoices");
    game.act("p2", { type: "keepChoices" });
    settle(game);
    for (let i = 0; i < 2; i++) {
      choose(game, "p2", defender);
      settle(game);
    }
    expect(power(game, defender)).toBe(10);
    expect(power(game, attacker)).toBe(4);
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.players.p1.hand).toHaveLength(0);
    expect(game.state.players.p2.hand).toHaveLength(2);
    expect(game.state.players.p1.trash).toContain(game.id("p1", consult));
  });
});
