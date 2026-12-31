import { Match } from "./match-test-helpers.ts";
import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, adjudicateMatch, applyAction, suggestedActions } from "./index.ts";
import type { PlayerFixture, PlayerId } from "./index.ts";
const smite = "unl-007-219",
  faefolk = "unl-112-219",
  hourglass = "ogn-077-298",
  vengeance = "ogn-229-298";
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
const setup = (p2: PlayerFixture = {}) =>
  new RiftboundTestEngine(
    {
      p1: { hand: [smite, vengeance, "ogn-213-298"], board: resources() },
      p2: {
        ...p2,
        board: [
          ...resources(),
          ...(p2.board ?? [{ cardId: faefolk, location: "battlefield:0" }, { cardId: hourglass }]),
        ],
      },
    },
    ["ogn-297-298", "ogn-297-298"],
  );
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
function cast(game: RiftboundTestEngine, id: string, target: string, player: PlayerId = "p1") {
  const cost = getGameplayCard(id).cost;
  game.energy(player, cost.energy);
  if (cost.power) game.power(player, runes[cost.domains[0]], cost.power);
  game.act(player, { type: "play", card: game.id(player, id, "hand"), targets: [[target]] });
  settle(game);
}
function choose(game: RiftboundTestEngine, kind: "banish" | "sacrificeSelf") {
  const prompt = game.state.prompt;
  if (prompt?.type !== "deathReplacement") throw new Error("Expected death replacement choice");
  const option = prompt.options.find((o) => o.kind === kind);
  if (!option) throw new Error("Missing replacement option");
  game.act(prompt.player, {
    type: "chooseDeathReplacement",
    unit: option.unit,
    replacement: option.id,
  });
  settle(game);
}
// Core Rules 370.1, 372: the affected object's controller orders competing replacements.
// https://cmsassets.rgpub.io/sanity/files/dsfx7636/news_live/5c7946f7c3b8c6e0faff85ab6dadc6d2e721ea94.pdf
// Official card text: Smite (UNL-007), Irresistible Faefolk (UNL-112), Hourglass (OGN-077).
describe("Smite competing death replacements", () => {
  it.each(["p1", "p2"] as const)(
    "Faefolk's controller chooses Hourglass first even when its owner is %s",
    (owner) => {
      const game = setup({
          board: [{ cardId: faefolk, owner, location: "battlefield:0" }, { cardId: hourglass }],
        }),
        unit = game.id("p2", faefolk, "board"),
        gear = game.id("p2", hourglass, "board"),
        version = game.state.cards[unit].version;
      cast(game, smite, unit);
      expect(game.state.cards[unit].damage).toBe(3);
      expect(game.state.prompt).toMatchObject({ type: "deathReplacement", player: "p2" });
      expect(game.state.prompt).toHaveProperty(
        "options",
        expect.arrayContaining([
          expect.objectContaining({ kind: "banish", controller: "p1", unit }),
          expect.objectContaining({ kind: "sacrificeSelf", controller: "p2", unit }),
        ]),
      );
      const before = game.state;
      const action = [...suggestedActions(before, "p2")].find(
        (a) => a.type === "chooseDeathReplacement",
      );
      if (!action) throw new Error("Missing replacement action");
      expect(game.attempt("p1", action).ok).toBe(false);
      expect(game.state).toEqual(before);
      choose(game, "sacrificeSelf");
      expect(game.state.cards[unit]).toMatchObject({
        zone: "board",
        location: "p2:base",
        owner,
        controller: "p2",
        damage: 0,
        ready: false,
        version,
      });
      expect(game.state.cards[gear].zone).toBe("trash");
      expect(game.state.players.p2.unitsDiedThisTurn ?? 0).toBe(0);
      expect(game.state.events.filter((e) => e.type === "killed").map((e) => e.card)).toEqual([
        gear,
      ]);
      expect(game.state.events.some((e) => e.type === "moved")).toBe(false);
      // Recall preserves the incarnation and Smite's replacement for the rest of this turn.
      cast(game, vengeance, unit);
      expect(game.state.cards[unit].zone).toBe("banished");
      expect(game.state.cards[unit]).toMatchObject({ owner, controller: owner });
      expect(game.state.players.p2.unitsDiedThisTurn ?? 0).toBe(0);
    },
  );
  it("a judge call preserves both Smite and Hourglass choices until the affected player resumes", () => {
    const game = setup(),
      unit = game.id("p2", faefolk, "board"),
      gear = game.id("p2", hourglass, "board");
    cast(game, smite, unit);
    const match = new Match();
    match.start();
    match.state.game = game.state;
    match.act("p1", { type: "callJudge" });
    const prompt = match.state.game.prompt;
    if (prompt?.type !== "deathReplacement") throw new Error("Expected replacement choices");
    expect(prompt.options.map((o) => o.kind).sort()).toEqual(["banish", "sacrificeSelf"]);
    for (const option of prompt.options) {
      const cmd = {
        type: "gameAction",
        action: { type: "chooseDeathReplacement", unit, replacement: option.id },
      } as const;
      match.reject("p2", cmd, "paused");
      const resumed = adjudicateMatch(JSON.parse(JSON.stringify(match.state)), {
        type: "resolveJudgeCall",
        callId: 1,
        authority: "floorJudge",
        durationMs: 41000,
      });
      expect(resumed.ok).toBe(true);
      const branch = new Match();
      branch.state = resumed.state;
      branch.act("p2", cmd);
      expect(branch.state.game?.cards[unit].zone).toBe(
        option.kind === "banish" ? "banished" : "board",
      );
      expect(branch.state.game?.cards[gear].zone).toBe(
        option.kind === "banish" ? "board" : "trash",
      );
    }
  });
  it("choosing Smite first banishes Faefolk without consuming Hourglass", () => {
    const game = setup(),
      unit = game.id("p2", faefolk, "board"),
      gear = game.id("p2", hourglass, "board");
    cast(game, smite, unit);
    choose(game, "banish");
    expect(game.state.cards[unit].zone).toBe("banished");
    expect(game.state.cards[gear]).toMatchObject({ zone: "board", ready: true });
    expect(game.state.players.p2.unitsDiedThisTurn ?? 0).toBe(0);
    expect(game.state.events.filter((e) => e.type === "killed")).toEqual([]);
  });
  it("both choices replay identically after JSON serialization", () => {
    const game = setup();
    cast(game, smite, game.id("p2", faefolk, "board"));
    const state = game.state,
      restored = JSON.parse(JSON.stringify(state));
    const actions = [...suggestedActions(state, "p2")].filter(
      (a) => a.type === "chooseDeathReplacement",
    );
    expect(actions).toHaveLength(2);
    for (const action of actions) {
      const actual = applyAction(state, "p2", action);
      expect(actual.ok).toBe(true);
      expect(applyAction(restored, "p2", action)).toEqual(actual);
    }
  });
  it("the saved unit dies normally after Smite expires at turn end", () => {
    const game = setup({ hand: [vengeance] }),
      unit = game.id("p2", faefolk, "board");
    cast(game, smite, unit);
    choose(game, "sacrificeSelf");
    game.act("p1", { type: "endTurn" });
    settle(game);
    cast(game, vengeance, unit, "p2");
    expect(game.state.cards[unit].zone).toBe("trash");
    expect(game.state.players.p2.unitsDiedThisTurn).toBe(1);
  });
  it("nonlethal Smite still replaces a later death this turn", () => {
    const large = "ogn-219-298",
      game = setup({ board: [{ cardId: large, location: "battlefield:0" }] }),
      unit = game.id("p2", large, "board");
    cast(game, smite, unit);
    expect(game.state.cards[unit]).toMatchObject({ zone: "board", damage: 3 });
    expect(game.state.prompt).toBeUndefined();
    cast(game, vengeance, unit);
    expect(game.state.cards[unit].zone).toBe("banished");
    expect(game.state.players.p2.unitsDiedThisTurn ?? 0).toBe(0);
  });
  it("Smite cannot choose a unit in base", () => {
    const game = setup({ board: [{ cardId: faefolk }] }),
      unit = game.id("p2", faefolk, "board");
    game.energy("p1", 2);
    game.power("p1", runes.fury);
    expect(
      game.attempt("p1", { type: "play", card: game.id("p1", smite, "hand"), targets: [[unit]] })
        .ok,
    ).toBe(false);
  });
});

