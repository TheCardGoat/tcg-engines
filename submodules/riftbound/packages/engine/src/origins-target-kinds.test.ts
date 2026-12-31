import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, might, projectGame } from "./index.ts";
import type { PlayerFixture, PlayerId } from "./index.ts";

const guard = "ogn-219-298";
const runes = {
  fury: "ogn-007-298",
  calm: "ogn-042-298",
  mind: "ogn-089-298",
  body: "ogn-126-298",
  chaos: "ogn-166-298",
  order: "ogn-214-298",
};
function setup(p1: PlayerFixture, p2: PlayerFixture = {}) {
  const resources = () =>
    Object.values(runes).flatMap((cardId) => Array.from({ length: 8 }, () => ({ cardId })));
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    ["ogn-278-298", "ogn-297-298"],
  );
}
function fund(game: RiftboundTestEngine, id: string, player: PlayerId = "p1") {
  const cost = getGameplayCard(id).cost;
  game.energy(player, cost.energy);
  if (cost.power) game.power(player, runes[cost.domains[0]], cost.power);
}
function play(
  game: RiftboundTestEngine,
  id: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  fund(game, id, player);
  game.act(player, { type: "play", card: game.id(player, id, "hand"), targets });
}
function settle(game: RiftboundTestEngine) {
  for (let i = 0; i < 100; i++) {
    const s = game.state;
    if (s.prompt?.type === "orderTriggers")
      game.act(s.prompt.player, { type: "orderTriggers", ids: s.prompt.ids });
    else if (s.prompt || !s.chain.length) return;
    else game.pass();
  }
  throw new Error("Chain did not settle");
}
const targets = (game: RiftboundTestEngine) =>
  game.state.events.filter((e) => e.type === "targeted").map((e) => e.card);
