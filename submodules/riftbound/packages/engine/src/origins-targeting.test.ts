import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, might, suggestedActions } from "./index.ts";
import type { PlayerFixture } from "./index.ts";

const fox = "ogn-256-298",
  recruit = "ogn-271-298";
const runes = [
  "ogn-007-298",
  "ogn-042-298",
  "ogn-089-298",
  "ogn-126-298",
  "ogn-166-298",
  "ogn-214-298",
];
function setup(p1: PlayerFixture) {
  return new RiftboundTestEngine(
    {
      p1: {
        ...p1,
        board: [
          ...runes.flatMap((cardId) => Array.from({ length: 12 }, () => ({ cardId }))),
          ...(p1.board ?? []),
        ],
      },
    },
    ["ogn-280-298", "ogn-297-298"],
  );
}
function play(game: RiftboundTestEngine, cardId: string, targets: string[][] = []) {
  game.energy("p1", getGameplayCard(cardId).cost.energy);
  game.act("p1", { type: "play", card: game.id("p1", cardId, "hand"), targets });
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
const recruits = (count: number) =>
  Array.from({ length: count }, () => ({ cardId: recruit, location: "battlefield:0" as const }));

// Origins FAQ questions 53–54, reconciled with Core 355.11.b / 355.11.b.1.
// https://playriftbound.com/en-us/news/rules-and-releases/riftbound-origins-faq/
// https://cmsassets.rgpub.io/sanity/files/dsfx7636/news_live/5c7946f7c3b8c6e0faff85ab6dadc6d2e721ea94.pdf
const examples = [
  {
    label: "one +1",
    gains: [1, 0, 0, 0],
    subsets: [
      [1, 2, 3],
      [0, 1, 2],
      [0, 1, 3],
      [0, 2, 3],
    ],
  },
  { label: "one +3", gains: [3, 0, 0, 0], subsets: [[0], [1, 2, 3]] },
  { label: "one +6", gains: [6, 0, 0, 0], subsets: [[1, 2, 3]] },
  {
    label: "two +1",
    gains: [1, 1, 0, 0],
    subsets: [
      [0, 1],
      [0, 2, 3],
      [1, 2, 3],
    ],
  },
  {
    label: "all +1",
    gains: [1, 1, 1, 1],
    subsets: [
      [0, 1],
      [0, 2],
      [0, 3],
      [1, 2],
      [1, 3],
      [2, 3],
    ],
  },
  { label: "all +3", gains: [3, 3, 3, 3], subsets: [[0], [1], [2], [3]] },
  { label: "all +6", gains: [6, 6, 6, 6], subsets: [[]] },
];
describe("Origins FAQ: Fox-Fire target revalidation", () => {
  for (const { label, gains, subsets } of examples)
    for (const selected of subsets) {
      it(`Fox-Fire ${label}: resolves original subset [${selected.join(",")}]`, () => {
        // En Garde grants exactly +1 because another friendly Recruit remains here.
        // Call to Glory grants +3; two copies produce each +6 example.
        const reactions = gains.flatMap((gain, target) =>
          Array.from({ length: gain === 1 ? 1 : gain / 3 }, () => ({
            cardId: gain === 1 ? "ogn-046-298" : "ogn-207-298",
            target,
          })),
        );
        const game = setup({ hand: [fox, ...reactions.map((r) => r.cardId)], board: recruits(5) });
        const units = game.ids("p1", recruit),
          original = units.slice(0, 4),
          unchosen = units[4];
        play(game, fox, [original]);
        for (const reaction of reactions)
          play(game, reaction.cardId, [[original[reaction.target]]]);
        settle(game);
        expect(original.map((id) => might(game.state, game.state.cards[id]))).toEqual(
          gains.map((gain) => gain + 1),
        );
        expect(game.state.prompt).toMatchObject({
          type: "targetSubset",
          player: "p1",
          targets: [original],
        });
        const choices = [...suggestedActions(game.state, "p1")].filter(
          (a) => a.type === "chooseTargetSubset",
        );
        expect(choices).toHaveLength(subsets.length);
        for (const subset of subsets)
          expect(choices).toContainEqual({
            type: "chooseTargetSubset",
            targets: [subset.map((i) => original[i])],
          });
        // Even when its Might would fit, the fifth Recruit was never a target.
        expect(game.attempt("p1", { type: "chooseTargetSubset", targets: [[unchosen]] }).ok).toBe(
          false,
        );
        const killed = selected.map((i) => original[i]);
        game.act("p1", { type: "chooseTargetSubset", targets: [killed] });
        expect(game.state.prompt).toBeUndefined();
        expect(game.state.chain).toEqual([]);
        for (const id of units)
          expect(game.state.cards[id].zone).toBe(killed.includes(id) ? "removed" : "board");
        expect(game.state.events.filter((e) => e.type === "killed").map((e) => e.card)).toEqual(
          killed,
        );
        expect(game.state.cards[game.id("p1", fox)].zone).toBe("trash");
      });
    }

  it.each([false, true])(
    "Fox-Fire can retain targets at a different battlefield (keep moved=%s)",
    (keepMoved) => {
      const tide = "ogn-199-298";
      const game = setup({
        hand: [fox, tide],
        board: [...recruits(4), { cardId: "ogn-219-298", location: "battlefield:1" }],
      });
      const tideId = game.id("p1", tide);
      game.power("p1", runes[4]);
      game.act("p1", { type: "hide", card: tideId, location: "battlefield:1" });
      game.act("p1", { type: "endTurn" });
      game.act("p2", { type: "endTurn" });
      settle(game);
      const [moved, ...stationary] = game.ids("p1", recruit);
      play(game, fox, [[moved, ...stationary]]);
      // Hidden Tideturner's explicit other-location choice swaps the Recruit to field 1.
      game.act("p1", { type: "play", card: tideId });
      game.act("p1", { type: "chooseTargets", targets: [[moved]] });
      settle(game);
      expect(game.state.cards[moved].location).toBe("battlefield:1");
      const choices = [...suggestedActions(game.state, "p1")].filter(
        (a) => a.type === "chooseTargetSubset",
      );
      expect(choices).toHaveLength(2);
      for (const subset of [[moved], stationary])
        expect(choices).toContainEqual({ type: "chooseTargetSubset", targets: [subset] });
      const killed = keepMoved ? [moved] : stationary;
      expect(game.attempt("p1", { type: "chooseTargetSubset", targets: [[tideId]] }).ok).toBe(
        false,
      );
      game.act("p1", { type: "chooseTargetSubset", targets: [killed] });
      for (const id of [moved, ...stationary])
        expect(game.state.cards[id].zone).toBe(killed.includes(id) ? "removed" : "board");
      expect(game.state.cards[tideId].zone).toBe("board");
    },
  );

  it("Fox-Fire cannot add targets when an original target loses Might", () => {
    const game = setup({
      hand: [fox, "ogn-095-298"],
      board: [{ cardId: recruit, buff: 1, location: "battlefield:0" }, ...recruits(3)],
    });
    const [reduced, a, b, unchosen] = game.ids("p1", recruit);
    play(game, fox, [[reduced, a, b]]);
    play(game, "ogn-095-298", [[reduced]]);
    game.pass();
    game.pass();
    expect(might(game.state, game.state.cards[reduced])).toBe(1);
    settle(game);
    expect(game.state.prompt).toBeUndefined();
    for (const id of [reduced, a, b]) expect(game.state.cards[id].zone).toBe("removed");
    expect(game.state.cards[unchosen].zone).toBe("board");
  });

  it("Fox-Fire cannot replace an original target killed by a reaction", () => {
    const game = setup({
      hand: [fox, "ogn-133-298"],
      board: [...recruits(1), ...recruits(2).map((card) => ({ ...card, buff: 1 }))],
    });
    const [dead, survivor, unchosen] = game.ids("p1", recruit);
    play(game, fox, [[dead, survivor]]);
    play(game, "ogn-133-298");
    game.pass();
    game.pass();
    expect(game.state.cards[dead].zone).toBe("removed");
    expect(game.state.cards[survivor].zone).toBe("board");
    settle(game);
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.cards[survivor].zone).toBe("removed");
    expect(game.state.cards[unchosen]).toMatchObject({ zone: "board", damage: 1 });
  });
});
