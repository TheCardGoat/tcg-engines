import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction, keyword, might, suggestedActions } from "./index.ts";
import type { PlayerFixture, PlayerId } from "./index.ts";
const runes = {
  fury: "ogn-007-298",
  calm: "ogn-042-298",
  mind: "ogn-089-298",
  body: "ogn-126-298",
  chaos: "ogn-166-298",
  order: "ogn-214-298",
};
const resources = () =>
  Object.values(runes).flatMap((cardId) => Array.from({ length: 12 }, () => ({ cardId })));
const setup = (p1: PlayerFixture = {}, p2: PlayerFixture = {}) =>
  new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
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
function cast(
  game: RiftboundTestEngine,
  id: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  const cost = getGameplayCard(id).cost;
  game.energy(player, cost.energy);
  if (cost.power) game.power(player, runes[cost.domains[0]], cost.power);
  game.act(player, { type: "play", card: game.id(player, id, "hand"), targets });
}
const dust = "unl-070-219",
  axe = "sfd-186-221",
  unit = "ogn-219-298";
// https://playriftbound.com/en-us/news/rules-and-releases/unleashed-rules-faq-and-clarifications/
describe("Unleashed FAQ: granted text on attached Equipment", () => {
  it.each(["sfd-095-221", axe])(
    "Temporary granted to attached %s triggers once, before scoring",
    (gearId) => {
      const game = setup({
        hand: [dust],
        board: [{ cardId: gearId }, { cardId: unit, location: "battlefield:0" }],
      });
      const gear = game.id("p1", gearId, "board"),
        host = game.id("p1", unit, "board");
      game.power("p1", runes.body);
      game.act("p1", { type: "activate", card: gear, ability: 0, targets: [[host]] });
      settle(game);
      expect(keyword(game.state, game.state.cards[gear], "temporary")).toBe(0);
      expect(keyword(game.state, game.state.cards[gear], "temporary", true)).toBe(
        gearId === axe ? 1 : 0,
      );
      cast(game, dust, [[gear]]);
      settle(game);
      expect(keyword(game.state, game.state.cards[gear], "temporary")).toBe(1);
      game.act("p1", { type: "endTurn" });
      settle(game);
      expect(game.state.cards[gear].zone).toBe("board");
      game.act("p2", { type: "endTurn" });
      expect(game.state.phase).toBe("start");
      expect(game.state.chain).toHaveLength(1);
      expect(game.state.players.p1.points).toBe(0);
      settle(game);
      expect(game.state.cards[gear].zone).toBe("trash");
      expect(game.state.cards[host].zone).toBe("board");
      expect(game.state.players.p1.points).toBe(1);
    },
  );
});
const dredge = "ven-049-166",
  abandon = "unl-131-219",
  rebuttal = "ven-152-166";
