import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction, suggestedActions } from "./index.ts";
import type { PlayerFixture, PlayerId } from "./index.ts";
const profiteer = "ven-082-166",
  kayle = "ven-134-166",
  ambessa = "ven-153-166",
  sanction = "ven-035-166",
  guard = "ogn-219-298",
  gear = "ven-054-166",
  retreat = "ogn-104-298",
  irelia = "sfd-057-221",
  counter = "sfd-045-221";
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
    Object.values(runes).flatMap((cardId) => Array.from({ length: 10 }, () => ({ cardId })));
  return new RiftboundTestEngine(
    {
      p1: {
        hand: [profiteer, sanction, retreat],
        ...p1,
        board: [...resources(), ...(p1.board ?? [{ cardId: kayle }, { cardId: gear }])],
      },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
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
  const id = game.id(player, cardId, "hand");
  game.act(player, { type: "play", card: id, targets });
  return id;
}
function seed(game: RiftboundTestEngine, target = game.id("p1", kayle, "board")) {
  game.energy("p1", 3);
  game.power("p1", runes.calm);
  game.act("p1", {
    type: "play",
    card: game.id("p1", sanction, "hand"),
    modes: [0],
    targets: [[target]],
  });
  game.resolveChain();
  return target;
}
function choose(game: RiftboundTestEngine, cost: string, target: string) {
  game.act("p1", { type: "chooseTargets", costs: [[cost]], targets: [[target]] });
}
// Vendetta FAQ #28: your own legend is controlled by you and can pay Profiteer's
// disempower cost. The non-resource payment occurs on trigger finalization.
// https://playriftbound.com/en-us/news/rules-and-releases/vendetta-rules-faq-and-clarifications/
describe("Profiteer's paid empower trigger", () => {
  it("the FAQ's Ambessa pays to empower Kayle, then reacts to the new Empower event", () => {
    const game = setup({ legend: ambessa }),
      target = seed(game),
      legend = game.id("p1", ambessa, "legend");
    expect(game.state.cards[legend]).toMatchObject({ controller: "p1", empowermentCount: 1 });
    start(game, profiteer);
    expect(game.state.prompt).toMatchObject({ type: "targets", player: "p1" });
    choose(game, legend, target);
    expect(game.state.cards[legend].empowermentCount).toBe(0);
    expect(game.state.cards[target].empowermentCount).toBe(1);
    game.pass();
    game.pass();
    expect(game.state.cards[target].empowermentCount).toBe(2);
    expect(game.state.cards[legend].empowermentCount).toBe(0);
    expect(game.state.chain).toHaveLength(1);
    game.resolveChain();
    expect(game.state.cards[legend].empowermentCount).toBe(1);
  });
  it.each(["unit", "gear", "legend"])(
    "can empower an unempowered %s with Kayle's status",
    (kind) => {
      const game = setup({ legend: "ven-149-166" }),
        source = seed(game);
      const target =
        kind === "unit"
          ? source
          : kind === "gear"
            ? game.id("p1", gear, "board")
            : game.id("p1", "ven-149-166", "legend");
      start(game, profiteer);
      choose(game, source, target);
      expect(game.state.cards[source].empowermentCount).toBe(0);
      expect(game.state.cards[target].empowermentCount ?? 0).toBe(0);
      game.resolveChain();
      expect(game.state.cards[target].empowermentCount).toBe(1);
      expect(game.state.cards[source].empowermentCount).toBe(kind === "unit" ? 1 : 0);
    },
  );
  it("declining the play trigger leaves every status and resource unchanged", () => {
    const game = setup(),
      source = seed(game);
    start(game, profiteer);
    const before = game.state;
    game.act("p1", { type: "chooseTargets", targets: [], payCost: false });
    expect(game.state.cards[source].empowermentCount).toBe(1);
    expect(game.state.chain).toEqual([]);
    expect(game.state.players.p1.power).toEqual(before.players.p1.power);
  });
  it.each(["unempowered", "missing", "duplicate"])(
    "rejects an invalid %s cost atomically",
    (invalid) => {
      const game = setup(),
        source = seed(game),
        target = start(game, profiteer);
      const costs =
        invalid === "missing"
          ? []
          : [
              [
                invalid === "unempowered" ? target : source,
                ...(invalid === "duplicate" ? [source] : []),
              ],
            ];
      const before = game.state;
      expect(game.attempt("p1", { type: "chooseTargets", targets: [[target]], costs }).ok).toBe(
        false,
      );
      expect(game.state).toEqual(before);
      choose(game, source, target);
      game.resolveChain();
      expect(game.state.cards[target].empowermentCount).toBe(1);
    },
  );
  it("rejects runes as empower targets even though runes are permanents", () => {
    const game = setup(),
      source = seed(game);
    start(game, profiteer);
    const before = game.state;
    expect(
      game.attempt("p1", {
        type: "chooseTargets",
        costs: [[source]],
        targets: [[game.ids("p1", runes.body, "board")[0]]],
      }).ok,
    ).toBe(false);
    expect(game.state).toEqual(before);
  });
  it("can empower an enemy unit, pays its Deflect before disempowering the cost source, and can be countered", () => {
    const game = setup({}, { hand: [counter], board: [{ cardId: irelia }] }),
      source = seed(game),
      target = game.id("p2", irelia, "board");
    start(game, profiteer);
    const action = { type: "chooseTargets" as const, costs: [[source]], targets: [[target]] },
      before = game.state;
    expect(game.attempt("p1", action).ok).toBe(false);
    expect(game.state).toEqual(before);
    game.power("p1", runes.order);
    choose(game, source, target);
    expect(game.state.cards[source].empowermentCount).toBe(0);
    expect(game.state.players.p1.power.order).toBe(0);
    const ability = game.state.chain[0].id;
    start(game, counter, [[ability]], "p2");
    game.resolveChain();
    expect(game.state.cards[target].empowermentCount ?? 0).toBe(0);
    expect(game.state.cards[source].empowermentCount).toBe(0);
  });
  it("cannot disempower an opponent's object even when that object is a legal empower target", () => {
    const game = setup({ hand: [profiteer, profiteer, sanction] }, { board: [{ cardId: guard }] }),
      own = seed(game),
      enemy = game.id("p2", guard, "board");
    start(game, profiteer);
    choose(game, own, enemy);
    game.resolveChain();
    expect(game.state.cards[enemy].empowermentCount).toBe(1);
    const target = start(game, profiteer),
      before = game.state;
    expect(
      game.attempt("p1", { type: "chooseTargets", costs: [[enemy]], targets: [[target]] }).ok,
    ).toBe(false);
    expect(game.state).toEqual(before);
    game.act("p1", { type: "chooseTargets", targets: [], payCost: false });
  });
  it("a returned target mistargets without refunding the disempowered status", () => {
    const game = setup(),
      source = seed(game),
      target = start(game, profiteer);
    choose(game, source, target);
    start(game, retreat, [[target]]);
    game.resolveChain();
    expect(game.state.cards[target].zone).toBe("hand");
    expect(game.state.cards[target].empowermentCount ?? 0).toBe(0);
    expect(game.state.cards[source].empowermentCount).toBe(0);
  });
  it("returning Profiteer after payment does not stop its independent empower ability", () => {
    const game = setup(),
      source = seed(game),
      target = game.id("p1", gear, "board"),
      origin = start(game, profiteer);
    choose(game, source, target);
    start(game, retreat, [[origin]]);
    game.resolveChain();
    expect(game.state.cards[origin].zone).toBe("hand");
    expect(game.state.cards[target].empowermentCount).toBe(1);
  });
  it("suggests paying with your legend and preserves the cost through JSON continuation", () => {
    const game = setup({ legend: ambessa }),
      target = seed(game),
      legend = game.id("p1", ambessa, "legend");
    start(game, profiteer);
    const action = { type: "chooseTargets" as const, costs: [[legend]], targets: [[target]] };
    expect([...suggestedActions(game.state, "p1")]).toContainEqual(expect.objectContaining(action));
    const result = applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action);
    game.act("p1", action);
    expect(result.ok).toBe(true);
    if (result.ok)
      expect(JSON.parse(JSON.stringify(result.state))).toEqual(
        JSON.parse(JSON.stringify(game.state)),
      );
    game.resolveChain();
    expect(game.state.cards[target].empowermentCount).toBe(2);
    expect(game.state.cards[legend].empowermentCount).toBe(1);
  });
});
