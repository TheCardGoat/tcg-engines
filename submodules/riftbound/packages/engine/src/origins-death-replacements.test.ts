import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction } from "./index.ts";
import type { Location } from "./index.ts";

const guard = "ogn-219-298";
const vengeance = "ogn-229-298";
const finalSpark = "ogs-022-024";
const blade = "ogn-213-298";
const patron = "ogn-208-298";
const sources = {
  Highlander: "ogs-020-024",
  Armory: "ogn-023-298",
  Hourglass: "ogn-077-298",
  Boss: "ogn-269-298",
};
type Protection = keyof typeof sources;
const kinds = ["Highlander", "Armory", "Hourglass", "Boss"] as const;
const runes = {
  fury: "ogn-007-298",
  calm: "ogn-042-298",
  mind: "ogn-089-298",
  body: "ogn-126-298",
  chaos: "ogn-166-298",
  order: "ogn-214-298",
};
function fund(game: RiftboundTestEngine, card: string) {
  const cost = getGameplayCard(card).cost;
  game.energy("p1", cost.energy);
  if (cost.power) game.power("p1", runes[cost.domains[0]], cost.power);
}
function cast(game: RiftboundTestEngine, card: string, unit: string) {
  fund(game, card);
  game.act("p1", { type: "play", card: game.id("p1", card, "hand"), targets: [[unit]] });
  game.resolveChain();
}
function setup(kind: Protection, location: Location = "battlefield:0", ready = true) {
  const game = new RiftboundTestEngine(
    {
      p1: {
        legend: kind === "Boss" ? sources.Boss : undefined,
        hand: [guard, vengeance, finalSpark, blade, patron, sources.Highlander],
        board: [
          ...Object.values(runes).flatMap((cardId) =>
            Array.from({ length: 8 }, () => ({ cardId })),
          ),
          { cardId: guard, location, ready, buff: 1, damage: 3 },
          ...(kind === "Hourglass" || kind === "Armory" ? [{ cardId: sources[kind] }] : []),
        ],
      },
    },
    ["ogn-297-298", "ogn-297-298"],
  );
  const unit = game.id("p1", guard, "board");
  if (kind === "Highlander") cast(game, sources.Highlander, unit);
  if (kind === "Armory") {
    game.act("p1", {
      type: "activate",
      card: game.id("p1", sources.Armory, "board"),
      ability: 0,
      costs: [[game.id("p1", guard, "hand")]],
      targets: [[unit]],
    });
    game.resolveChain();
  }
  return { game, unit };
}
function finishReplacement(game: RiftboundTestEngine, kind: Protection, unit: string) {
  if (kind === "Armory" || kind === "Boss") {
    expect(game.state.prompt).toMatchObject({ type: "replacementPayment", player: "p1", unit });
    game.power("p1", runes.fury);
    const before = game.state;
    const action = { type: "payDeathReplacement", pay: true } as const;
    const restored = applyAction(JSON.parse(JSON.stringify(before)), "p1", action);
    game.act("p1", action);
    expect(restored).toEqual({ ok: true, state: game.state });
  }
  game.resolveChain();
}
function expectSaved(game: RiftboundTestEngine, kind: Protection, unit: string, version: number) {
  expect(game.state.cards[unit]).toMatchObject({
    zone: "board",
    location: "p1:base",
    ready: false,
    damage: 0,
    version,
    buff: kind === "Boss" ? 0 : 1,
  });
  expect(game.state.players.p1.unitsDiedThisTurn ?? 0).toBe(0);
  expect(game.state.events.filter((e) => e.type === "killed" && e.card === unit)).toEqual([]);
  expect(game.state.events.filter((e) => e.type === "moved" && e.card === unit)).toEqual([]);
  expect(
    game.state.events.filter((e) => e.type === "deathReplaced" && e.card === unit),
  ).toHaveLength(1);
  if (kind === "Hourglass")
    expect(game.state.cards[game.id("p1", sources.Hourglass)].zone).toBe("trash");
  if (kind === "Boss" || kind === "Armory")
    expect(game.state.cards[game.id("p1", sources[kind])].ready).toBe(false);
}