// https://playriftbound.com/en-us/news/rules-and-releases/vendetta-rules-faq-and-clarifications/
describe("Vendetta FAQ: Flow and finalized spell ownership", () => {
  it("a hand cast goes to trash; its Flow replay pays again, draws, and is banished", () => {
    const game = setup({ hand: [dredge] }),
      spell = game.id("p1", dredge, "hand");
    cast(game, dredge);
    settle(game);
    expect(game.state.cards[spell].zone).toBe("trash");
    game.energy("p1", 2);
    expect(
      [...suggestedActions(game.state, "p1")].some((a) => a.type === "play" && a.card === spell),
    ).toBe(true);
    game.act("p1", { type: "play", card: spell });
    expect(game.state.players.p1.energy).toBe(0);
    expect(game.state.cards[spell].banishOnChainExit).toBe("p1");
    settle(game);
    expect(game.state.cards[spell].zone).toBe("banished");
    expect(game.state.players.p1.deck).toHaveLength(18);
    expect(game.attempt("p1", { type: "play", card: spell }).ok).toBe(false);
  });
  it("Flow changes permission and base cost, but does not grant Reaction timing", () => {
    const game = setup(
      { trash: [dredge, "ven-003-166"], board: [{ cardId: "sfd-095-221" }] },
      { hand: ["ogn-095-298"], board: [{ cardId: unit }] },
    );
    const brittle = game.id("p1", "ven-003-166", "trash");
    game.energy("p1", 2);
    game.power("p1", runes.fury);
    const action = {
      type: "play" as const,
      card: brittle,
      targets: [[game.id("p1", "sfd-095-221", "board")]],
    };
    const before = game.state;
    expect(game.attempt("p1", action).ok).toBe(false);
    expect(game.state).toEqual(before);
    game.energy("p1", 2);
    game.act("p1", action);
    settle(game);
    expect(game.state.cards[brittle].zone).toBe("banished");
    game.act("p1", { type: "endTurn" });
    settle(game);
    cast(game, "ogn-095-298", [[game.id("p2", unit, "board")]], "p2");
    game.pass();
    game.energy("p1", 2);
    expect(game.attempt("p1", { type: "play", card: game.id("p1", dredge, "trash") }).ok).toBe(
      false,
    );
  });
  it.each(["hand", "trash"] as const)(
    "Abandon counters a spell cast from %s and still Predicts",
    (origin) => {
      const game = setup({ [origin]: [dredge] }, { hand: [abandon] }),
        spell = game.id("p1", dredge, origin);
      game.energy("p1", 2);
      game.act("p1", { type: "play", card: spell });
      game.pass();
      cast(game, abandon, [[spell]], "p2");
      settle(game);
      expect(game.state.cards[spell].zone).toBe(origin === "trash" ? "banished" : "hand");
      expect(game.state.prompt).toMatchObject({ type: "cards", player: "p2", reason: "predict" });
      game.act("p2", { type: "chooseCards", cards: [] });
      settle(game);
      expect(game.state.players.p1.deck).toHaveLength(20);
      expect(game.state.players.p1.finalized).toBe(1);
      expect(game.state.players.p1.played).toBe(0);
    },
  );
  it("a stolen Flow spell resolves for its new controller and banishes for its owner", () => {
    const game = setup({ trash: [dredge] }, { hand: [rebuttal] }),
      spell = game.id("p1", dredge, "trash");
    game.energy("p1", 2);
    game.act("p1", { type: "play", card: spell });
    game.pass();
    cast(game, rebuttal, [[spell]], "p2");
    settle(game);
    expect(game.state.prompt?.type).toBe("effectPayment");
    game.power("p2", runes.order);
    game.act("p2", { type: "payEffect", pay: true });
    settle(game);
    expect(game.state.prompt?.type).toBe("spellChoices");
    game.act("p2", { type: "keepChoices" });
    settle(game);
    expect(game.state.cards[spell]).toMatchObject({
      zone: "banished",
      owner: "p1",
      controller: "p1",
    });
    expect(game.state.players.p1).toMatchObject({ finalized: 1, played: 0 });
    expect(game.state.players.p2).toMatchObject({ finalized: 1, played: 2 });
    expect(game.state.players.p2.deck).toHaveLength(19);
    expect(game.state.players.p1.deck).toHaveLength(20);
  });
  it("a serialized Flow chain item retains its departure replacement", () => {
    const game = setup({ trash: [dredge] }),
      spell = game.id("p1", dredge, "trash");
    game.energy("p1", 2);
    game.act("p1", { type: "play", card: spell });
    const original = game.state,
      restored = JSON.parse(JSON.stringify(original));
    const action = { type: "pass" as const };
    expect(applyAction(restored, restored.priority, action)).toEqual(
      applyAction(original, original.priority, action),
    );
  });
});

// https://playriftbound.com/en-us/news/organizedplay/radiance-rules-faq-and-clarifications/
describe("Radiance FAQ (October 26): replacement referents and replay control", () => {
  it.each([
    { spell: "ogn-134-298", available: 1, channels: 1, draw: 0 },
    { spell: "ogn-138-298", available: 2, channels: 2, draw: 0 },
    { spell: "ogn-134-298", available: 2, channels: 2, draw: 0 },
    { spell: "ogn-138-298", available: 3, channels: 3, draw: 0 },
    { spell: "ogn-138-298", available: 1, channels: 1, draw: 1 },
    { spell: "ogn-134-298", available: 0, channels: 0, draw: 1 },
  ])(
    "Wyvern + $spell with $available runes: $channels channels, $draw draws",
    ({ spell, available, channels, draw }) => {
      const game = setup({
        hand: [spell],
        runeDeck: Array.from({ length: available }, () => runes.body),
        board: [{ cardId: "rad-092-167" }],
      });
      const original = game.state.players.p1.runeDeck;
      cast(game, spell);
      settle(game);
      expect(game.state.events.filter((e) => e.type === "channel")).toHaveLength(channels);
      expect(
        original.every(
          (id) => game.state.cards[id].zone === "board" && !game.state.cards[id].ready,
        ),
      ).toBe(true);
      expect(game.state.players.p1.deck).toHaveLength(20 - draw);
    },
  );
  it("a stolen Ekko replays ready to the activator's base with its ownership preserved", () => {
    const ekko = "rad-021-167",
      possession = "ogn-203-298";
    const game = setup(
      { hand: [possession, unit] },
      { board: [{ cardId: ekko, location: "battlefield:0" }] },
    );
    const target = game.id("p2", ekko, "board");
    cast(game, possession, [[target]]);
    settle(game);
    expect(game.state.cards[target]).toMatchObject({
      owner: "p2",
      controller: "p1",
      location: "p1:base",
    });
    const before = game.state.cards[target].version;
    game.energy("p1", 1);
    game.power("p1", runes.fury);
    game.act("p1", {
      type: "activate",
      card: target,
      ability: 0,
      costs: [[game.id("p1", unit, "hand")]],
    });
    settle(game);
    expect(game.state.prompt).toMatchObject({ type: "finalizePlay", player: "p1" });
    game.act("p1", { type: "play", card: target });
    settle(game);
    expect(game.state.cards[target]).toMatchObject({
      owner: "p2",
      controller: "p1",
      zone: "board",
      location: "p1:base",
      ready: true,
    });
    expect(game.state.cards[target].version).toBeGreaterThan(before);
    expect(game.state.players.p1.trash).toContain(game.id("p1", unit, "trash"));
    expect(game.state.players.p2.finalized).toBe(0);
  });
});

