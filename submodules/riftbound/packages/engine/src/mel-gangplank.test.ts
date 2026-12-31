import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction, might, suggestedActions } from "./index.ts";
import type { PlayerFixture, PlayerId } from "./index.ts";

const mel = "ven-069-166",
  gangplank = "ven-086-166",
  stupefy = "ogn-095-298",
  moonfall = "unl-198-219",
  backOff = "unl-042-219",
  cone = "unl-133-219",
  abandon = "unl-131-219",
  rebuttal = "ven-152-166",
  dredge = "ven-049-166",
  retreat = "ogn-104-298",
  switcheroo = "sfd-145-221",
  sanction = "ven-035-166",
  unit = "ogn-219-298",
  small = "ogn-096-298";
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
function setup(p1: PlayerFixture, p2: PlayerFixture = {}) {
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    ["ogn-297-298", "ogn-297-298"],
  );
}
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
function start(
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
}
function cast(
  game: RiftboundTestEngine,
  id: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  start(game, id, targets, player);
  settle(game);
}
function empower(game: RiftboundTestEngine, cardId: string) {
  if (cardId === gangplank) game.power("p1", runes.body, 2);
  else game.energy("p1", 3);
  game.act("p1", {
    type: "activate",
    card: game.id("p1", cardId, "board"),
    ability: game.abilityId(game.id("p1", cardId, "board"), "empower"),
  });
  settle(game);
}
function strength(game: RiftboundTestEngine, id: string) {
  return might(game.state, game.state.cards[id]);
}