// Origins FAQ 71–74, reconciled with current Core 055, 370–375.
// https://playriftbound.com/en-us/news/rules-and-releases/riftbound-origins-faq/
// https://cmsassets.rgpub.io/sanity/files/dsfx7636/news_live/5c7946f7c3b8c6e0faff85ab6dadc6d2e721ea94.pdf
describe("Origins FAQ: death replacements", () => {
  const cases = kinds.flatMap((kind) =>
    (["p1:base", "battlefield:0"] as const).flatMap((location) =>
      [false, true].flatMap((ready) =>
        (["direct kill", "lethal damage"] as const).map((cause) => ({
          kind,
          location,
          ready,
          cause,
        })),
      ),
    ),
  );
  it.each(cases)(
    "$kind saves a unit at $location (ready=$ready) from $cause",
    ({ kind, location, ready, cause }) => {
      const { game, unit } = setup(kind, location, ready);
      const version = game.state.cards[unit].version;
      cast(game, cause === "direct kill" ? vengeance : finalSpark, unit);
      finishReplacement(game, kind, unit);
      expectSaved(game, kind, unit, version);
      const recalls = game.state.events.filter((e) => e.type === "recalled" && e.card === unit);
      expect(recalls).toHaveLength(location === "p1:base" ? 0 : 1);
    },
  );
  it.each(kinds)("%s replacing Cruel Patron's sacrifice still pays the additional cost", (kind) => {
    const { game, unit } = setup(kind);
    const version = game.state.cards[unit].version;
    const card = game.id("p1", patron, "hand");
    fund(game, patron);
    game.act("p1", { type: "play", card, costs: [[unit]] });
    finishReplacement(game, kind, unit);
    expectSaved(game, kind, unit, version);
    expect(game.state.cards[card]).toMatchObject({
      zone: "board",
      location: "p1:base",
      ready: false,
    });
    expect(game.state.players.p1.energy).toBe(0);
    expect(game.state.events.filter((e) => e.type === "played" && e.card === card)).toHaveLength(1);
  });
  it.each(kinds)("%s saving Hidden Blade's victim still lets its controller draw two", (kind) => {
    const { game, unit } = setup(kind);
    const version = game.state.cards[unit].version;
    const deck = game.state.players.p1.deck.length;
    const hand = game.state.players.p1.hand.length;
    cast(game, blade, unit);
    finishReplacement(game, kind, unit);
    expectSaved(game, kind, unit, version);
    expect(game.state.players.p1.deck).toHaveLength(deck - 2);
    expect(game.state.players.p1.hand).toHaveLength(hand + 1); // Spend Blade, draw two.
    expect(game.state.players.p2.hand).toHaveLength(0);
  });
  it("Highlander's unused protection expires at the end of the turn", () => {
    const { game, unit } = setup("Highlander");
    game.act("p1", { type: "endTurn" });
    game.act("p2", { type: "endTurn" });
    expect(game.state.cards[unit].deathReplacements).toEqual([]);
    cast(game, vengeance, unit);
    expect(game.state.cards[unit].zone).toBe("trash");
  });
  it("an Hourglass played on an earlier turn still saves the next friendly death", () => {
    const game = new RiftboundTestEngine({
      p1: {
        hand: [sources.Hourglass, vengeance],
        board: [...Array.from({ length: 8 }, () => ({ cardId: runes.order })), { cardId: guard }],
      },
    });
    const unit = game.id("p1", guard, "board");
    const gear = game.id("p1", sources.Hourglass, "hand");
    fund(game, sources.Hourglass);
    game.act("p1", { type: "play", card: gear });
    game.act("p1", { type: "endTurn" });
    game.act("p2", { type: "endTurn" });
    cast(game, vengeance, unit);
    expect(game.state.cards[unit]).toMatchObject({ zone: "board", ready: false, damage: 0 });
    expect(game.state.cards[gear].zone).toBe("trash");
  });
});