describe("Vendetta FAQ: finalization differs from resolution", () => {
  it("Rebuttal triggers Student twice but discounts Battering Ram only once", () => {
    const student = "ogn-103-298",
      ram = "sfd-012-221",
      tome = "ogn-032-298",
      stupefy = "ogn-095-298";
    const game = setup(
      { hand: [rebuttal, ram], board: [{ cardId: student }, { cardId: tome }] },
      { hand: [stupefy], board: [{ cardId: unit }] },
    );
    game.act("p1", { type: "activate", card: game.id("p1", tome, "board"), ability: 0 });
    game.pass();
    cast(game, stupefy, [[game.id("p2", unit, "board")]], "p2");
    const spell = game.id("p2", stupefy, "chain");
    game.pass();
    cast(game, rebuttal, [[spell]]);
    settle(game);
    game.power("p1", runes.order);
    game.act("p1", { type: "payEffect", pay: true });
    settle(game);
    game.act("p1", { type: "keepChoices" });
    settle(game);
    expect(might(game.state, game.state.cards[game.id("p1", student, "board")])).toBe(4);
    expect(game.state.players.p2).toMatchObject({ finalized: 1, played: 0 });
    expect(game.state.players.p1).toMatchObject({ finalized: 1, played: 2 });
    game.energy("p1", 3);
    expect(game.attempt("p1", { type: "play", card: game.id("p1", ram, "hand") }).ok).toBe(false);
    game.energy("p1", 1);
    game.act("p1", { type: "play", card: game.id("p1", ram, "hand") });
    expect(game.state.players.p1.energy).toBe(0);
  });
  it("Rebuttal can decline its optional payment even with Power available", () => {
    const game = setup({ hand: [dredge] }, { hand: [rebuttal] });
    cast(game, dredge);
    const spell = game.id("p1", dredge, "chain");
    game.pass();
    cast(game, rebuttal, [[spell]], "p2");
    settle(game);
    game.power("p2", runes.order);
    game.act("p2", { type: "payEffect", pay: false });
    settle(game);
    expect(game.state.cards[spell].zone).toBe("trash");
    expect(game.state.players.p2.power.order).toBe(1);
    expect(game.state.players.p1.deck).toHaveLength(20);
  });
});

describe("Flow spells retain their normal instructions", () => {
  it.each(["ven-012-166", "ven-081-166"])("%s resolves its unit effect from trash", (id) => {
    const game = setup({ trash: [id], board: [{ cardId: unit, ready: false }] }),
      spell = game.id("p1", id, "trash"),
      target = game.id("p1", unit, "board");
    const cost = getGameplayCard(id).behavior!.flow![0];
    game.energy("p1", cost.energy);
    if (cost.power) game.power("p1", runes.fury);
    game.act("p1", { type: "play", card: spell, targets: [[target]] });
    settle(game);
    expect(game.state.cards[spell].zone).toBe("banished");
    if (id === "ven-012-166") {
      expect(game.state.cards[target].ready).toBe(true);
      expect(keyword(game.state, game.state.cards[target], "assault")).toBe(3);
    } else expect(might(game.state, game.state.cards[target])).toBe(10);
    game.act("p1", { type: "endTurn" });
    settle(game);
    expect(might(game.state, game.state.cards[target])).toBe(4);
    expect(keyword(game.state, game.state.cards[target], "assault")).toBe(0);
  });
  it("Iterative Design uses its Flow cost and plays an exhausted Mech", () => {
    const id = "ven-051-166",
      game = setup({ trash: [id] }),
      spell = game.id("p1", id, "trash");
    game.energy("p1", 2);
    game.power("p1", runes.mind);
    game.act("p1", { type: "play", card: spell });
    settle(game);
    game.act("p1", { type: "chooseLocation", location: "p1:base" });
    settle(game);
    const token = game.id("p1", "token:mech", "board");
    expect(game.state.cards[token]).toMatchObject({ ready: false, location: "p1:base" });
    expect(might(game.state, game.state.cards[token])).toBe(3);
    expect(game.state.cards[spell].zone).toBe("banished");
  });
  it("Twilight Step pays its Flow cost and moves the chosen small unit", () => {
    const id = "ven-105-166",
      small = "ogn-044-298",
      game = setup({ trash: [id] }, { board: [{ cardId: small }] }),
      spell = game.id("p1", id, "trash"),
      target = game.id("p2", small, "board");
    game.energy("p1", 4);
    game.power("p1", runes.chaos);
    game.act("p1", {
      type: "play",
      card: spell,
      targets: [[target]],
      destinations: ["battlefield:0"],
    });
    settle(game);
    expect(game.state.cards[target]).toMatchObject({ location: "battlefield:0", ready: true });
    expect(game.state.cards[spell].zone).toBe("banished");
    expect(game.state.players.p1.energy).toBe(0);
  });
});