// https://playriftbound.com/en-us/news/rules-and-releases/vendetta-rules-faq-and-clarifications/
describe("Vendetta FAQ: Hidden Blade's linked controller", () => {
  it.each([false, true])(
    "a Smite-marked unit's banishment prevents the linked draw (borrowed=%s)",
    (borrowed) => {
      const game = setup({
          board: [
            { cardId: "ogn-219-298", owner: borrowed ? "p1" : "p2", location: "battlefield:0" },
          ],
        }),
        unit = game.id("p2", "ogn-219-298", "board");
      cast(game, smite, unit);
      cast(game, "ogn-213-298", unit);
      expect(game.state.cards[unit].zone).toBe("banished");
      expect(game.state.players.p1.deck).toHaveLength(20);
      expect(game.state.players.p2.deck).toHaveLength(20);
    },
  );
  it("Hourglass's surviving unit still has a controller for Hidden Blade's draw", () => {
    const game = setup(),
      unit = game.id("p2", faefolk, "board");
    cast(game, "ogn-213-298", unit);
    expect(game.state.cards[unit]).toMatchObject({ zone: "board", location: "p2:base" });
    expect(game.state.players.p2.deck).toHaveLength(18);
  });
});
describe("Irresistible Faefolk movement", () => {
  it.each([false, true])(
    "its battlefield move can pull an enemy without exhausting it (accept=%s)",
    (accept) => {
      const game = new RiftboundTestEngine(
        { p1: { board: [{ cardId: faefolk }] }, p2: { board: [{ cardId: "ogn-219-298" }] } },
        ["ogn-297-298", "ogn-297-298"],
      );
      const unit = game.id("p1", faefolk, "board"),
        enemy = game.id("p2", "ogn-219-298", "board");
      game.act("p1", { type: "move", cards: [unit], destination: "battlefield:0" });
      expect(game.state.prompt).toMatchObject({ type: "targets", player: "p1" });
      game.act("p1", { type: "chooseTargets", targets: accept ? [[enemy]] : [], payCost: accept });
      settle(game);
      expect(game.state.cards[enemy]).toMatchObject({
        location: accept ? "battlefield:0" : "p2:base",
        ready: true,
      });
    },
  );
});
