import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction, suggestedActions } from "./index.ts";
import type { CardInstance, PlayerFixture, PlayerId } from "./index.ts";
function replacements(card: CardInstance) {
  return [
    ...(card.nextDamagePreventions ?? []).map((entry) => ({
      ...entry,
      kind: entry.remaining === undefined ? "nextDamage" : "preventAmount",
    })),
    ...(card.damageDoublings ?? []).map((entry) => ({
      ...entry,
      kind: "double",
      remaining: undefined,
    })),
  ];
}
const trap = "unl-013-219",
  barrier = "ven-126-166",
  guard = "ogn-219-298",
  small = "ogn-044-298",
  big = "ogn-088-298",
  hit = "ogn-005-298",
  counter = "sfd-194-221",
  retreat = "ogn-104-298";
const runes = {
  fury: "ogn-007-298",
  calm: "ogn-042-298",
  mind: "ogn-089-298",
  body: "ogn-126-298",
  chaos: "ogn-166-298",
  order: "ogn-214-298",
};
function setup(
  p1: PlayerFixture = {},
  p2: PlayerFixture = {},
  fields = ["ogn-297-298", "ogn-297-298"],
) {
  const resources = () =>
    Object.values(runes).flatMap((cardId) => Array.from({ length: 12 }, () => ({ cardId })));
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    fields,
  );
}
function settle(game: RiftboundTestEngine) {
  for (let i = 0; i < 100; i++) {
    const s = game.state;
    if (s.prompt?.type === "orderTriggers")
      game.act(s.prompt.player, { type: "orderTriggers", ids: s.prompt.ids });
    else if (s.prompt || (!s.chain.length && (!s.showdown || s.showdown.combat))) return;
    else game.pass();
  }
  throw new Error("Unsettled chain");
}
function cast(
  game: RiftboundTestEngine,
  id: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  if (game.state.priority !== player) game.pass();
  const cost = getGameplayCard(id).cost;
  game.energy(player, cost.energy);
  if (cost.power) game.power(player, runes[cost.domains[0]], cost.power);
  game.act(player, { type: "play", card: game.id(player, id, "hand"), targets });
  settle(game);
}
function beginCombat(game: RiftboundTestEngine, attacker: string) {
  game.act("p1", { type: "move", cards: [attacker], destination: "battlefield:0" });
  settle(game);
  game.pass();
  game.pass();
  expect(game.state.prompt?.type).toBe("damage");
}
function choose(game: RiftboundTestEngine, kind: string) {
  const prompt = game.state.prompt;
  if (prompt?.type !== "damageReplacement") throw new Error("Expected damage replacement choice");
  const option = prompt.options.find(
    (o) => o.kind === (kind === "preventAmount" ? "nextDamage" : kind),
  );
  if (!option) throw new Error(`Missing ${kind}`);
  game.act(prompt.player, { type: "chooseDamageReplacement", replacement: option.id });
}
// Vendetta FAQ: Ki Barrier + Lotus Trap; Core 438, 467.2.c.4.a–5.
describe("ordered damage doubling and finite prevention", () => {
  it.each(["preventAmount", "double"])("the FAQ's 4-Might combat applies %s first", (kind) => {
    const game = setup(
      { hand: [barrier, trap], board: [{ cardId: guard }] },
      { board: [{ cardId: guard, location: "battlefield:0" }] },
    );
    const unit = game.id("p1", guard, "board"),
      enemy = game.id("p2", guard, "board");
    cast(game, barrier, [[unit]]);
    cast(game, trap, [[unit]]);
    beginCombat(game, unit);
    game.act("p1", { type: "assignDamage", order: [enemy] });
    game.act("p2", { type: "assignDamage", order: [unit] });
    expect(game.state.prompt).toMatchObject({
      type: "damageReplacement",
      player: "p1",
      unit,
      amount: 4,
    });
    choose(game, kind);
    settle(game);
    expect(
      game.state.events
        .filter((e) => e.type === "combatDamage" && e.card === unit)
        .map((e) => e.amount),
    ).toEqual(kind === "preventAmount" ? [] : [1]);
    expect(game.state.cards[unit].zone).toBe("board");
    expect(game.state.cards[unit].damage).toBe(0);
    expect(
      replacements(game.state.cards[unit])
        ?.filter((r) => r.kind === "preventAmount")
        .map((r) => r.remaining),
    ).toEqual(kind === "preventAmount" ? [3] : []);
  });
  it("spends a finite prevention budget across separate hits and prevents only the remaining amount", () => {
    const game = setup({
      hand: [barrier, hit, hit, hit],
      board: [{ cardId: big, location: "battlefield:0" }],
    });
    const target = game.id("p1", big, "board");
    cast(game, barrier, [[target]]);
    for (const remaining of [4, 1]) {
      cast(game, hit, [[target]]);
      expect(game.state.cards[target].damage).toBe(0);
      expect(replacements(game.state.cards[target])).toEqual([
        expect.objectContaining({ kind: "preventAmount", remaining }),
      ]);
    }
    cast(game, hit, [[target]]);
    expect(game.state.cards[target].damage).toBe(2);
    expect(replacements(game.state.cards[target])).toEqual([]);
    expect(
      game.state.events.filter((e) => e.type === "damagePrevented").map((e) => e.amount),
    ).toEqual([3, 3, 1]);
  });
  it("doubles every separate damage event and retains the original damage attribution", () => {
    const flurry = "ogn-133-298";
    const game = setup(
      { hand: [trap, flurry, flurry] },
      { board: [{ cardId: big, location: "battlefield:0" }] },
    );
    const target = game.id("p2", big, "board");
    cast(game, trap, [[target]]);
    cast(game, flurry);
    cast(game, flurry);
    expect(game.state.cards[target]).toMatchObject({ damage: 4, damageBy: { p1: 4 } });
    expect(
      game.state.events
        .filter((e) => e.type === "damage" && e.card === target)
        .map((e) => e.amount),
    ).toEqual([2, 2]);
    expect(replacements(game.state.cards[target])).toHaveLength(1);
  });
  it("includes Bonus Damage before doubling without crediting Lotus Trap with the kill", () => {
    const game = setup(
      { hand: [trap, hit] },
      { board: [{ cardId: big, location: "battlefield:0" }] },
      ["ogn-296-298", "ogn-297-298"],
    );
    const target = game.id("p2", big, "board");
    cast(game, trap, [[target]]);
    cast(game, hit, [[target]]);
    expect(
      game.state.events
        .filter((e) => e.type === "damage" && e.card === target)
        .map((e) => e.amount),
    ).toEqual([8]);
    expect(game.state.cards[target].zone).toBe("trash");
    const death = game.state.events.find((e) => e.type === "killed" && e.card === target);
    expect(death).toMatchObject({ actor: "p1", source: game.id("p1", hit, "trash"), spell: true });
  });
  it("two Lotus Traps each apply once to one event and can both apply to the next event", () => {
    const flurry = "ogn-133-298";
    const game = setup({
      hand: [trap, trap, flurry, flurry],
      board: [{ cardId: big, location: "battlefield:0" }],
    });
    const target = game.id("p1", big, "board");
    cast(game, trap, [[target]]);
    cast(game, trap, [[target]]);
    cast(game, flurry);
    choose(game, "double");
    settle(game);
    expect(game.state.cards[target].damage).toBe(4);
    expect(replacements(game.state.cards[target])).toHaveLength(2);
    cast(game, flurry);
    choose(game, "double");
    settle(game);
    expect(game.state.cards[target].zone).toBe("trash");
    expect(
      game.state.events
        .filter((e) => e.type === "damageDoubled" && e.card === target)
        .map((e) => e.amount),
    ).toEqual([2, 4, 2, 4]);
  });
  it.each(["nextDamage", "double"])(
    "Counter Strike ordered before or after doubling: %s first",
    (kind) => {
      const game = setup({
        hand: [trap, counter, hit, hit],
        board: [{ cardId: big, location: "battlefield:0" }],
      });
      const target = game.id("p1", big, "board");
      cast(game, trap, [[target]]);
      cast(game, counter, [[target]]);
      cast(game, hit, [[target]]);
      choose(game, kind);
      settle(game);
      expect(game.state.cards[target].damage).toBe(0);
      expect(game.state.cards[target].nextDamagePreventions).toEqual([]);
      expect(
        game.state.events.filter((e) => e.type === "damagePrevented").map((e) => e.amount),
      ).toEqual([kind === "nextDamage" ? 3 : 6]);
      cast(game, hit, [[target]]);
      expect(game.state.cards[target].damage).toBe(6);
    },
  );
  it("chooses which finite shield to spend and preserves the other shield", () => {
    const game = setup({
      hand: [barrier, barrier, hit],
      board: [{ cardId: big, location: "battlefield:0" }],
    });
    const target = game.id("p1", big, "board");
    cast(game, barrier, [[target]]);
    cast(game, barrier, [[target]]);
    cast(game, hit, [[target]]);
    const prompt = game.state.prompt;
    if (prompt?.type !== "damageReplacement") throw new Error("Missing replacement choice");
    game.act("p1", { type: "chooseDamageReplacement", replacement: prompt.options[1].id });
    settle(game);
    expect(
      replacements(game.state.cards[target])
        ?.filter((r) => r.kind === "preventAmount")
        .map((r) => r.remaining),
    ).toEqual([7, 4]);
    expect(game.state.cards[target].damage).toBe(0);
  });
  it("the affected controller selects replacement order, rejects invalid decisions and resumes from JSON", () => {
    const game = setup(
      { hand: [barrier, trap, hit] },
      { board: [{ cardId: big, location: "battlefield:0" }] },
    );
    const target = game.id("p2", big, "board");
    cast(game, barrier, [[target]]);
    cast(game, trap, [[target]]);
    cast(game, hit, [[target]]);
    const before = game.state,
      prompt = before.prompt;
    if (prompt?.type !== "damageReplacement") throw new Error("Missing replacement choice");
    expect(prompt.player).toBe("p2");
    const action = {
      type: "chooseDamageReplacement" as const,
      replacement: prompt.options.find((o) => o.kind === "double")!.id,
    };
    expect(game.attempt("p1", action)).toMatchObject({ ok: false, state: before });
    expect(game.attempt("p2", { ...action, replacement: "missing" })).toMatchObject({
      ok: false,
      state: before,
    });
    expect(suggestedActions(before, "p2")).toContainEqual(action);
    const result = applyAction(JSON.parse(JSON.stringify(before)), "p2", action);
    game.act("p2", action);
    expect(JSON.parse(JSON.stringify(result))).toEqual(
      JSON.parse(JSON.stringify({ ok: true, state: game.state })),
    );
    settle(game);
    expect(
      replacements(game.state.cards[target])
        ?.filter((r) => r.kind === "preventAmount")
        .map((r) => r.remaining),
    ).toEqual([1]);
  });
  it("doubles during assignment, spending one raw damage to finish the second 2-Might defender", () => {
    const sprite = "ogn-274-298";
    const game = setup(
      { hand: [trap], board: [{ cardId: sprite }] },
      {
        board: [
          { cardId: small, location: "battlefield:0" },
          { cardId: small, location: "battlefield:0" },
        ],
      },
    );
    const attacker = game.id("p1", sprite, "board"),
      [first, second] = game.ids("p2", small, "board");
    cast(game, trap, [[second]]);
    beginCombat(game, attacker);
    game.act("p1", { type: "assignDamage", order: [first, second] });
    expect(game.state.showdown?.assignments.p1).toEqual({ [first]: 2, [second]: 2 });
    game.act("p2", { type: "assignDamage", order: [attacker] });
    settle(game);
    expect(
      game.state.events
        .filter((e) => e.type === "combatDamage" && e.card === second)
        .map((e) => e.amount),
    ).toEqual([2]);
    expect([first, second].map((id) => game.state.cards[id].zone)).toEqual(["trash", "trash"]);
  });
  it.each(["preventAmount", "double"])(
    "combat lethal allocation uses the chosen %s-first sequence and leaves the correct remainder",
    (kind) => {
      const game = setup(
        { hand: [trap, barrier], board: [{ cardId: big }] },
        {
          board: [
            { cardId: guard, location: "battlefield:0" },
            { cardId: small, location: "battlefield:0" },
          ],
        },
      );
      const attacker = game.id("p1", big, "board"),
        first = game.id("p2", guard, "board"),
        second = game.id("p2", small, "board");
      cast(game, barrier, [[first]]);
      cast(game, trap, [[first]]);
      beginCombat(game, attacker);
      game.act("p1", { type: "assignDamage", order: [first, second] });
      choose(game, kind);
      expect(game.state.showdown?.assignments.p1).toEqual(
        kind === "preventAmount" ? { [first]: 2, [second]: 0 } : { [first]: 5, [second]: 2 },
      );
      expect(game.state.showdown?.excessDamage?.p1).toBe(0);
      game.act("p2", { type: "assignDamage", order: [attacker] });
      settle(game);
      expect(game.state.cards[first].zone).toBe(kind === "preventAmount" ? "board" : "trash");
      expect(game.state.cards[second].zone).toBe(kind === "preventAmount" ? "board" : "trash");
    },
  );
  it("finite prevention consumes the additional combat allocation instead of diverting damage early", () => {
    const game = setup(
      { hand: [barrier], board: [{ cardId: big }] },
      {
        board: [
          { cardId: small, location: "battlefield:0" },
          { cardId: small, location: "battlefield:0" },
        ],
      },
    );
    const attacker = game.id("p1", big, "board"),
      [first, second] = game.ids("p2", small, "board");
    cast(game, barrier, [[first]]);
    beginCombat(game, attacker);
    game.act("p1", { type: "assignDamage", order: [first, second] });
    expect(game.state.showdown?.assignments.p1).toEqual({ [first]: 1, [second]: 0 });
    expect(replacements(game.state.cards[first])).toEqual([]);
  });
  it("uses already marked damage when finding the minimum doubled lethal allocation", () => {
    const game = setup(
      { hand: [trap], board: [{ cardId: guard }] },
      {
        board: [
          { cardId: guard, damage: 2, location: "battlefield:0" },
          { cardId: guard, location: "battlefield:0" },
        ],
      },
    );
    const attacker = game.id("p1", guard, "board"),
      [first, second] = game.ids("p2", guard, "board");
    cast(game, trap, [[first]]);
    beginCombat(game, attacker);
    game.act("p1", { type: "assignDamage", order: [first, second] });
    expect(game.state.showdown?.assignments.p1).toEqual({ [first]: 2, [second]: 3 });
  });
  it("expires both delayed replacements at the end of the turn", () => {
    const game = setup(
      { hand: [barrier, trap], board: [{ cardId: big, location: "battlefield:0" }] },
      { hand: [hit] },
    );
    const target = game.id("p1", big, "board");
    cast(game, barrier, [[target]]);
    cast(game, trap, [[target]]);
    game.act("p1", { type: "endTurn" });
    settle(game);
    expect(replacements(game.state.cards[target])).toEqual([]);
    cast(game, hit, [[target]], "p2");
    expect(game.state.cards[target].damage).toBe(3);
  });
  it("returning and replaying a unit clears both delayed replacements", () => {
    const game = setup({
      hand: [barrier, trap, retreat, hit],
      board: [
        { cardId: guard, location: "battlefield:0" },
        { cardId: small, location: "battlefield:0" },
      ],
    });
    const target = game.id("p1", guard, "board");
    cast(game, barrier, [[target]]);
    cast(game, trap, [[target]]);
    cast(game, retreat, [[target]]);
    expect(replacements(game.state.cards[target])).toEqual([]);
    game.energy("p1", 4);
    game.act("p1", { type: "play", card: target, location: "battlefield:0" });
    settle(game);
    cast(game, hit, [[target]]);
    expect(game.state.cards[target].damage).toBe(3);
  });
  it.each(["preventAmount", "double"])(
    "the Core example with two prevention remaining applies %s first",
    (kind) => {
      const seeker = "ogn-024-298",
        flurry = "ogn-133-298",
        sprite = "ogn-274-298";
      const game = setup(
        { hand: [barrier, seeker, flurry, trap], board: [{ cardId: sprite }] },
        { board: [{ cardId: small, location: "battlefield:0" }] },
      );
      const attacker = game.id("p1", sprite, "board"),
        target = game.id("p2", small, "board");
      cast(game, barrier, [[target]]);
      cast(game, seeker, [[target]]);
      cast(game, flurry);
      expect(replacements(game.state.cards[target])).toEqual([
        expect.objectContaining({ kind: "preventAmount", remaining: 2 }),
      ]);
      cast(game, trap, [[target]]);
      beginCombat(game, attacker);
      game.act("p1", { type: "assignDamage", order: [target] });
      choose(game, kind);
      expect(game.state.showdown?.assignments.p1).toEqual({
        [target]: kind === "preventAmount" ? 2 : 4,
      });
      game.act("p2", { type: "assignDamage", order: [attacker] });
      settle(game);
      expect(
        game.state.events
          .filter((e) => e.type === "combatDamage" && e.card === target)
          .map((e) => e.amount),
      ).toEqual([kind === "preventAmount" ? 2 : 4]);
    },
  );
  it("a copied unit does not inherit the donor's delayed damage replacements", () => {
    const mirror = "unl-200-219",
      flurry = "ogn-133-298";
    const game = setup({
      hand: [barrier, trap, mirror, flurry],
      board: [{ cardId: big, location: "battlefield:0" }],
    });
    const donor = game.id("p1", big, "board");
    cast(game, barrier, [[donor]]);
    cast(game, trap, [[donor]]);
    cast(game, mirror, [[donor]]);
    const copy = game.id("p1", "unl-t06", "board");
    expect(replacements(game.state.cards[copy])).toEqual([]);
    game.act("p1", { type: "move", cards: [copy], destination: "battlefield:0" });
    settle(game);
    cast(game, flurry);
    choose(game, "preventAmount");
    settle(game);
    expect(game.state.cards[copy].damage).toBe(1);
    expect(game.state.cards[donor].damage).toBe(0);
  });
  it("a vanished target cannot receive a delayed replacement on resolution", () => {
    const game = setup({
      hand: [trap, retreat],
      board: [{ cardId: guard, location: "battlefield:0" }],
    });
    const target = game.id("p1", guard, "board");
    game.energy("p1", 2);
    game.act("p1", { type: "play", card: game.id("p1", trap, "hand"), targets: [[target]] });
    cast(game, retreat, [[target]]);
    expect(game.state.cards[target].zone).toBe("hand");
    expect(replacements(game.state.cards[target])).toEqual([]);
  });
  it("Lotus Trap played from Hidden remains local and doubles the pending enemy spell", () => {
    const game = setup(
      { hand: [trap], board: [{ cardId: big, location: "battlefield:0" }] },
      { hand: [hit], board: [{ cardId: guard, location: "battlefield:1" }] },
    );
    const target = game.id("p1", big, "board"),
      hidden = game.id("p1", trap, "hand"),
      remote = game.id("p2", guard, "board");
    game.power("p1", runes.fury);
    game.act("p1", { type: "hide", card: hidden, location: "battlefield:0" });
    game.act("p1", { type: "endTurn" });
    settle(game);
    game.energy("p2", getGameplayCard(hit).cost.energy);
    game.act("p2", { type: "play", card: game.id("p2", hit, "hand"), targets: [[target]] });
    game.pass();
    expect(game.attempt("p1", { type: "play", card: hidden, targets: [[remote]] }).ok).toBe(false);
    game.act("p1", { type: "play", card: hidden, targets: [[target]] });
    settle(game);
    expect(game.state.cards[target]).toMatchObject({
      zone: "board",
      damage: 6,
      damageBy: { p2: 6 },
    });
    expect(game.state.players.p1.energy).toBe(0);
  });
  it("Elder Dragon's lethal-damage rule includes finite prevention and doubling in assignment", () => {
    const elder = "unl-118-219";
    const game = setup(
      { hand: [barrier, trap], board: [{ cardId: big }, { cardId: elder }] },
      {
        board: [
          { cardId: big, location: "battlefield:0" },
          { cardId: big, location: "battlefield:0" },
        ],
      },
    );
    const attacker = game.id("p1", big, "board"),
      [first, second] = game.ids("p2", big, "board");
    cast(game, barrier, [[first]]);
    cast(game, trap, [[first]]);
    beginCombat(game, attacker);
    game.act("p1", { type: "assignDamage", order: [first, second] });
    const saved = JSON.parse(JSON.stringify(game.state)),
      prompt = game.state.prompt;
    if (prompt?.type !== "damageReplacement") throw new Error("Missing assignment replacement");
    const action = {
      type: "chooseDamageReplacement" as const,
      replacement: prompt.options.find((o) => o.kind === "double")!.id,
    };
    const resumed = applyAction(saved, "p2", action);
    game.act("p2", action);
    expect(JSON.parse(JSON.stringify(resumed))).toEqual(
      JSON.parse(JSON.stringify({ ok: true, state: game.state })),
    );
    expect(game.state.showdown?.assignments.p1).toEqual({ [first]: 1, [second]: 4 });
    game.act("p2", { type: "assignDamage", order: [attacker] });
    settle(game);
    expect([first, second].map((id) => game.state.cards[id].zone)).toEqual(["trash", "trash"]);
  });
  it("countering Lotus Trap leaves no replacement behind", () => {
    const wall = "ogn-064-298";
    const game = setup({
      hand: [trap, wall, hit],
      board: [{ cardId: big, location: "battlefield:0" }],
    });
    const target = game.id("p1", big, "board");
    game.energy("p1", 2);
    game.act("p1", { type: "play", card: game.id("p1", trap, "hand"), targets: [[target]] });
    cast(game, wall, [[game.id("p1", trap, "chain")]]);
    expect(replacements(game.state.cards[target])).toEqual([]);
    cast(game, hit, [[target]]);
    expect(game.state.cards[target].damage).toBe(3);
  });
});
