import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import {
  RiftboundTestEngine,
  applyAction,
  definition,
  keyword,
  might,
  tags,
  activatedAbilities,
  projectGame,
} from "./index.ts";
import type { PlayerFixture, PlayerId } from "./index.ts";
const mirror = "unl-200-219",
  keeper = "unl-081-219",
  reflection = "unl-t06";
const guard = "ogn-219-298",
  taric = "ogn-074-298",
  retreat = "ogn-104-298",
  discipline = "ogn-058-298",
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
      p1: { hand: [mirror], ...p1, board: [...resources(), ...(p1.board ?? [])] },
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
    else if (s.prompt || (!s.chain.length && (!s.showdown || s.showdown.combat))) return;
    else game.pass();
  }
  throw new Error("Chain did not settle");
}
function start(
  game: RiftboundTestEngine,
  cardId: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  if (game.state.priority !== player) game.pass();
  const cost = getGameplayCard(cardId).cost;
  game.energy(player, cost.energy);
  if (cost.power) game.power(player, runes[cost.domains[0]], cost.power);
  game.act(player, { type: "play", card: game.id(player, cardId, "hand"), targets });
}
function copies(game: RiftboundTestEngine) {
  return Object.values(game.state.cards).filter(
    (c) => c.cardId === reflection && c.zone === "board",
  );
}
function mirrorWindow(game: RiftboundTestEngine, target: string) {
  start(game, mirror, [[target]]);
  game.pass();
  game.pass();
  expect(game.state.chain).toHaveLength(1);
  expect(game.state.chain[0].spell).toBeUndefined();
  const token = copies(game).at(-1)!;
  expect(token).toMatchObject({ ready: true, location: "p1:base" });
  expect(might(game.state, token)).toBe(0);
  expect(keyword(game.state, token, "temporary")).toBe(0);
  return token.id;
}
// Unleashed errata (Mirror Image / Keeper of Masks); Core 446 and 479.1.
// https://playriftbound.com/en-us/news/rules-and-releases/unleashed-errata-updates/
describe("Reflection copy effects", () => {
  it("creates a ready zero-Might token before a separate ability copies an enemy's printed traits", () => {
    const game = setup({}, { board: [{ cardId: taric, ready: false, buff: 1, damage: 2 }] });
    const original = game.id("p2", taric),
      token = mirrorWindow(game, original);
    settle(game);
    const copy = game.state.cards[token];
    expect(definition(copy)).toMatchObject({
      name: "Taric, Protector",
      token: true,
      champion: true,
      domains: ["calm"],
      tags: ["Taric", "Mount Targon"],
      cost: { energy: 4, power: 1 },
      might: 4,
    });
    expect(copy).toMatchObject({
      owner: "p1",
      controller: "p1",
      ready: true,
      buff: 0,
      damage: 0,
      stunned: false,
    });
    expect(might(game.state, copy)).toBe(4);
    expect(keyword(game.state, copy, "tank")).toBe(1);
    expect(keyword(game.state, copy, "shield")).toBe(1);
    expect(keyword(game.state, copy, "temporary")).toBe(1);
    expect(game.state.cards[original]).toMatchObject({ ready: false, buff: 1, damage: 2 });
    expect(
      projectGame(game.state, "p2").cards.find((c) => c.id === token)?.copiedCard?.cardId,
    ).toBe(taric);
  });
  it("keeps its own arithmetic modifiers when copying and ignores modifiers on the donor", () => {
    const game = setup({ hand: [mirror, discipline, discipline], board: [{ cardId: guard }] });
    const original = game.id("p1", guard);
    start(game, discipline, [[original]]);
    settle(game);
    expect(might(game.state, game.state.cards[original])).toBe(6);
    const token = mirrorWindow(game, original);
    start(game, discipline, [[token]]);
    settle(game);
    expect(might(game.state, game.state.cards[token])).toBe(6);
    expect(game.state.cards[token].modifiers).toEqual([{ amount: 2 }]);
    game.act("p1", { type: "endTurn" });
    settle(game);
    expect(might(game.state, game.state.cards[token])).toBe(4);
    expect(keyword(game.state, game.state.cards[token], "temporary")).toBe(1);
  });
  it("copies a copy's copyable traits without copying its granted Temporary twice", () => {
    const game = setup({ hand: [mirror, mirror], board: [{ cardId: guard }] });
    const first = mirrorWindow(game, game.id("p1", guard));
    settle(game);
    const second = mirrorWindow(game, first);
    settle(game);
    expect(copies(game)).toHaveLength(2);
    expect(definition(game.state.cards[second]).name).toBe("Vanguard Sergeant");
    expect(might(game.state, game.state.cards[second])).toBe(4);
    expect(keyword(game.state, game.state.cards[second], "temporary")).toBe(1);
  });
  it("does not fire the copied unit's play effect", () => {
    const game = setup({ board: [{ cardId: "ogn-087-298" }] });
    const hand = game.state.players.p1.hand.length;
    const token = mirrorWindow(game, game.id("p1", "ogn-087-298"));
    settle(game);
    expect(game.state.players.p1.hand).toHaveLength(hand - 1);
    expect(keyword(game.state, game.state.cards[token], "tank")).toBe(1);
    expect(game.state.events.filter((e) => e.type === "played" && e.card === token)).toHaveLength(
      1,
    );
  });
  it("copies Empower as an independent ability without copying the donor's empowered status", () => {
    const hunter = "ven-070-166",
      game = setup({ board: [{ cardId: hunter }] });
    const original = game.id("p1", hunter);
    game.energy("p1", 3);
    game.act("p1", {
      type: "activate",
      card: original,
      ability: game.abilityId(original, "empower"),
    });
    settle(game);
    expect(might(game.state, game.state.cards[original])).toBe(6);
    const token = mirrorWindow(game, original);
    settle(game);
    expect(might(game.state, game.state.cards[token])).toBe(4);
    expect(game.state.cards[token].empowermentCount ?? 0).toBe(0);
    expect(keyword(game.state, game.state.cards[token], "ganking")).toBe(0);
    const [ability] = activatedAbilities(game.state, game.state.cards[token]);
    game.energy("p1", 3);
    game.act("p1", { type: "activate", card: token, ability: ability.id });
    settle(game);
    expect(game.state.cards[token].empowermentCount).toBe(1);
    expect(game.state.cards[original].empowermentCount).toBe(1);
    expect(might(game.state, game.state.cards[token])).toBe(6);
    expect(keyword(game.state, game.state.cards[token], "ganking")).toBe(1);
  });
  it("uses the copied passive at the new unit's location", () => {
    const game = setup({ board: [{ cardId: guard }] }, { board: [{ cardId: taric }] });
    mirrorWindow(game, game.id("p2", taric));
    settle(game);
    expect(keyword(game.state, game.state.cards[game.id("p1", guard)], "shield")).toBe(1);
  });
  it("retains a snapshot after the donor leaves the board", () => {
    const game = setup({ hand: [mirror, retreat], board: [{ cardId: guard }] });
    const original = game.id("p1", guard),
      token = mirrorWindow(game, original);
    settle(game);
    start(game, retreat, [[original]]);
    settle(game);
    expect(game.state.cards[original].zone).toBe("hand");
    expect(definition(game.state.cards[token]).name).toBe("Vanguard Sergeant");
    expect(might(game.state, game.state.cards[token])).toBe(4);
  });
  it("does not copy a donor that leaves before the follow-up resolves, but still grants Temporary", () => {
    const game = setup({ hand: [mirror, retreat], board: [{ cardId: guard }] });
    const original = game.id("p1", guard),
      token = mirrorWindow(game, original);
    start(game, retreat, [[original]]);
    settle(game);
    expect(definition(game.state.cards[token]).name).toBe("Reflection");
    expect(might(game.state, game.state.cards[token])).toBe(0);
    expect(keyword(game.state, game.state.cards[token], "temporary")).toBe(1);
  });
  it("still plays a Reflection when the spell's chosen unit leaves before the spell resolves", () => {
    const game = setup({ hand: [mirror, retreat], board: [{ cardId: guard }] });
    const original = game.id("p1", guard);
    start(game, mirror, [[original]]);
    start(game, retreat, [[original]]);
    settle(game);
    expect(copies(game)).toHaveLength(1);
    const [token] = copies(game);
    expect(might(game.state, token)).toBe(0);
    expect(keyword(game.state, token, "temporary")).toBe(1);
  });
  it("removes a returned copied token instead of putting the copied card into hand", () => {
    const game = setup({ hand: [mirror, retreat], board: [{ cardId: guard }] });
    const token = mirrorWindow(game, game.id("p1", guard));
    settle(game);
    start(game, retreat, [[token]]);
    settle(game);
    expect(game.state.cards[token].zone).toBe("removed");
    expect(game.state.cards[token].copiedCard).toBeUndefined();
    expect(game.state.players.p1.hand).not.toContain(token);
    expect(game.state.players.p1.trash).not.toContain(token);
  });
  it("kills a Temporary copied token during its controller's next Beginning Phase before scoring", () => {
    const game = setup({ board: [{ cardId: guard }] });
    const token = mirrorWindow(game, game.id("p1", guard));
    settle(game);
    game.act("p1", { type: "move", cards: [token], destination: "battlefield:0" });
    settle(game);
    const points = game.state.players.p1.points;
    game.act("p1", { type: "endTurn" });
    settle(game);
    expect(game.state.cards[token].zone).toBe("board");
    game.act("p2", { type: "endTurn" });
    settle(game);
    expect(game.state.cards[token].zone).toBe("removed");
    expect(game.state.players.p1.points).toBe(points);
  });
  it("fires a copied Deathknell when Temporary kills the token", () => {
    const faefolk = "ogn-075-298";
    const game = setup({ board: [{ cardId: faefolk }], runeDeck: [runes.calm, runes.calm] });
    const token = mirrorWindow(game, game.id("p1", faefolk));
    settle(game);
    game.act("p1", { type: "endTurn" });
    settle(game);
    const hand = game.state.players.p1.hand.length;
    game.act("p2", { type: "endTurn" });
    settle(game);
    expect(game.state.cards[token].zone).toBe("removed");
    expect(game.state.players.p1.runeDeck).toHaveLength(0);
    expect(game.state.players.p1.hand).toHaveLength(hand + 2);
    expect(
      Object.values(game.state.cards).filter(
        (c) => c.cardId === runes.calm && c.zone === "board" && !c.ready,
      ),
    ).toHaveLength(2);
  });
  it("countering Mirror Image prevents the token and follow-up ability", () => {
    const game = setup({ board: [{ cardId: guard }] }, { hand: [wall] });
    start(game, mirror, [[game.id("p1", guard)]]);
    start(game, wall, [[game.id("p1", mirror)]], "p2");
    settle(game);
    expect(copies(game)).toEqual([]);
    expect(game.state.chain).toEqual([]);
  });
  it("resumes the copy's reaction window identically after a JSON round trip", () => {
    const game = setup({ board: [{ cardId: guard }] });
    const token = mirrorWindow(game, game.id("p1", guard));
    for (let i = 0; i < 2; i++) {
      const before = game.state,
        action = { type: "pass" as const };
      const result = applyAction(JSON.parse(JSON.stringify(before)), before.priority!, action);
      game.pass();
      expect(result).toEqual({ ok: true, state: game.state });
    }
    expect(might(game.state, game.state.cards[token])).toBe(4);
  });
  it("Keeper plays two exhausted zero-Might tokens, then copies its printed Temporary without recursive play triggers", () => {
    const game = setup({ hand: [keeper] });
    start(game, keeper);
    expect(game.state.chain).toHaveLength(1);
    game.pass();
    game.pass();
    expect(copies(game)).toHaveLength(2);
    expect(game.state.chain).toHaveLength(1);
    for (const token of copies(game)) {
      expect(might(game.state, token)).toBe(0);
      expect(token.ready).toBe(false);
      expect(keyword(game.state, token, "temporary")).toBe(0);
    }
    settle(game);
    expect(copies(game)).toHaveLength(2);
    for (const token of copies(game)) {
      expect(might(game.state, token)).toBe(1);
      expect(keyword(game.state, token, "temporary")).toBe(1);
      expect(keyword(game.state, token, "hidden")).toBe(1);
    }
    game.act("p1", { type: "endTurn" });
    settle(game);
    game.act("p2", { type: "endTurn" });
    settle(game);
    expect(copies(game)).toHaveLength(0);
    expect(game.state.cards[game.id("p1", keeper)].zone).toBe("trash");
  });
  it("Keeper's removed source leaves surviving Reflections unchanged without Temporary", () => {
    const game = setup({ hand: [keeper, retreat] });
    start(game, keeper);
    game.pass();
    game.pass();
    start(game, retreat, [[game.id("p1", keeper)]]);
    settle(game);
    expect(copies(game)).toHaveLength(2);
    for (const token of copies(game)) {
      expect(might(game.state, token)).toBe(0);
      expect(keyword(game.state, token, "temporary")).toBe(0);
    }
  });
  it("Repeat keeps two chosen donors and two Reflection lists independent", () => {
    const portal = "sfd-078-221",
      game = setup({ board: [{ cardId: portal }, { cardId: guard }, { cardId: taric }] });
    game.power("p1", runes.mind);
    game.act("p1", { type: "activate", card: game.id("p1", portal), ability: 0 });
    settle(game);
    game.energy("p1", 6);
    game.power("p1", runes.mind, 4);
    game.act("p1", {
      type: "play",
      card: game.id("p1", mirror),
      repeat: [0],
      targets: [[game.id("p1", guard)], [game.id("p1", taric)]],
    });
    settle(game);
    expect(copies(game)).toHaveLength(2);
    expect(
      copies(game)
        .map((c) => definition(c).name)
        .sort(),
    ).toEqual(["Taric, Protector", "Vanguard Sergeant"]);
    for (const token of copies(game)) expect(keyword(game.state, token, "temporary")).toBe(1);
  });
  it("finishes Breacher-modified Reflection finalization before creating its copied ability", () => {
    const breacher = "sfd-029-221",
      game = setup({ board: [{ cardId: breacher }, { cardId: guard }] });
    start(game, mirror, [[game.id("p1", guard)]]);
    settle(game);
    const prompt = game.state.prompt;
    expect(prompt?.type).toBe("finalizePlay");
    if (prompt?.type !== "finalizePlay") throw new Error("No pending token");
    expect(game.state.cards[prompt.pending.card].zone).toBe("chain");
    expect(copies(game)).toEqual([]);
    game.act("p1", { type: "play", card: prompt.pending.card });
    const token = game.state.cards[prompt.pending.card];
    expect(token.zone).toBe("board");
    expect(token.ready).toBe(true);
    expect(might(game.state, token)).toBe(0);
    settle(game);
    expect(might(game.state, game.state.cards[token.id])).toBe(4);
    expect(keyword(game.state, game.state.cards[token.id], "temporary")).toBe(1);
  });
  it("Hidden Keeper plays both exhausted Reflections at its battlefield and copies them afterward", () => {
    const game = setup({ hand: [keeper], board: [{ cardId: guard, location: "battlefield:0" }] });
    const id = game.id("p1", keeper);
    game.power("p1", runes.mind);
    game.act("p1", { type: "hide", card: id, location: "battlefield:0" });
    game.act("p1", { type: "endTurn" });
    settle(game);
    game.act("p2", { type: "endTurn" });
    settle(game);
    game.act("p1", { type: "play", card: id });
    settle(game);
    expect(copies(game)).toHaveLength(2);
    for (const token of copies(game)) {
      expect(token).toMatchObject({ location: "battlefield:0", ready: false });
      expect(might(game.state, token)).toBe(1);
      expect(keyword(game.state, token, "temporary")).toBe(1);
    }
  });
  it("copies current copyable text into Svellsongur without doubling the donor's appended text", () => {
    const song = "sfd-059-221",
      host = "ogn-087-298",
      game = setup({ board: [{ cardId: host }, { cardId: song }, { cardId: song }] });
    const original = game.id("p1", host),
      gears = game.ids("p1", song, "board");
    function equip(gear: string, target: string) {
      game.energy("p1", 1);
      game.power("p1", runes.calm);
      game.act("p1", { type: "activate", card: gear, ability: 0, targets: [[target]] });
      settle(game);
    }
    equip(gears[0], original);
    expect(keyword(game.state, game.state.cards[original], "tank")).toBe(2);
    const token = mirrorWindow(game, original);
    settle(game);
    expect(keyword(game.state, game.state.cards[token], "tank")).toBe(1);
    equip(gears[1], token);
    expect(keyword(game.state, game.state.cards[token], "tank")).toBe(2);
    expect(game.state.cards[gears[1]].copiedText?.cardId).toBe(host);
  });
  it("does not copy Experimental Hexplate's appended Mech tag or Equipment Might", () => {
    const hexplate = "sfd-073-221",
      game = setup({ board: [{ cardId: guard }, { cardId: hexplate }, { cardId: hexplate }] });
    const original = game.id("p1", guard),
      gear = game.id("p1", hexplate);
    game.power("p1", runes.mind);
    game.act("p1", { type: "activate", card: gear, ability: 0, targets: [[original]] });
    settle(game);
    expect(tags(game.state, game.state.cards[original])).toContain("Mech");
    expect(might(game.state, game.state.cards[original])).toBe(5);
    const token = mirrorWindow(game, original);
    settle(game);
    expect(tags(game.state, game.state.cards[token])).toEqual(["Elite", "Demacia"]);
    expect(might(game.state, game.state.cards[token])).toBe(4);
    game.power("p1", runes.mind);
    game.act("p1", {
      type: "activate",
      card: game.ids("p1", hexplate, "board")[1],
      ability: 0,
      targets: [[token]],
    });
    settle(game);
    expect(tags(game.state, game.state.cards[token])).toContain("Mech");
    expect(might(game.state, game.state.cards[token])).toBe(5);
  });
});