// Official Vendetta FAQ: Mel, Moonfall, Stupefy, Abandon, Rebuttal, and Gangplank.
// https://playriftbound.com/en-us/news/rules-and-releases/vendetta-rules-faq-and-clarifications/
// Gangplank's +3 lasts this turn (erratum, not the imported printed wording).
// https://playriftbound.com/en-us/news/announcements/vendetta-errata-updates/
describe("Mel's empowered replacements", () => {
  it.each([false, true])(
    "Mel changes only Switcheroo's decrease after both amounts are calculated: reverse=%s",
    (reverse) => {
      const game = setup({
          hand: [switcheroo],
          board: [
            { cardId: mel },
            { cardId: gangplank, location: "battlefield:0" },
            { cardId: small, buff: 1, location: "battlefield:0" },
          ],
        }),
        high = game.id("p1", gangplank, "board"),
        low = game.id("p1", small, "board");
      empower(game, mel);
      cast(game, switcheroo, reverse ? [[high], [low]] : [[low], [high]]);
      expect(strength(game, high)).toBe(1);
      expect(strength(game, low)).toBe(6);
    },
  );
  it("Mel does not amplify an opponent's spell", () => {
    const game = setup({ hand: [dredge], board: [{ cardId: mel }] }, { hand: [stupefy] }),
      target = game.id("p1", mel, "board");
    empower(game, mel);
    start(game, dredge);
    cast(game, stupefy, [[target]], "p2");
    expect(strength(game, target)).toBe(3);
    expect(game.state.events.some((e) => e.type === "harmReplaced")).toBe(false);
  });
  it("Mel's play trigger draws, and her reduction replacement requires Empower", () => {
    const game = setup({ hand: [mel, stupefy] }, { board: [{ cardId: unit }] }),
      target = game.id("p2", unit, "board");
    cast(game, mel);
    expect(game.state.players.p1.deck).toHaveLength(19);
    cast(game, stupefy, [[target]]);
    expect(strength(game, target)).toBe(3);
    expect(game.state.events.some((e) => e.type === "harmReplaced")).toBe(false);
  });
  it.each([
    { card: small, buff: 0, before: 1, after: 1 },
    { card: small, buff: 1, before: 2, after: 1 },
    { card: unit, buff: 0, before: 4, after: 2 },
  ])(
    "Stupefy with Mel inherits the minimum: $before Might becomes $after",
    ({ card, buff, before, after }) => {
      const game = setup(
          { hand: [stupefy], board: [{ cardId: mel }] },
          { board: [{ cardId: card, buff }] },
        ),
        target = game.id("p2", card, "board");
      empower(game, mel);
      expect(strength(game, target)).toBe(before);
      cast(game, stupefy, [[target]]);
      expect(strength(game, target)).toBe(after);
      expect(game.state.players.p1.deck).toHaveLength(19);
      expect(game.state.events.filter((e) => e.type === "harmReplaced")).toHaveLength(
        before === 1 ? 0 : 1,
      );
    },
  );
  it("Moonfall applies Mel only to its chosen unit, after moving it into the battlefield", () => {
    const game = setup(
        { hand: [moonfall], board: [{ cardId: mel }, { cardId: unit }] },
        { board: [{ cardId: unit, location: "battlefield:0" }, { cardId: unit }] },
      ),
      friendly = game.id("p1", unit, "board"),
      [other, chosen] = game.ids("p2", unit, "board");
    empower(game, mel);
    game.act("p1", { type: "move", cards: [friendly], destination: "battlefield:0" });
    cast(game, moonfall, [["battlefield:0"], [chosen]]);
    expect(game.state.cards[chosen].location).toBe("battlefield:0");
    expect(strength(game, chosen)).toBe(1);
    expect(strength(game, other)).toBe(2);
    expect(strength(game, friendly)).toBe(4);
  });
  it("Moonfall needs a friendly unit at its chosen battlefield, not just battlefield ownership", () => {
    const game = setup({ hand: [moonfall], board: [{ cardId: mel }] });
    game.energy("p1", 3);
    game.power("p1", runes.mind);
    const before = game.state;
    expect(
      game.attempt("p1", {
        type: "play",
        card: game.id("p1", moonfall),
        targets: [["battlefield:0"], []],
      }).ok,
    ).toBe(false);
    expect(game.state).toEqual(before);
  });
  it("Moonfall rechecks the friendly-unit requirement if that unit leaves before resolution", () => {
    const game = setup(
        { hand: [moonfall, retreat], board: [{ cardId: mel, location: "battlefield:0" }] },
        { board: [{ cardId: unit }] },
      ),
      target = game.id("p2", unit, "board"),
      source = game.id("p1", mel, "board");
    start(game, moonfall, [["battlefield:0"], [target]]);
    cast(game, retreat, [[source]]);
    expect(game.state.cards[source].zone).toBe("hand");
    expect(game.state.cards[target].location).toBe("p2:base");
    expect(strength(game, target)).toBe(4);
  });
  it("Abandon legally targets an uncounterable spell, Predicts, and does not return it later", () => {
    const game = setup({ hand: [dredge], board: [{ cardId: mel }] }, { hand: [abandon] }),
      spell = game.id("p1", dredge);
    empower(game, mel);
    start(game, dredge);
    cast(game, abandon, [[spell]], "p2");
    expect(game.state.prompt).toMatchObject({ type: "cards", player: "p2", reason: "predict" });
    expect(game.state.cards[spell].zone).toBe("chain");
    game.act("p2", { type: "chooseCards", cards: [] });
    settle(game);
    expect(game.state.cards[spell].zone).toBe("trash");
    expect(game.state.players.p1.deck).toHaveLength(19);
  });
  it.each([false, true])("Rebuttal's optional payment is independent of Mel: pay=%s", (pay) => {
    const game = setup({ hand: [dredge], board: [{ cardId: mel }] }, { hand: [rebuttal] }),
      spell = game.id("p1", dredge);
    empower(game, mel);
    start(game, dredge);
    cast(game, rebuttal, [[spell]], "p2");
    expect(game.state.prompt?.type).toBe("effectPayment");
    if (pay) game.power("p2", runes.order);
    game.act("p2", { type: "payEffect", pay });
    settle(game);
    if (pay) {
      expect(game.state.prompt?.type).toBe("spellChoices");
      game.act("p2", { type: "keepChoices" });
      settle(game);
    }
    expect(game.state.players.p1.deck).toHaveLength(pay ? 20 : 19);
    expect(game.state.players.p2.deck).toHaveLength(pay ? 19 : 20);
    expect(game.state.cards[spell].zone).toBe("trash");
  });
  it("Mel's protection is checked when a counter resolves, so removing her permits the counter", () => {
    const game = setup({ hand: [dredge, retreat], board: [{ cardId: mel }] }, { hand: [abandon] }),
      spell = game.id("p1", dredge);
    empower(game, mel);
    start(game, dredge);
    start(game, abandon, [[spell]], "p2");
    cast(game, retreat, [[game.id("p1", mel, "board")]]);
    expect(game.state.prompt?.type).toBe("cards");
    game.act("p2", { type: "chooseCards", cards: [] });
    settle(game);
    expect(game.state.cards[spell].zone).toBe("hand");
    expect(game.state.players.p1.deck).toHaveLength(20);
  });
  it("Mel also protects activated abilities from a legal Not So Fast target", () => {
    const game = setup(
        { legend: "ven-151-166", board: [{ cardId: mel }] },
        { hand: ["sfd-045-221"], board: [{ cardId: unit, location: "battlefield:1" }] },
      ),
      target = game.id("p2", unit, "board");
    empower(game, mel);
    expect(game.state.cards[game.id("p1", "ven-151-166", "legend")].empowermentCount).toBe(1);
    game.act("p1", {
      type: "activate",
      card: game.id("p1", "ven-151-166", "legend"),
      ability: 0,
      costs: [[game.id("p1", "ven-151-166", "legend")]],
      targets: [[target]],
    });
    const link = game.state.chain.at(-1)!.id;
    cast(game, "sfd-045-221", [[link]], "p2");
    expect(strength(game, target)).toBe(1);
  });
});

