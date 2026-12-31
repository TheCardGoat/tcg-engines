import { describe, expect, it } from "vitest";
import {
  RiftboundTestEngine,
  activatedAbilities,
  applyAction,
  keyword,
  might,
  projectGame,
  suggestedActions,
} from "./index.ts";
import type { PlayerFixture } from "./index.ts";
const kayle = "ven-134-166",
  sanction = "ven-035-166",
  hunter = "ven-070-166",
  tome = "ven-054-166",
  jayce = "ven-149-166",
  heimer = "ogn-111-298";
const runes = {
  fury: "ogn-007-298",
  calm: "ogn-042-298",
  mind: "ogn-089-298",
  body: "ogn-126-298",
  chaos: "ogn-166-298",
  order: "ogn-214-298",
};
const resources = () =>
  Object.values(runes).flatMap((cardId) => Array.from({ length: 15 }, () => ({ cardId })));
const setup = (p1: PlayerFixture, p2: PlayerFixture = {}) =>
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
  throw new Error("Unsettled chain");
}
function empower(game: RiftboundTestEngine, id: string, energy = 3) {
  game.energy("p1", energy);
  game.act("p1", { type: "activate", card: id, ability: game.abilityId(id, "empower") });
  settle(game);
}
function castSanction(game: RiftboundTestEngine, unit: string, mode: number) {
  game.energy("p1", 3);
  game.power("p1", runes.calm);
  game.act("p1", {
    type: "play",
    card: game.id("p1", sanction, "hand"),
    modes: [mode],
    targets: [[unit]],
  });
  settle(game);
}
// Core 442–443, 827–828; Vendetta FAQ Kayle and Heimerdinger rulings.
// https://playriftbound.com/en-us/news/rules-and-releases/vendetta-rules-faq-and-clarifications/
// https://cmsassets.rgpub.io/sanity/files/dsfx7636/news_live/5c7946f7c3b8c6e0faff85ab6dadc6d2e721ea94.pdf
describe("Empower and Disempower", () => {
  it("Empower uses the chain, targets nothing, and grants persistent bonuses only on resolution", () => {
    const game = setup({ board: [{ cardId: hunter }] }),
      id = game.id("p1", hunter, "board");
    game.energy("p1", 3);
    game.act("p1", { type: "activate", card: id, ability: game.abilityId(id, "empower") });
    expect(game.state.cards[id].empowermentCount ?? 0).toBe(0);
    expect(might(game.state, game.state.cards[id])).toBe(4);
    expect(game.state.chain.at(-1)?.targets).toEqual([]);
    expect(game.state.players.p1.energy).toBe(0);
    settle(game);
    expect(game.state.cards[id].empowermentCount).toBe(1);
    expect(might(game.state, game.state.cards[id])).toBe(6);
    expect(keyword(game.state, game.state.cards[id], "ganking")).toBe(1);
    expect(keyword(game.state, game.state.cards[id], "empower")).toBe(1);
    game.act("p1", { type: "endTurn" });
    settle(game);
    game.act("p2", { type: "endTurn" });
    settle(game);
    expect(game.state.cards[id].empowermentCount).toBe(1);
    expect(might(game.state, game.state.cards[id])).toBe(6);
    expect(projectGame(game.state, "p2").cards.find((c) => c.id === id)?.empowermentCount).toBe(1);
  });
  it("a normal Empower cannot be activated again and is excluded from legal suggestions", () => {
    const game = setup({ board: [{ cardId: hunter }] }),
      id = game.id("p1", hunter, "board");
    empower(game, id);
    game.energy("p1", 3);
    const before = game.state;
    expect(
      game.attempt("p1", { type: "activate", card: id, ability: game.abilityId(id, "empower") }).ok,
    ).toBe(false);
    expect(game.state).toEqual(before);
    expect(
      [...suggestedActions(game.state, "p1")].some(
        (a) => a.type === "activate" && a.card === id && a.ability === "empower",
      ),
    ).toBe(false);
  });
  it("Empower has normal activation timing", () => {
    const game = setup({ board: [{ cardId: hunter }] }, { hand: ["ogn-095-298"] });
    const id = game.id("p1", hunter, "board");
    game.act("p1", { type: "endTurn" });
    settle(game);
    game.energy("p2", 1);
    game.act("p2", { type: "play", card: game.id("p2", "ogn-095-298", "hand"), targets: [[id]] });
    game.pass();
    game.energy("p1", 3);
    const result = game.attempt("p1", {
      type: "activate",
      card: id,
      ability: game.abilityId(id, "empower"),
    });
    expect(result.ok).toBe(false);
  });
  it("Kayle gains three statuses, and activating at the cap still pays without another empower event", () => {
    const game = setup({ board: [{ cardId: kayle }] }),
      id = game.id("p1", kayle, "board");
    for (let n = 1; n <= 3; n++) {
      empower(game, id);
      expect(game.state.cards[id].empowermentCount).toBe(n);
      expect(might(game.state, game.state.cards[id])).toBe(3 + 2 * n);
      expect(keyword(game.state, game.state.cards[id], "deflect")).toBe(n === 3 ? 3 : 0);
    }
    expect(keyword(game.state, game.state.cards[id], "ganking")).toBe(1);
    empower(game, id);
    expect(game.state.players.p1.energy).toBe(0);
    expect(game.state.cards[id].empowermentCount).toBe(3);
    expect(game.state.events.filter((e) => e.type === "empowered" && e.card === id)).toHaveLength(
      3,
    );
  });
  it("Disempower removes only one of Kayle's statuses; Sanction restores it at end of turn", () => {
    const game = setup({ hand: [sanction], board: [{ cardId: kayle }] }),
      id = game.id("p1", kayle, "board");
    for (let n = 0; n < 3; n++) empower(game, id);
    castSanction(game, id, 1);
    expect(game.state.cards[id].empowermentCount).toBe(2);
    expect(might(game.state, game.state.cards[id])).toBe(7);
    expect(keyword(game.state, game.state.cards[id], "deflect")).toBe(0);
    expect(keyword(game.state, game.state.cards[id], "ganking")).toBe(0);
    game.act("p1", { type: "endTurn" });
    settle(game);
    expect(game.state.cards[id].empowermentCount).toBe(3);
    expect(might(game.state, game.state.cards[id])).toBe(9);
  });
  it("Sanction may empower an already empowered unit without a second event, then disempowers it", () => {
    const game = setup({ hand: [sanction], board: [{ cardId: hunter }] }),
      id = game.id("p1", hunter, "board");
    empower(game, id);
    castSanction(game, id, 0);
    expect(game.state.cards[id].empowermentCount).toBe(1);
    expect(game.state.events.filter((e) => e.type === "empowered" && e.card === id)).toHaveLength(
      1,
    );
    game.act("p1", { type: "endTurn" });
    settle(game);
    expect(game.state.cards[id].empowermentCount).toBe(0);
    expect(might(game.state, game.state.cards[id])).toBe(4);
  });
  it("Sanction's disempower mode cannot select an unempowered unit", () => {
    const game = setup({ hand: [sanction], board: [{ cardId: hunter }] }),
      id = game.id("p1", hunter, "board");
    game.energy("p1", 3);
    game.power("p1", runes.calm);
    expect(
      game.attempt("p1", {
        type: "play",
        card: game.id("p1", sanction, "hand"),
        modes: [1],
        targets: [[id]],
      }).ok,
    ).toBe(false);
  });
  it("returning and replaying a unit clears its status and does not inherit Sanction's delayed change", () => {
    const game = setup({ hand: [sanction, "ogn-104-298"], board: [{ cardId: hunter }] }),
      id = game.id("p1", hunter, "board");
    castSanction(game, id, 0);
    game.energy("p1", 2);
    game.power("p1", runes.mind);
    game.act("p1", { type: "play", card: game.id("p1", "ogn-104-298", "hand"), targets: [[id]] });
    settle(game);
    expect(game.state.cards[id]).toMatchObject({ zone: "hand", empowermentCount: 0 });
    game.energy("p1", 3);
    game.power("p1", runes.body);
    game.act("p1", { type: "play", card: id });
    empower(game, id);
    game.act("p1", { type: "endTurn" });
    settle(game);
    expect(game.state.cards[id].empowermentCount).toBe(1);
  });
  it("a pending Empower does not empower a returned source's new incarnation", () => {
    const game = setup({ hand: ["ogn-104-298"], board: [{ cardId: hunter }] }),
      id = game.id("p1", hunter, "board");
    game.energy("p1", 5);
    game.power("p1", runes.mind);
    game.act("p1", { type: "activate", card: id, ability: game.abilityId(id, "empower") });
    game.act("p1", { type: "play", card: game.id("p1", "ogn-104-298", "hand"), targets: [[id]] });
    settle(game);
    expect(game.state.cards[id]).toMatchObject({ zone: "hand", empowermentCount: 0 });
  });
  it("discard is a cost of Punching Poro's Empower and does not target the discarded card", () => {
    const poro = "ven-007-166",
      game = setup({ hand: [hunter], board: [{ cardId: poro }] }),
      id = game.id("p1", poro, "board"),
      payment = game.id("p1", hunter, "hand");
    expect(
      game.attempt("p1", { type: "activate", card: id, ability: game.abilityId(id, "empower") }).ok,
    ).toBe(false);
    game.act("p1", {
      type: "activate",
      card: id,
      ability: game.abilityId(id, "empower"),
      costs: [[payment]],
    });
    expect(game.state.cards[payment].zone).toBe("trash");
    expect(game.state.chain.at(-1)?.targets).toEqual([]);
    settle(game);
    expect(might(game.state, game.state.cards[id])).toBe(3);
  });
  it.each([tome, "ven-087-166"])(
    "%s requires Disempower and exhaust as costs before its effect",
    (gear) => {
      const game = setup({ board: [{ cardId: gear }] }),
        id = game.id("p1", gear, "board");
      game.energy("p1", 1);
      expect(game.attempt("p1", { type: "activate", card: id, ability: 1, costs: [[id]] }).ok).toBe(
        false,
      );
      empower(game, id, 0);
      expect(game.state.cards[id]).toMatchObject({ ready: false, empowermentCount: 1 });
      game.act("p1", { type: "endTurn" });
      settle(game);
      game.act("p2", { type: "endTurn" });
      settle(game);
      game.energy("p1", 1);
      game.act("p1", { type: "activate", card: id, ability: 1, costs: [[id]] });
      expect(game.state.cards[id]).toMatchObject({ empowermentCount: 0, ready: false });
      expect(game.state.players.p1.energy).toBe(0);
      const before = game.state,
        action = { type: "pass" as const };
      expect(applyAction(JSON.parse(JSON.stringify(before)), before.priority, action)).toEqual(
        applyAction(before, before.priority, action),
      );
      const deck = game.state.players.p1.deck.length;
      settle(game);
      if (gear === tome) expect(game.state.players.p1.deck).toHaveLength(deck - 1);
      else
        expect(game.state.cards[game.id("p1", "token:mech", "board")]).toMatchObject({
          location: "p1:base",
          ready: false,
        });
    },
  );
  it.each([false, true])(
    "Heimerdinger's borrowed dependent ability checks Heimerdinger (empowered=%s), not Jayce",
    (enabled) => {
      const game = setup({
          legend: jayce,
          hand: [sanction],
          board: [
            { cardId: heimer },
            { cardId: "ogn-032-298", ready: false },
            { cardId: "ogn-032-298", ready: false },
          ],
        }),
        id = game.id("p1", heimer, "board"),
        gears = game.ids("p1", "ogn-032-298", "board");
      if (enabled) castSanction(game, id, 0);
      const ability = activatedAbilities(game.state, game.state.cards[id]).find(
        (a) => a.ability.condition === "sourceEmpowered",
      );
      expect(ability).toBeDefined();
      if (!ability) throw new Error("Missing copied dependent ability");
      game.energy("p1", 1);
      const action = { type: "activate" as const, card: id, ability: ability.id, targets: [gears] };
      if (!enabled) expect(game.attempt("p1", action).ok).toBe(false);
      else {
        game.act("p1", action);
        settle(game);
        expect(gears.every((g) => game.state.cards[g].ready)).toBe(true);
      }
      expect(game.state.cards[game.id("p1", jayce, "legend")].empowermentCount ?? 0).toBe(0);
    },
  );
  it("a legend's Empower uses universal Power and unlocks its own dependent ability", () => {
    const game = setup({
        legend: jayce,
        board: [
          { cardId: tome, ready: false },
          { cardId: tome, ready: false },
        ],
      }),
      id = game.id("p1", jayce, "legend"),
      gears = game.ids("p1", tome, "board");
    game.power("p1", runes.fury);
    game.power("p1", runes.order);
    empower(game, id, 2);
    expect(game.state.cards[id].empowermentCount).toBe(1);
    game.energy("p1", 1);
    game.act("p1", { type: "activate", card: id, ability: "native:empowered:0", targets: [gears] });
    settle(game);
    expect(gears.every((g) => game.state.cards[g].ready)).toBe(true);
  });
  it("Sanction restores a binary status after its disempower instruction changes target eligibility", () => {
    const game = setup({ hand: [sanction], board: [{ cardId: hunter }] }),
      id = game.id("p1", hunter, "board");
    empower(game, id);
    castSanction(game, id, 1);
    expect(game.state.cards[id].empowermentCount).toBe(0);
    expect(game.state.delayedTriggers).toHaveLength(1);
    game.act("p1", { type: "endTurn" });
    settle(game);
    expect(game.state.cards[id].empowermentCount).toBe(1);
  });
  it.each(["ven-014-166", "ven-030-166"])(
    "%s's dependent keywords turn on and off with its status",
    (cardId) => {
      const game = setup({ hand: [sanction], board: [{ cardId }] }),
        id = game.id("p1", cardId, "board");
      const name = cardId === "ven-014-166" ? "assault" : "shield";
      expect(keyword(game.state, game.state.cards[id], name)).toBe(0);
      if (cardId === "ven-014-166") game.power("p1", runes.fury);
      empower(game, id, cardId === "ven-014-166" ? 2 : 3);
      expect(keyword(game.state, game.state.cards[id], name)).toBe(3);
      expect(keyword(game.state, game.state.cards[id], "deflect")).toBe(
        cardId === "ven-030-166" ? 1 : 0,
      );
      castSanction(game, id, 1);
      expect(keyword(game.state, game.state.cards[id], name)).toBe(0);
    },
  );
  it.each(["ven-151-166", "ven-153-166"])(
    "%s observes its controller empowering an enemy and can pay Disempower",
    (legend) => {
      const game = setup(
          { legend, hand: [sanction] },
          { board: [{ cardId: hunter, location: "battlefield:0", ready: false }] },
        ),
        id = game.id("p1", legend, "legend"),
        enemy = game.id("p2", hunter, "board");
      castSanction(game, enemy, 0);
      expect(game.state.cards[id].empowermentCount).toBe(1);
      expect(game.state.events.filter((e) => e.type === "empowered" && e.card === id)).toHaveLength(
        1,
      );
      if (legend === "ven-153-166") game.power("p1", runes.fury);
      game.act("p1", { type: "activate", card: id, ability: 0, costs: [[id]], targets: [[enemy]] });
      expect(game.state.cards[id]).toMatchObject({ empowermentCount: 0, ready: false });
      settle(game);
      if (legend === "ven-151-166") expect(might(game.state, game.state.cards[enemy])).toBe(4);
      else expect(game.state.cards[enemy].ready).toBe(true);
    },
  );
  it("empowering a unit does not trigger the opposing player's Soul's Reflection", () => {
    const game = setup(
        { hand: [sanction], board: [{ cardId: hunter }] },
        { legend: "ven-151-166" },
      ),
      id = game.id("p1", hunter, "board");
    castSanction(game, id, 0);
    expect(game.state.cards[game.id("p2", "ven-151-166", "legend")].empowermentCount ?? 0).toBe(0);
  });

  it("a resolved Empower stays with a unit when it moves and when control changes", () => {
    const game = setup({ board: [{ cardId: hunter }] }, { hand: ["ogn-203-298"] }),
      id = game.id("p1", hunter, "board");
    empower(game, id);
    game.act("p1", { type: "move", cards: [id], destination: "battlefield:0" });
    game.pass();
    game.pass();
    settle(game);
    expect(game.state.cards[id].empowermentCount).toBe(1);
    game.act("p1", { type: "endTurn" });
    settle(game);
    game.energy("p2", 8);
    game.power("p2", runes.chaos, 3);
    game.act("p2", { type: "play", card: game.id("p2", "ogn-203-298", "hand"), targets: [[id]] });
    settle(game);
    expect(game.state.cards[id]).toMatchObject({ controller: "p2", empowermentCount: 1 });
    expect(might(game.state, game.state.cards[id])).toBe(6);
  });
  it("a borrowed dependent ability remains on the chain after its source is disempowered", () => {
    const game = setup({
        legend: jayce,
        hand: [sanction, sanction],
        board: [{ cardId: heimer }, { cardId: tome, ready: false }, { cardId: tome, ready: false }],
      }),
      id = game.id("p1", heimer, "board"),
      gears = game.ids("p1", tome, "board");
    castSanction(game, id, 0);
    const ability = activatedAbilities(game.state, game.state.cards[id]).find(
      (a) => a.ability.condition === "sourceEmpowered",
    );
    if (!ability) throw new Error("Missing dependent ability");
    game.energy("p1", 1);
    game.act("p1", { type: "activate", card: id, ability: ability.id, targets: [gears] });
    castSanction(game, id, 1);
    expect(game.state.cards[id].empowermentCount).toBe(0);
    expect(gears.every((g) => game.state.cards[g].ready)).toBe(true);
  });
});
