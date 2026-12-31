import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction, definition, might, suggestedActions } from "./index.ts";
import type { PlayerFixture, PlayerId } from "./index.ts";
const form = "ven-116-166",
  stupefy = "ogn-095-298",
  guard = "ogn-219-298",
  big = "ogn-088-298",
  legend = "sfd-205-221",
  discipline = "ogn-058-298",
  blade = "sfd-095-221",
  portal = "sfd-078-221",
  mirror = "unl-200-219",
  glasses = "ven-137-166",
  retreat = "ogn-104-298",
  wall = "ogn-064-298";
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
        hand: [form, stupefy],
        ...p1,
        board: [...resources(), ...(p1.board ?? [{ cardId: guard }])],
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
  zone: "hand" | "trash" = "hand",
) {
  if (game.state.priority !== player) game.pass();
  const cost = getGameplayCard(cardId).cost;
  game.energy(player, cost.energy);
  if (cost.power) game.power(player, runes[cost.domains[0]], cost.power);
  const card = game.id(player, cardId, zone);
  game.act(player, { type: "play", card, targets });
  return card;
}
function cast(game: RiftboundTestEngine, cardId: string, targets: string[][] = []) {
  start(game, cardId, targets);
  game.resolveChain();
}
function crossed(game: RiftboundTestEngine, id: string) {
  return game.state.events.filter((e) => e.type === "becameMighty" && e.card === id);
}
// Vendetta FAQ #29; Core 478.1, 479.1–479.4: evaluate the complete layer result
// atomically. Dragon Form changes base Might, preserving later arithmetic.
// https://playriftbound.com/en-us/news/rules-and-releases/vendetta-rules-faq-and-clarifications/
describe("Dragon Form's temporary base-Might layer", () => {
  it("the FAQ's Stupefy then Dragon Form goes from three to four without ever triggering Grand Duelist", () => {
    const game = setup({ legend, runeDeck: [runes.order] }),
      id = game.id("p1", guard, "board"),
      source = game.id("p1", legend, "legend");
    cast(game, stupefy, [[id]]);
    expect(might(game.state, game.state.cards[id])).toBe(3);
    cast(game, form, [[id]]);
    expect(might(game.state, game.state.cards[id])).toBe(4);
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.chain).toEqual([]);
    expect(game.state.cards[source].ready).toBe(true);
    expect(game.state.players.p1.runeDeck).toHaveLength(1);
    expect(crossed(game, id)).toEqual([]);
  });
  it("a genuine four-to-five crossing offers Grand Duelist only after Dragon Form resolves", () => {
    const game = setup({ legend, runeDeck: [runes.order] }),
      id = game.id("p1", guard, "board"),
      source = game.id("p1", legend, "legend"),
      rune = game.id("p1", runes.order, "runeDeck");
    start(game, form, [[id]]);
    expect(might(game.state, game.state.cards[id])).toBe(4);
    expect(game.state.cards[source].ready).toBe(true);
    game.resolveChain();
    expect(might(game.state, game.state.cards[id])).toBe(5);
    expect(game.state.prompt?.type).toBe("targets");
    game.act("p1", { type: "chooseTargets", targets: [] });
    expect(game.state.cards[source].ready).toBe(false);
    expect(game.state.cards[rune].zone).toBe("runeDeck");
    game.resolveChain();
    expect(game.state.cards[rune]).toMatchObject({ zone: "board", ready: false });
    expect(crossed(game, id)).toHaveLength(1);
  });
  it("an already-Mighty unit becoming five does not cross the threshold again", () => {
    const game = setup({ legend, board: [{ cardId: big }] }),
      id = game.id("p1", big, "board");
    cast(game, form, [[id]]);
    expect(might(game.state, game.state.cards[id])).toBe(5);
    expect(crossed(game, id)).toEqual([]);
    expect(game.state.prompt).toBeUndefined();
  });
  it("keeps buffs, Equipment, and snapshotted negative arithmetic after replacing base Might", () => {
    const game = setup({ board: [{ cardId: guard, buff: 1 }, { cardId: blade }] }),
      id = game.id("p1", guard, "board");
    game.power("p1", runes.body);
    game.act("p1", {
      type: "activate",
      card: game.id("p1", blade, "board"),
      ability: 0,
      targets: [[id]],
    });
    game.resolveChain();
    cast(game, stupefy, [[id]]);
    cast(game, form, [[id]]);
    expect(might(game.state, game.state.cards[id])).toBe(7);
    expect(game.state.cards[id].buff).toBe(1);
    expect(game.state.cards[game.id("p1", blade, "board")].attachedTo?.id).toBe(id);
    game.act("p1", { type: "endTurn" });
    expect(might(game.state, game.state.cards[id])).toBe(7);
  });
  it("positive arithmetic applied before Dragon Form remains additive to the new base", () => {
    const game = setup({ hand: [discipline, form] }),
      id = game.id("p1", guard, "board");
    cast(game, discipline, [[id]]);
    cast(game, form, [[id]]);
    expect(might(game.state, game.state.cards[id])).toBe(7);
  });
  it("a Stupefy response resolves before the base replacement and prevents a false Mighty event", () => {
    const game = setup({ legend }, { hand: [stupefy] }),
      id = game.id("p1", guard, "board");
    start(game, form, [[id]]);
    start(game, stupefy, [[id]], "p2");
    game.resolveChain();
    expect(might(game.state, game.state.cards[id])).toBe(4);
    expect(game.state.prompt).toBeUndefined();
    expect(crossed(game, id)).toEqual([]);
  });
  it("both the replacement and negative arithmetic expire simultaneously without an intermediate five", () => {
    const game = setup({ legend }),
      id = game.id("p1", guard, "board");
    cast(game, stupefy, [[id]]);
    cast(game, form, [[id]]);
    game.act("p1", { type: "endTurn" });
    expect(might(game.state, game.state.cards[id])).toBe(4);
    expect(game.state.cards[id].baseMightThisTurn).toBeUndefined();
    expect(game.state.cards[id].modifiers).toEqual([]);
    expect(crossed(game, id)).toEqual([]);
    expect(game.state.prompt).toBeUndefined();
  });
  it("countering Dragon Form prevents the trait alteration without refunding Energy", () => {
    const game = setup({}, { hand: [wall] }),
      id = game.id("p1", guard, "board"),
      card = start(game, form, [[id]]);
    start(game, wall, [[card]], "p2");
    game.resolveChain();
    expect(might(game.state, game.state.cards[id])).toBe(4);
    expect(game.state.cards[id].baseMightThisTurn).toBeUndefined();
    expect(game.state.players.p1.energy).toBe(0);
    expect(game.state.cards[card].zone).toBe("trash");
  });
  it("a target returned in response is untouched in its new incarnation", () => {
    const game = setup({ hand: [form, retreat] }),
      id = game.id("p1", guard, "board");
    start(game, form, [[id]]);
    cast(game, retreat, [[id]]);
    expect(game.state.cards[id].zone).toBe("hand");
    start(game, guard);
    game.resolveChain();
    expect(might(game.state, game.state.cards[id])).toBe(4);
  });
  it("leaving the board clears an already applied base-Might change before replay", () => {
    const game = setup({ hand: [form, retreat] }),
      id = game.id("p1", guard, "board");
    cast(game, form, [[id]]);
    expect(might(game.state, game.state.cards[id])).toBe(5);
    cast(game, retreat, [[id]]);
    start(game, guard);
    game.resolveChain();
    expect(might(game.state, game.state.cards[id])).toBe(4);
    expect(game.state.cards[id].baseMightThisTurn).toBeUndefined();
  });
  it.each([false, true])(
    "Flow pays three Energy and banishes on chain exit even when countered=%s",
    (countered) => {
      const game = setup({ hand: [], trash: [form] }, { hand: [wall] }),
        id = game.id("p1", guard, "board"),
        card = start(game, form, [[id]], "p1", "trash");
      expect(game.state.players.p1.energy).toBe(0);
      if (countered) start(game, wall, [[card]], "p2");
      game.resolveChain();
      expect(game.state.cards[card].zone).toBe("banished");
      expect(might(game.state, game.state.cards[id])).toBe(countered ? 4 : 5);
    },
  );
  it("Repeat applies the same base value twice, paying its cost without doubling the increase", () => {
    const game = setup({ board: [{ cardId: guard }, { cardId: portal }] }),
      id = game.id("p1", guard, "board");
    game.power("p1", runes.order);
    game.act("p1", { type: "activate", card: game.id("p1", portal, "board"), ability: 0 });
    game.resolveChain();
    game.energy("p1", 6);
    game.act("p1", { type: "play", card: game.id("p1", form), repeat: [0], targets: [[id], [id]] });
    game.resolveChain();
    expect(game.state.players.p1.energy).toBe(0);
    expect(might(game.state, game.state.cards[id])).toBe(5);
    expect(crossed(game, id)).toHaveLength(1);
  });
  it("a copy of an altered unit receives its native Might rather than the temporary base replacement", () => {
    const game = setup({ hand: [form, mirror] }),
      id = game.id("p1", guard, "board");
    cast(game, form, [[id]]);
    cast(game, mirror, [[id]]);
    const copy = Object.values(game.state.cards).find(
      (c) => c.zone === "board" && c.cardId === "unl-t06",
    )!;
    expect(might(game.state, game.state.cards[id])).toBe(5);
    expect(might(game.state, copy)).toBe(4);
    expect(definition(copy).might).toBe(4);
  });
  it("Repeat's two distinct Mighty crossings stay separate events rather than a simultaneous ordering choice", () => {
    const game = setup({
        legend,
        board: [{ cardId: guard }, { cardId: guard }, { cardId: portal }],
      }),
      ids = game.ids("p1", guard, "board");
    game.power("p1", runes.order);
    game.act("p1", { type: "activate", card: game.id("p1", portal, "board"), ability: 0 });
    game.resolveChain();
    game.energy("p1", 6);
    game.act("p1", {
      type: "play",
      card: game.id("p1", form),
      repeat: [0],
      targets: ids.map((id) => [id]),
    });
    game.resolveChain();
    expect(game.state.prompt?.type).toBe("targets");
    expect(new Set(game.state.triggers.map((trigger) => trigger.batch)).size).toBe(2);
    expect(game.state.events.filter((e) => e.type === "becameMighty").map((e) => e.card)).toEqual(
      ids,
    );
    game.act("p1", { type: "chooseTargets", targets: [], payCost: false });
    expect(game.state.prompt?.type).toBe("targets");
    game.act("p1", { type: "chooseTargets", targets: [], payCost: false });
    expect(game.state.prompt).toBeUndefined();
  });
  it("the base replacement applies after a later copy layer, and expires while that copy stays", () => {
    const game = setup({
        hand: [form],
        board: [{ cardId: guard }, { cardId: big }, { cardId: glasses }],
      }),
      id = game.id("p1", guard, "board"),
      donor = game.id("p1", big, "board");
    cast(game, form, [[id]]);
    game.energy("p1", 1);
    game.power("p1", runes.order);
    game.act("p1", {
      type: "activate",
      card: game.id("p1", glasses, "board"),
      ability: 0,
      targets: [[id]],
    });
    game.resolveChain();
    game.act("p1", { type: "chooseCards", cards: [donor] });
    game.resolveChain();
    expect(definition(game.state.cards[id]).might).toBe(8);
    expect(might(game.state, game.state.cards[id])).toBe(5);
    game.act("p1", { type: "endTurn" });
    expect(might(game.state, game.state.cards[id])).toBe(8);
    expect(definition(game.state.cards[id]).id).toBe(big);
  });
  it("casting on an enemy is legal but still requires the target's Deflect payment", () => {
    const irelia = "sfd-057-221",
      game = setup({}, { board: [{ cardId: irelia }] }),
      id = game.id("p2", irelia, "board");
    game.energy("p1", 3);
    const action = { type: "play" as const, card: game.id("p1", form), targets: [[id]] },
      before = game.state;
    expect(game.attempt("p1", action).ok).toBe(false);
    expect(game.state).toEqual(before);
    game.power("p1", runes.order);
    game.act("p1", action);
    game.resolveChain();
    expect(game.state.players.p1.power.order).toBe(0);
    expect(might(game.state, game.state.cards[id])).toBe(5);
  });
  it.each(["noEnergy", "rune", "untargetable"])(
    "rejects %s atomically before finalizing",
    (invalid) => {
      const game = setup({}, { board: [{ cardId: "sfd-105-221" }] }),
        id =
          invalid === "rune"
            ? game.ids("p1", runes.body, "board")[0]
            : invalid === "untargetable"
              ? game.id("p2", "sfd-105-221", "board")
              : game.id("p1", guard, "board");
      if (invalid !== "noEnergy") game.energy("p1", 3);
      const before = game.state;
      expect(
        game.attempt("p1", { type: "play", card: game.id("p1", form), targets: [[id]] }).ok,
      ).toBe(false);
      expect(game.state).toEqual(before);
    },
  );
  it("suggests and resumes the FAQ's layered resolution across a JSON round trip", () => {
    const game = setup({ legend }),
      id = game.id("p1", guard, "board");
    cast(game, stupefy, [[id]]);
    game.energy("p1", 3);
    const action = { type: "play" as const, card: game.id("p1", form), targets: [[id]] };
    expect([...suggestedActions(game.state, "p1")]).toContainEqual(expect.objectContaining(action));
    const result = applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action);
    game.act("p1", action);
    expect(result.ok).toBe(true);
    if (result.ok)
      expect(JSON.parse(JSON.stringify(result.state))).toEqual(
        JSON.parse(JSON.stringify(game.state)),
      );
    for (let i = 0; i < 2; i++) {
      const state = game.state,
        restored = applyAction(JSON.parse(JSON.stringify(state)), state.priority, { type: "pass" });
      game.pass();
      expect(restored.ok).toBe(true);
      if (restored.ok)
        expect(JSON.parse(JSON.stringify(restored.state))).toEqual(
          JSON.parse(JSON.stringify(game.state)),
        );
    }
    expect(might(game.state, game.state.cards[id])).toBe(4);
    expect(crossed(game, id)).toEqual([]);
  });
});
