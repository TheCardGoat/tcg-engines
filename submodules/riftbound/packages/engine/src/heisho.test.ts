import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction, keyword, might, suggestedActions } from "./index.ts";
import type { PlayerFixture, PlayerId } from "./index.ts";

const heisho = "ven-158-166",
  rain = "ogn-248-298",
  recruit = "ven-t04",
  irelia = "sfd-057-221",
  guard = "ogn-219-298",
  discipline = "ogn-058-298",
  portal = "sfd-078-221",
  retreat = "ogn-104-298";
const runes = {
  fury: "ogn-007-298",
  calm: "ogn-042-298",
  mind: "ogn-089-298",
  body: "ogn-126-298",
  chaos: "ogn-166-298",
  order: "ogn-214-298",
};
function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}, field = heisho) {
  const resources = () =>
    Object.values(runes).flatMap((cardId) => Array.from({ length: 12 }, () => ({ cardId })));
  return new RiftboundTestEngine(
    {
      p1: { hand: [rain], ...p1, board: [...resources(), ...(p1.board ?? [{ cardId: guard }])] },
      p2: {
        ...p2,
        board: [
          ...resources(),
          ...(p2.board ?? [{ cardId: recruit, location: "battlefield:0" }, { cardId: irelia }]),
        ],
      },
    },
    [field, "ogn-297-298"],
  );
}
function fund(game: RiftboundTestEngine, cardId: string, player: PlayerId = "p1", times = 1) {
  const cost = getGameplayCard(cardId).cost;
  game.energy(player, cost.energy * times);
  if (cost.power) game.power(player, runes[cost.domains[0]], cost.power * times);
}
function rainTargets(game: RiftboundTestEngine) {
  return [
    [game.id("p2", recruit, "board")],
    ...Array.from({ length: 5 }, () => [game.id("p2", irelia, "board")]),
  ];
}
function cast(
  game: RiftboundTestEngine,
  cardId: string,
  targets: string[][],
  player: PlayerId = "p1",
) {
  if (game.state.priority !== player) game.pass();
  fund(game, cardId, player);
  game.act(player, { type: "play", card: game.id(player, cardId, "hand"), targets });
}
// Vendetta FAQ #32, Core 766–767: the whole payment ignores Deflect while this
// spell/ability chooses something at Heisho, without changing any keyword value.
// https://playriftbound.com/en-us/news/rules-and-releases/vendetta-rules-faq-and-clarifications/
describe("Heisho's payment-scoped Deflect exception", () => {
  it("charges no Deflect for the FAQ's Recruit once and Irelia five times", () => {
    const game = setup(),
      target = game.id("p2", irelia, "board");
    cast(game, rain, rainTargets(game));
    expect(game.state.players.p1.energy).toBe(0);
    expect(game.state.players.p1.power.fury).toBe(0);
    expect(keyword(game.state, game.state.cards[target], "deflect")).toBe(1);
    expect(game.state.chain).toHaveLength(1);
    game.resolveChain();
    expect(game.state.cards[game.id("p2", recruit)].zone).toBe("removed");
    expect(game.state.cards[target].zone).toBe("trash");
  });
  it.each([
    { field: heisho, local: false, extra: 6 },
    { field: "ogn-297-298", local: true, extra: 5 },
  ])(
    "still charges every Deflect occurrence with field=$field and local=$local",
    ({ field, local, extra }) => {
      const game = setup({}, {}, field),
        id = game.id("p2", irelia, "board");
      fund(game, rain);
      const action = {
        type: "play" as const,
        card: game.id("p1", rain, "hand"),
        targets: local ? rainTargets(game) : Array.from({ length: 6 }, () => [id]),
      };
      const before = game.state;
      expect(game.attempt("p1", action).ok).toBe(false);
      expect(game.state).toEqual(before);
      game.power("p1", runes.order, extra);
      game.act("p1", action);
      expect(game.state.players.p1.power).toMatchObject({ fury: 0, order: 0 });
    },
  );
  it.each(["p1", "p2"] as const)(
    "works for %s regardless of battlefield control or the local target's controller",
    (player) => {
      const game = setup(
        {
          hand: [rain],
          board: [{ cardId: recruit, location: "battlefield:0" }, { cardId: irelia }],
        },
        { hand: [rain], board: [{ cardId: irelia }] },
      );
      if (player === "p2") game.act("p1", { type: "endTurn" });
      const enemy = game.id(player === "p1" ? "p2" : "p1", irelia, "board");
      cast(
        game,
        rain,
        [[game.id("p1", recruit, "board")], ...Array.from({ length: 5 }, () => [enemy])],
        player,
      );
      expect(game.state.battlefields[0].controller).toBe("p1");
      expect(game.state.players[player].power.fury).toBe(0);
      expect(game.state.chain).toHaveLength(1);
    },
  );
  it("ignores stacked and granted Deflect across all targets without removing the keyword", () => {
    const game = setup(
      {},
      {
        board: [
          { cardId: recruit, location: "battlefield:0" },
          { cardId: irelia },
          { cardId: "sfd-104-221" },
        ],
      },
    );
    const id = game.id("p2", irelia, "board");
    expect(keyword(game.state, game.state.cards[id], "deflect")).toBe(2);
    cast(game, rain, rainTargets(game));
    expect(keyword(game.state, game.state.cards[id], "deflect")).toBe(2);
    expect(game.state.players.p1.power.fury).toBe(0);
  });
  it("does not waive Deflect for a separate spell on the same closed chain", () => {
    const game = setup({ hand: [rain, discipline] }),
      id = game.id("p2", irelia, "board");
    cast(game, rain, rainTargets(game));
    fund(game, discipline);
    const action = {
      type: "play" as const,
      card: game.id("p1", discipline, "hand"),
      targets: [[id]],
    };
    const before = game.state;
    expect(game.attempt("p1", action).ok).toBe(false);
    expect(game.state).toEqual(before);
    game.power("p1", runes.order);
    game.act("p1", action);
    expect(game.state.players.p1.power.order).toBe(0);
    expect(game.state.chain).toHaveLength(2);
  });
  it.each(["battlefield:0", "p2:base"] as const)(
    "applies to activated abilities choosing Irelia at %s",
    (location) => {
      const heart = "sfd-052-221";
      const game = setup({ board: [{ cardId: heart }] }, { board: [{ cardId: irelia, location }] });
      const id = game.id("p2", irelia, "board"),
        source = game.id("p1", heart, "board");
      const action = { type: "activate" as const, card: source, ability: 0, targets: [[id]] };
      if (location === "p2:base") {
        const before = game.state;
        expect(game.attempt("p1", action).ok).toBe(false);
        expect(game.state).toEqual(before);
        game.power("p1", runes.order);
      }
      game.act("p1", action);
      expect(game.state.cards[source].ready).toBe(false);
      game.resolveChain();
      expect(might(game.state, game.state.cards[id])).toBe(7);
    },
  );
  it("waives Deflect when finalizing an attack trigger at Heisho", () => {
    const bow = "sfd-016-221";
    const game = setup(
      { board: [{ cardId: guard }, { cardId: bow }] },
      { board: [{ cardId: irelia, location: "battlefield:0" }] },
    );
    const id = game.id("p2", irelia, "board"),
      attacker = game.id("p1", guard, "board");
    game.power("p1", runes.fury);
    game.act("p1", {
      type: "activate",
      card: game.id("p1", bow, "board"),
      ability: 0,
      targets: [[attacker]],
    });
    game.resolveChain();
    game.act("p1", { type: "move", cards: [attacker], destination: "battlefield:0" });
    expect(game.state.prompt?.type).toBe("targets");
    game.act("p1", { type: "chooseTargets", targets: [[id]] });
    expect(game.state.players.p1.power.fury).toBe(0);
    game.resolveChain();
    expect(game.state.cards[id].damage).toBe(2);
  });
  it("still requires the printed Energy and domain-specific Power", () => {
    const seeker = "ogn-024-298";
    const game = setup(
      { hand: [seeker] },
      { board: [{ cardId: irelia, location: "battlefield:0" }] },
    );
    const action = {
      type: "play" as const,
      card: game.id("p1", seeker, "hand"),
      targets: [[game.id("p2", irelia, "board")]],
    };
    expect(game.attempt("p1", action).ok).toBe(false);
    game.energy("p1", 3);
    game.power("p1", runes.calm);
    const before = game.state;
    expect(game.attempt("p1", action).ok).toBe(false);
    expect(game.state).toEqual(before);
    game.power("p1", runes.fury);
    game.act("p1", action);
    expect(game.state.players.p1.energy).toBe(0);
    expect(game.state.players.p1.power).toMatchObject({ calm: 1, fury: 0 });
  });
  it("does not override untargetability at Heisho", () => {
    const runner = "sfd-105-221";
    const game = setup(
      { hand: [discipline] },
      { board: [{ cardId: runner, location: "battlefield:0" }] },
    );
    fund(game, discipline);
    const before = game.state;
    expect(
      game.attempt("p1", {
        type: "play",
        card: game.id("p1", discipline, "hand"),
        targets: [[game.id("p2", runner, "board")]],
      }).ok,
    ).toBe(false);
    expect(game.state).toEqual(before);
  });
  it("does not reassess a paid waiver after the local target leaves in response", () => {
    const game = setup({}, { hand: [retreat] });
    const local = game.id("p2", recruit, "board"),
      id = game.id("p2", irelia, "board");
    cast(game, rain, rainTargets(game));
    cast(game, retreat, [[local]], "p2");
    game.resolveChain();
    expect(game.state.cards[local].zone).toBe("removed");
    expect(game.state.cards[id].zone).toBe("trash");
    expect(game.state.players.p1.power.fury).toBe(0);
  });
  it("does not treat choosing the Heisho battlefield itself as choosing something located there", () => {
    const moonfall = "unl-198-219";
    const game = setup(
      { hand: [moonfall], board: [{ cardId: guard, location: "battlefield:0" }] },
      { board: [{ cardId: irelia }] },
    );
    fund(game, moonfall);
    const action = {
      type: "play" as const,
      card: game.id("p1", moonfall, "hand"),
      targets: [["battlefield:0"], [game.id("p2", irelia, "board")]],
    };
    const before = game.state;
    expect(game.attempt("p1", action).ok).toBe(false);
    expect(game.state).toEqual(before);
    game.power("p1", runes.order);
    game.act("p1", action);
    expect(game.state.players.p1.power.order).toBe(0);
  });
  it("one local target waives Deflect in another Repeat execution but retains Repeat's cost", () => {
    const game = setup({ hand: [discipline], board: [{ cardId: portal }] });
    game.power("p1", runes.mind);
    game.act("p1", { type: "activate", card: game.id("p1", portal, "board"), ability: 0 });
    game.resolveChain();
    fund(game, discipline);
    const action = {
      type: "play" as const,
      card: game.id("p1", discipline, "hand"),
      repeat: [0],
      targets: [[game.id("p2", recruit, "board")], [game.id("p2", irelia, "board")]],
    };
    expect(game.attempt("p1", action).ok).toBe(false);
    fund(game, discipline);
    game.act("p1", action);
    expect(game.state.players.p1.energy).toBe(0);
    expect(game.state.players.p1.power.mind).toBe(0);
    game.resolveChain();
    expect(might(game.state, game.state.cards[game.id("p2", irelia, "board")])).toBe(6);
    expect(game.state.players.p1.hand).toHaveLength(2);
  });
  it("Hidden can target a Deflect unit at Heisho without paying any Power", () => {
    const backOff = "unl-042-219";
    const game = setup(
      { hand: [backOff], board: [{ cardId: guard, location: "battlefield:0" }] },
      { board: [{ cardId: irelia }] },
    );
    const card = game.id("p1", backOff, "hand"),
      id = game.id("p2", irelia, "board");
    game.power("p1", runes.order);
    game.act("p1", { type: "hide", card, location: "battlefield:0" });
    game.act("p1", { type: "endTurn" });
    game.act("p2", { type: "move", cards: [id], destination: "battlefield:0" });
    if (game.state.priority !== "p1") game.pass();
    expect(game.state.players.p1.power).toEqual({});
    game.act("p1", { type: "play", card, targets: [[id]] });
    game.resolveChain();
    expect(game.state.cards[id].stunned).toBe(true);
    expect(game.state.players.p1.power).toEqual({});
    expect(keyword(game.state, game.state.cards[id], "deflect")).toBe(1);
  });
  it("suggests and serializes a spell made affordable by Heisho", () => {
    const game = setup(
      { hand: [discipline] },
      { board: [{ cardId: irelia, location: "battlefield:0" }] },
    );
    fund(game, discipline);
    const action = {
      type: "play" as const,
      card: game.id("p1", discipline, "hand"),
      targets: [[game.id("p2", irelia, "board")]],
    };
    expect([...suggestedActions(game.state, "p1")]).toContainEqual(expect.objectContaining(action));
    const resumed = applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action);
    expect(resumed.ok).toBe(true);
    game.act("p1", action);
    if (resumed.ok)
      expect(JSON.parse(JSON.stringify(resumed.state))).toEqual(
        JSON.parse(JSON.stringify(game.state)),
      );
    game.resolveChain();
    expect(might(game.state, game.state.cards[game.id("p2", irelia, "board")])).toBe(6);
  });
  it("choosing deployed gear alone at Heisho does not waive remote Deflect", () => {
    const temporary = "ogn-180-298",
      gravity = "rad-062-167";
    const game = setup(
      { hand: [temporary], board: [{ cardId: portal }] },
      {
        board: [
          { cardId: gravity, location: "battlefield:0" },
          { cardId: irelia, location: "battlefield:1" },
        ],
      },
    );
    expect(game.state.battlefields[0].controller).toBeUndefined();
    game.power("p1", runes.mind);
    game.act("p1", { type: "activate", card: game.id("p1", portal, "board"), ability: 0 });
    game.resolveChain();
    fund(game, temporary, "p1", 2);
    const gear = game.id("p2", gravity, "board"),
      id = game.id("p2", irelia, "board");
    const action = {
      type: "play" as const,
      card: game.id("p1", temporary, "hand"),
      repeat: [0],
      targets: [[gear], [id]],
    };
    const before = game.state;
    expect(game.attempt("p1", action).ok).toBe(false);
    expect(game.state).toEqual(before);
    game.power("p1", runes.order);
    game.act("p1", action);
    game.resolveChain();
    expect(keyword(game.state, game.state.cards[gear], "temporary")).toBe(1);
    expect(keyword(game.state, game.state.cards[id], "temporary")).toBe(1);
    expect(keyword(game.state, game.state.cards[id], "deflect")).toBe(1);
    expect(game.state.players.p1.power.chaos).toBe(0);
  });
});