describe("Gangplank's chosen-event replacements", () => {
  it("Moonfall's unchosen reduction bypasses empowered Gangplank", () => {
    const game = setup(
        { hand: [sanction, moonfall], board: [{ cardId: unit }] },
        { board: [{ cardId: gangplank, location: "battlefield:0" }] },
      ),
      gp = game.id("p2", gangplank, "board");
    game.energy("p1", 3);
    game.power("p1", runes.calm);
    game.act("p1", { type: "play", card: game.id("p1", sanction), modes: [0], targets: [[gp]] });
    settle(game);
    game.act("p1", {
      type: "move",
      cards: [game.id("p1", unit, "board")],
      destination: "battlefield:0",
    });
    cast(game, moonfall, [["battlefield:0"], []]);
    expect(strength(game, gp)).toBe(4);
    expect(game.state.events.some((e) => e.type === "harmReplaced")).toBe(false);
  });
  it("Blast Cone does not trigger when the opponent moves their own unit", () => {
    const game = setup({ hand: [cone] }, { board: [{ cardId: gangplank }] }),
      gp = game.id("p2", gangplank, "board");
    cast(game, cone);
    game.act("p1", { type: "chooseTargets", targets: [], payCost: false });
    settle(game);
    game.act("p1", { type: "endTurn" });
    settle(game);
    game.act("p2", { type: "move", cards: [gp], destination: "battlefield:0" });
    settle(game);
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.cards[gp].stunned).not.toBe(true);
    expect(game.state.cards[game.id("p1", cone)].ready).toBe(true);
  });
  it("Switcheroo snapshots the difference before Gangplank replaces only his decrease", () => {
    const game = setup({
        hand: [switcheroo],
        board: [
          { cardId: gangplank, location: "battlefield:0" },
          { cardId: small, buff: 1, location: "battlefield:0" },
        ],
      }),
      gp = game.id("p1", gangplank, "board"),
      other = game.id("p1", small, "board");
    empower(game, gangplank);
    expect(strength(game, other)).toBe(2);
    expect(strength(game, gp)).toBe(6);
    cast(game, switcheroo, [[other], [gp]]);
    expect(strength(game, other)).toBe(6);
    expect(strength(game, gp)).toBe(9);
    game.act("p1", { type: "endTurn" });
    settle(game);
    expect(strength(game, other)).toBe(2);
    expect(strength(game, gp)).toBe(6);
  });
  it.each([backOff, retreat])(
    "a chosen %s is replaced with +3 this turn; following instructions still execute",
    (spell) => {
      const game = setup({ hand: [spell], runeDeck: [runes.body], board: [{ cardId: gangplank }] }),
        gp = game.id("p1", gangplank, "board");
      empower(game, gangplank);
      const runesBefore = game.state.players.p1.runeDeck.length;
      cast(game, spell, [[gp]]);
      expect(game.state.cards[gp]).toMatchObject({
        zone: "board",
        location: "p1:base",
        empowermentCount: 1,
      });
      expect(game.state.cards[gp].stunned).not.toBe(true);
      expect(strength(game, gp)).toBe(9);
      if (spell === backOff) expect(game.state.players.p1.deck).toHaveLength(19);
      else expect(game.state.players.p1.runeDeck).toHaveLength(runesBefore - 1);
      game.act("p1", { type: "endTurn" });
      settle(game);
      expect(strength(game, gp)).toBe(6);
    },
  );
  it("unempowered Gangplank can be stunned and returned normally", () => {
    const game = setup({ hand: [backOff, retreat], board: [{ cardId: gangplank }] }),
      gp = game.id("p1", gangplank, "board");
    cast(game, backOff, [[gp]]);
    expect(game.state.cards[gp].stunned).toBe(true);
    expect(strength(game, gp)).toBe(6);
    cast(game, retreat, [[gp]]);
    expect(game.state.cards[gp].zone).toBe("hand");
  });
  it("Blast Cone's move chooses Gangplank but its stun does not; Back Off cannot stun him again", () => {
    const game = setup({ hand: [sanction, cone, backOff] }, { board: [{ cardId: gangplank }] }),
      gp = game.id("p2", gangplank, "board");
    game.energy("p1", 3);
    game.power("p1", runes.calm);
    game.act("p1", { type: "play", card: game.id("p1", sanction), modes: [0], targets: [[gp]] });
    settle(game);
    cast(game, cone);
    expect(game.state.prompt?.type).toBe("targets");
    game.act("p1", {
      type: "chooseTargets",
      targets: [[gp]],
      payCost: true,
      destinations: ["battlefield:0"],
    });
    settle(game);
    expect(game.state.prompt?.type).toBe("targets");
    expect(game.state.cards[gp].location).toBe("battlefield:0");
    game.act("p1", { type: "chooseTargets", targets: [], payCost: true });
    settle(game);
    expect(game.state.cards[game.id("p1", cone)].ready).toBe(false);
    expect(game.state.cards[gp].stunned).toBe(true);
    expect(strength(game, gp)).toBe(6);
    cast(game, backOff, [[gp]]);
    expect(game.state.cards[gp].stunned).toBe(true);
    expect(strength(game, gp)).toBe(6);
    expect(game.state.players.p1.deck).toHaveLength(19);
    expect(game.state.events.filter((e) => e.type === "harmReplaced")).toHaveLength(0);
  });
  it("Stupefy on a 1 Might empowered Gangplank has no decrease event to replace", () => {
    const game = setup({
        hand: Array.from({ length: 6 }, () => stupefy),
        board: [{ cardId: gangplank }],
      }),
      gp = game.id("p1", gangplank, "board");
    for (let n = 0; n < 5; n++) cast(game, stupefy, [[gp]]);
    expect(strength(game, gp)).toBe(1);
    empower(game, gangplank);
    cast(game, stupefy, [[gp]]);
    expect(strength(game, gp)).toBe(1);
    expect(game.state.players.p1.deck).toHaveLength(14);
    expect(game.state.events.filter((e) => e.type === "harmReplaced")).toHaveLength(0);
  });
  it.each(["extraReduction", "replaceWithMight"] as const)(
    "Gangplank's controller orders competing replacements: %s first",
    (kind) => {
      const game = setup(
          { hand: [sanction, stupefy], board: [{ cardId: mel }] },
          { board: [{ cardId: gangplank, owner: "p1" }] },
        ),
        gp = game.id("p2", gangplank, "board");
      empower(game, mel);
      game.energy("p1", 3);
      game.power("p1", runes.calm);
      game.act("p1", { type: "play", card: game.id("p1", sanction), modes: [0], targets: [[gp]] });
      settle(game);
      cast(game, stupefy, [[gp]]);
      const before = game.state,
        prompt = before.prompt;
      if (prompt?.type !== "harmReplacement") throw new Error("Expected replacement choice");
      expect(prompt.player).toBe("p2");
      expect(prompt.options).toHaveLength(2);
      expect(
        [...suggestedActions(before, "p2")].filter((a) => a.type === "chooseHarmReplacement"),
      ).toHaveLength(2);
      const option = prompt.options.find((o) => o.kind === kind)!;
      const action = { type: "chooseHarmReplacement" as const, replacement: option.id };
      expect(game.attempt("p1", action).ok).toBe(false);
      expect(game.attempt("p2", { ...action, replacement: "nonexistent" }).ok).toBe(false);
      expect(game.state).toEqual(before);
      expect(applyAction(JSON.parse(JSON.stringify(before)), "p2", action)).toEqual(
        applyAction(before, "p2", action),
      );
      game.act("p2", action);
      settle(game);
      expect(strength(game, gp)).toBe(9);
      expect(game.state.players.p1.deck).toHaveLength(19);
      expect(game.state.events.filter((e) => e.type === "harmReplaced")).toHaveLength(
        kind === "extraReduction" ? 2 : 1,
      );
    },
  );
  it("Back Off from Hidden stuns but does not draw", () => {
    const game = setup({ hand: [backOff], board: [{ cardId: unit, location: "battlefield:0" }] }),
      target = game.id("p1", unit, "board"),
      spell = game.id("p1", backOff);
    game.power("p1", runes.calm);
    game.act("p1", { type: "hide", card: spell, location: "battlefield:0" });
    game.act("p1", { type: "endTurn" });
    settle(game);
    game.act("p2", { type: "endTurn" });
    settle(game);
    const count = game.state.players.p1.deck.length;
    game.act("p1", { type: "play", card: spell, targets: [[target]] });
    settle(game);
    expect(game.state.cards[target].stunned).toBe(true);
    expect(game.state.players.p1.deck).toHaveLength(count);
  });
  it("Back Off played from trash by Fizz stuns and recycles without drawing", () => {
    const game = setup({ hand: ["sfd-140-221"], trash: [backOff], board: [{ cardId: unit }] }),
      target = game.id("p1", unit, "board"),
      spell = game.id("p1", backOff, "trash");
    cast(game, "sfd-140-221");
    game.act("p1", { type: "chooseTargets", targets: [[spell]], payCost: true });
    settle(game);
    expect(game.state.prompt?.type).toBe("finalizePlay");
    game.act("p1", { type: "play", card: spell, targets: [[target]] });
    settle(game);
    expect(game.state.cards[target].stunned).toBe(true);
    expect(game.state.players.p1.hand).toHaveLength(0);
    expect(game.state.players.p1.deck).toHaveLength(21);
    expect(game.state.players.p1.deck.at(-1)).toBe(spell);
  });
  it("Rebuttal preserves Back Off's hand origin and gives its draw to the new controller", () => {
    const game = setup({ hand: [backOff], board: [{ cardId: unit }] }, { hand: [rebuttal] }),
      target = game.id("p1", unit, "board"),
      spell = game.id("p1", backOff);
    start(game, backOff, [[target]]);
    cast(game, rebuttal, [[spell]], "p2");
    game.power("p2", runes.order);
    game.act("p2", { type: "payEffect", pay: true });
    settle(game);
    game.act("p2", { type: "keepChoices" });
    settle(game);
    expect(game.state.cards[target].stunned).toBe(true);
    expect(game.state.players.p1.deck).toHaveLength(20);
    expect(game.state.players.p2.deck).toHaveLength(19);
  });
});
