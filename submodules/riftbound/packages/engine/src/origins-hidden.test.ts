import { testRunes as runeIds, runeBoard } from "./test-fixtures.ts";
import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, might, projectGame, suggestedActions } from "./index.ts";
import type { PlayerFixture, PlayerId } from "./index.ts";
const fields = ["ogn-280-298", "ogn-280-298"];
const guard = "ogn-219-298",
  cub = "ogn-135-298",
  consult = "ogn-083-298";
function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}) {
  return new RiftboundTestEngine(
    {
      p1: {
        ...p1,
        board: [...runeBoard(6), { cardId: guard, location: "battlefield:0" }, ...(p1.board ?? [])],
      },
      p2: { ...p2, board: [...runeBoard(6), ...(p2.board ?? [])] },
    },
    fields,
  );
}
function fund(game: RiftboundTestEngine, cardId: string, player: PlayerId = "p1") {
  const cost = getGameplayCard(cardId).cost;
  game.energy(player, cost.energy);
  if (cost.power) game.power(player, runeIds[cost.domains[0]], cost.power);
}
function hide(game: RiftboundTestEngine, id: string) {
  game.power("p1", runeIds.chaos);
  game.act("p1", { type: "hide", card: id, location: "battlefield:0" });
}
function nextOwnTurn(game: RiftboundTestEngine) {
  game.act("p1", { type: "endTurn" });
  game.act("p2", { type: "endTurn" });
  game.resolveChain();
}
// Origins FAQ questions 17–23; current Core 811–813 also permits hiding from the Champion Zone.
// https://playriftbound.com/en-us/news/rules-and-releases/riftbound-origins-faq/
// https://cmsassets.rgpub.io/sanity/files/dsfx7636/news_live/5c7946f7c3b8c6e0faff85ab6dadc6d2e721ea94.pdf
describe("Origins FAQ: hiding and playing Hidden cards", () => {
  it.each(Object.entries(runeIds))(
    "hides for one %s Power without paying the printed cost or opening a chain",
    (domain, rune) => {
      const game = setup({ hand: [cub] }),
        id = game.id("p1", cub, "hand");
      game.power("p1", rune);
      expect(getGameplayCard(cub).cost.energy).toBeGreaterThan(0);
      game.act("p1", { type: "hide", card: id, location: "battlefield:0" });
      expect(game.state.players.p1).toMatchObject({
        energy: 0,
        power: { [domain]: 0 },
        played: 0,
        finalized: 0,
      });
      expect(game.state.cards[id]).toMatchObject({
        zone: "hidden",
        location: "battlefield:0",
        hiddenTurn: 1,
      });
      expect(game.state.chain).toHaveLength(0);
      expect(game.state.priority).toBe("p1");
      expect(projectGame(game.state, "p1").hidden[0]).toHaveProperty("cardId", cub);
      expect(projectGame(game.state, "p2").hidden[0]).not.toHaveProperty("cardId");
    },
  );
  it("requires a controlled battlefield, Hidden, available capacity, and a Power payment", () => {
    const game = setup({ hand: [cub, consult, guard] }),
      id = game.id("p1", cub, "hand");
    expect(game.attempt("p1", { type: "hide", card: id, location: "battlefield:0" }).ok).toBe(
      false,
    );
    game.power("p1", runeIds.mind, 2);
    const before = game.state;
    expect(game.attempt("p1", { type: "hide", card: id, location: "battlefield:1" }).ok).toBe(
      false,
    );
    expect(
      game.attempt("p1", {
        type: "hide",
        card: game.id("p1", guard, "hand"),
        location: "battlefield:0",
      }).ok,
    ).toBe(false);
    expect(game.state).toEqual(before);
    game.act("p1", { type: "hide", card: id, location: "battlefield:0" });
    const hidden = game.state;
    expect(
      game.attempt("p1", { type: "hide", card: game.id("p1", consult), location: "battlefield:0" })
        .ok,
    ).toBe(false);
    expect(game.state).toEqual(hidden);
  });
  it("can hide a Chosen Champion and play it at its battlefield on a later turn", () => {
    const teemo = "ogn-197-298",
      game = setup({ champion: teemo }),
      id = game.id("p1", teemo, "champion");
    hide(game, id);
    expect(game.state.cards[id].zone).toBe("hidden");
    nextOwnTurn(game);
    game.act("p1", { type: "play", card: id });
    game.resolveChain();
    expect(game.state.cards[id]).toMatchObject({
      zone: "board",
      location: "battlefield:0",
      ready: false,
    });
  });
  it("hiding does not enable Legion, but playing the hidden card on a later turn does", () => {
    const gloryseeker = "ogn-217-298",
      game = setup({ hand: [cub, gloryseeker, gloryseeker] });
    const id = game.id("p1", cub, "hand");
    hide(game, id);
    const first = game.id("p1", gloryseeker, "hand");
    fund(game, gloryseeker);
    game.act("p1", { type: "play", card: first });
    game.resolveChain();
    expect(game.state.cards[first]).toMatchObject({ buff: 0, ready: false });
    nextOwnTurn(game);
    game.act("p1", { type: "play", card: id });
    const second = game.id("p1", gloryseeker, "hand");
    fund(game, gloryseeker);
    game.act("p1", { type: "play", card: second });
    game.resolveChain();
    expect(game.state.cards[second]).toMatchObject({ buff: 1, ready: false });
  });
  it("a movement spell starting combat does not bypass the same-turn Hidden delay", () => {
    const charm = "ogn-043-298";
    const game = setup({ hand: [cub, charm] }, { board: [{ cardId: guard }] });
    const id = game.id("p1", cub, "hand"),
      enemy = game.id("p2", guard, "board");
    hide(game, id);
    fund(game, charm);
    game.act("p1", {
      type: "play",
      card: game.id("p1", charm),
      targets: [[enemy]],
      destinations: ["battlefield:0"],
    });
    game.resolveChain();
    expect(game.state.turn).toBe(1);
    expect(game.state.showdown).toMatchObject({ location: "battlefield:0", combat: true });
    if (game.state.priority !== "p1") game.pass();
    const before = game.state;
    expect(game.attempt("p1", { type: "play", card: id }).ok).toBe(false);
    expect(game.state).toEqual(before);
  });
  it.each(["open", "opponent-chain", "other-battlefield"] as const)(
    "plays a previously hidden unit for free during %s",
    (window) => {
      const game = setup({ hand: [cub] }, { hand: [consult], board: [{ cardId: guard }] });
      const id = game.id("p1", cub, "hand");
      hide(game, id);
      game.act("p1", { type: "endTurn" });
      if (window === "open") {
        game.act("p2", { type: "endTurn" });
        game.resolveChain();
        expect(game.state.chain).toHaveLength(0);
      } else if (window === "opponent-chain") {
        fund(game, consult, "p2");
        game.act("p2", { type: "play", card: game.id("p2", consult) });
        game.pass();
      } else {
        game.act("p2", {
          type: "move",
          cards: [game.id("p2", guard, "board")],
          destination: "battlefield:1",
        });
        game.pass();
        expect(game.state.showdown?.location).toBe("battlefield:1");
      }
      const before = game.state;
      expect(before.players.p1.energy).toBe(0);
      expect(before.players.p1.power).toEqual({});
      expect([...suggestedActions(before, "p1")]).toContainEqual(
        expect.objectContaining({ type: "play", card: id }),
      );
      game.act("p1", { type: "play", card: id });
      expect(game.state.cards[id]).toMatchObject({
        zone: "board",
        location: "battlefield:0",
        ready: false,
      });
      expect(game.state.players.p1.finalized).toBe(1);
      expect(game.state.players.p1.energy).toBe(0);
      expect(game.state.players.p1.power).toEqual({});
      if (window === "opponent-chain") expect(game.state.chain).toHaveLength(1);
      if (window === "other-battlefield")
        expect(game.state.showdown?.location).toBe("battlefield:1");
    },
  );
  it.each([cub, "ogn-077-298"])(
    "a Hidden permanent %s must enter its battlefield rather than base or another controlled battlefield",
    (cardId) => {
      const game = setup({ hand: [cardId], board: [{ cardId: guard, location: "battlefield:1" }] });
      const id = game.id("p1", cardId, "hand");
      hide(game, id);
      nextOwnTurn(game);
      const before = game.state;
      for (const location of ["p1:base", "battlefield:1"] as const)
        expect(game.attempt("p1", { type: "play", card: id, location }).ok).toBe(false);
      expect(game.state).toEqual(before);
      game.act("p1", { type: "play", card: id });
      expect(game.state.events).toContainEqual(
        expect.objectContaining({ type: "played", card: id, location: "battlefield:0" }),
      );
      // Core 149.3 / 323.6 recalls unattached non-Unit gear during cleanup after its entry.
      expect(game.state.cards[id]).toMatchObject({
        zone: "board",
        location: cardId === cub ? "battlefield:0" : "p1:base",
      });
      if (cardId !== cub)
        expect(game.state.events).toContainEqual(
          expect.objectContaining({ type: "recalled", card: id, location: "p1:base" }),
        );
    },
  );
  it("Blastcone Fae's Hidden play trigger rejects base and other-battlefield targets", () => {
    const fae = "ogn-097-298";
    const game = setup({
      hand: [fae],
      board: [{ cardId: guard }, { cardId: guard, location: "battlefield:1" }],
    });
    const id = game.id("p1", fae, "hand");
    hide(game, id);
    nextOwnTurn(game);
    game.act("p1", { type: "play", card: id });
    const [local, base, other] = game.ids("p1", guard, "board");
    for (const target of [base, other])
      expect(game.attempt("p1", { type: "chooseTargets", targets: [[target]] }).ok).toBe(false);
    game.act("p1", { type: "chooseTargets", targets: [[local]] });
    game.resolveChain();
    expect(might(game.state, game.state.cards[local])).toBe(2);
    expect(might(game.state, game.state.cards[base])).toBe(4);
    expect(might(game.state, game.state.cards[other])).toBe(4);
  });
  it("Tideturner's explicit other-location requirement permits a Hidden play target at base", () => {
    const tide = "ogn-199-298",
      game = setup({ hand: [tide], board: [{ cardId: guard }] });
    const id = game.id("p1", tide, "hand"),
      [local, base] = game.ids("p1", guard, "board");
    hide(game, id);
    nextOwnTurn(game);
    game.act("p1", { type: "play", card: id });
    expect(game.attempt("p1", { type: "chooseTargets", targets: [[local]] }).ok).toBe(false);
    game.act("p1", { type: "chooseTargets", targets: [[base]] });
    game.resolveChain();
    expect(game.state.cards[id].location).toBe("p1:base");
    expect(game.state.cards[base].location).toBe("battlefield:0");
  });
  it("Hidden Sprite Call creates its unit at the hidden battlefield even when another battlefield is controlled", () => {
    const spriteCall = "ogn-094-298",
      game = setup({ hand: [spriteCall], board: [{ cardId: guard, location: "battlefield:1" }] });
    const id = game.id("p1", spriteCall, "hand");
    hide(game, id);
    nextOwnTurn(game);
    game.act("p1", { type: "play", card: id });
    game.resolveChain();
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.cards[game.id("p1", "ogn-274-298", "board")]).toMatchObject({
      location: "battlefield:0",
      ready: true,
    });
    expect(game.state.cards[id].zone).toBe("trash");
  });
  it("Hidden on a card in hand does not grant Reaction timing or waive its cost", () => {
    const game = setup({ hand: [cub] }, { hand: [consult] }),
      id = game.id("p1", cub, "hand");
    expect(game.attempt("p1", { type: "play", card: id }).ok).toBe(false);
    game.act("p1", { type: "endTurn" });
    fund(game, consult, "p2");
    game.act("p2", { type: "play", card: game.id("p2", consult) });
    game.pass();
    fund(game, cub);
    expect(game.attempt("p1", { type: "play", card: id }).ok).toBe(false);
    game.resolveChain();
    game.act("p2", { type: "endTurn" });
    game.resolveChain();
    fund(game, cub);
    game.act("p1", { type: "play", card: id, location: "p1:base" });
    expect(game.state.cards[id]).toMatchObject({ zone: "board", location: "p1:base" });
  });
});