// Origins FAQ 47 and targeting appendix; current Core 355.2, 355.4, 355.10.
// https://playriftbound.com/en-us/news/rules-and-releases/riftbound-origins-faq/
// https://cmsassets.rgpub.io/sanity/files/dsfx7636/news_live/5c7946f7c3b8c6e0faff85ab6dadc6d2e721ea94.pdf
describe("Origins FAQ: what counts as a target", () => {
  it("a finalized spell on the public chain can be targeted by a counter", () => {
    const disintegrate = "ogn-005-298",
      wall = "ogn-064-298";
    const game = setup(
      { hand: [disintegrate] },
      { hand: [wall], board: [{ cardId: guard, location: "battlefield:0" }] },
    );
    const victim = game.id("p2", guard, "board"),
      spell = game.id("p1", disintegrate);
    play(game, disintegrate, [[victim]]);
    game.pass();
    fund(game, wall, "p2");
    const card = game.id("p2", wall),
      before = game.state;
    for (const chosen of [[], [victim], [card]])
      expect(game.attempt("p2", { type: "play", card, targets: [chosen] }).ok).toBe(false);
    expect(game.state).toEqual(before);
    game.act("p2", { type: "play", card, targets: [[spell]] });
    expect(targets(game)).toEqual([victim, spell]);
    settle(game);
    expect(game.state.cards[spell].zone).toBe("trash");
    expect(game.state.cards[victim].damage).toBe(0);
    expect(game.state.chain).toEqual([]);
  });
  it("a single available unit still requires a target, but its battlefield is only a restriction", () => {
    const disintegrate = "ogn-005-298";
    const game = setup(
      { hand: [disintegrate] },
      { board: [{ cardId: guard, location: "battlefield:0" }] },
    );
    const victim = game.id("p2", guard, "board"),
      card = game.id("p1", disintegrate);
    fund(game, disintegrate);
    const before = game.state;
    for (const chosen of [[], [[]], [["battlefield:0"]]])
      expect(game.attempt("p1", { type: "play", card, targets: chosen }).ok).toBe(false);
    expect(game.state).toEqual(before);
    game.act("p1", { type: "play", card, targets: [[victim]] });
    expect(targets(game)).toEqual([victim]);
    expect(game.state.cards[victim].damage).toBe(0);
    settle(game);
    expect(game.state.cards[victim].damage).toBe(3);
  });
  it("a private hand choice can select a newly drawn unit during resolution without targeting it or its play location", () => {
    const help = "sfd-111-221",
      consult = "ogn-083-298",
      poro = "ogn-052-298";
    const game = setup({
      hand: [help, consult, guard],
      deck: [poro, guard],
      board: [{ cardId: guard, location: "battlefield:0" }],
    });
    const drawn = game.id("p1", poro, "deck");
    play(game, help);
    expect(game.state.chain[0].targets).toEqual([]);
    expect(game.state.prompt).toBeUndefined();
    play(game, consult);
    game.pass();
    game.pass();
    expect(game.state.cards[drawn].zone).toBe("hand");
    expect(game.state.chain).toHaveLength(1);
    settle(game);
    expect(game.state.prompt).toMatchObject({
      type: "selectCards",
      player: "p1",
      options: expect.arrayContaining([drawn]),
    });
    expect(projectGame(game.state, "p2").choiceCards).toBeUndefined();
    expect(JSON.stringify(projectGame(game.state, "p2"))).not.toContain(`"${drawn}"`);
    game.act("p1", { type: "chooseCards", cards: [drawn] });
    expect(game.state.prompt?.type).toBe("finalizePlay");
    game.act("p1", { type: "play", card: drawn, location: "battlefield:0" });
    expect(game.state.cards[drawn]).toMatchObject({ zone: "board", location: "battlefield:0" });
    expect(targets(game)).toEqual([]);
  });
  it("Hidden Blade targets the unit but not the controller who draws", () => {
    const blade = "ogn-213-298";
    const game = setup(
      { hand: [blade] },
      { board: [{ cardId: guard, location: "battlefield:0" }] },
    );
    const victim = game.id("p2", guard, "board");
    play(game, blade, [[victim]]);
    expect(targets(game)).toEqual([victim]);
    settle(game);
    expect(game.state.cards[victim].zone).toBe("trash");
    expect(game.state.players.p2.hand).toHaveLength(2);
    expect(targets(game)).toEqual([victim]);
  });
  it.each([false, true])(
    "Malzahar's sacrifice is a cost rather than a target (self=%s)",
    (self) => {
      const malzahar = "ogn-113-298";
      const game = setup({ board: [{ cardId: malzahar }, { cardId: guard }] });
      const source = game.id("p1", malzahar),
        victim = self ? source : game.id("p1", guard, "board");
      game.act("p1", { type: "activate", card: source, ability: 0, costs: [[victim]] });
      expect(game.state.cards[victim].zone).toBe("trash");
      expect(game.state.players.p1.power.universal).toBe(2);
      expect(game.state.chain).toEqual([]);
      expect(targets(game)).toEqual([]);
    },
  );
  it("Nine-Tailed Fox identifies the attacker through its trigger condition without targeting", () => {
    const fox = "ogn-255-298";
    const game = setup(
      { legend: fox, board: [{ cardId: guard, location: "battlefield:0" }] },
      { board: [{ cardId: guard }] },
    );
    game.act("p1", { type: "endTurn" });
    const attacker = game.id("p2", guard, "board");
    game.act("p2", { type: "move", cards: [attacker], destination: "battlefield:0" });
    expect(game.state.chain[0]).toMatchObject({ source: { cardId: fox }, targets: [] });
    expect(might(game.state, game.state.cards[attacker])).toBe(4);
    settle(game);
    expect(might(game.state, game.state.cards[attacker])).toBe(3);
    expect(targets(game)).toEqual([]);
  });
  it.each(["Hourglass", "Highlander"] as const)(
    "%s distinguishes applying a replacement from choosing a target",
    (kind) => {
      const vengeance = "ogn-229-298",
        hourglass = "ogn-077-298",
        highlander = "ogs-020-024";
      const game = setup(
        { hand: [vengeance] },
        {
          hand: kind === "Highlander" ? [highlander] : [],
          board: [
            { cardId: guard, location: "battlefield:0" },
            ...(kind === "Hourglass" ? [{ cardId: hourglass }] : []),
          ],
        },
      );
      const victim = game.id("p2", guard, "board");
      play(game, vengeance, [[victim]]);
      if (kind === "Highlander") {
        game.pass();
        play(game, highlander, [[victim]], "p2");
        expect(targets(game)).toEqual([victim, victim]);
      } else expect(targets(game)).toEqual([victim]);
      settle(game);
      expect(game.state.cards[victim]).toMatchObject({
        zone: "board",
        location: "p2:base",
        ready: false,
      });
      expect(targets(game)).toEqual(kind === "Highlander" ? [victim, victim] : [victim]);
      if (kind === "Hourglass")
        expect(game.state.cards[game.id("p2", hourglass)].zone).toBe("trash");
    },
  );
});
