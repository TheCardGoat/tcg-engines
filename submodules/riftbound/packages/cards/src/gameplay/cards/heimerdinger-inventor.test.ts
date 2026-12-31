import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import type { Domain } from "@tcg/riftbound-types";
import {
  RiftboundTestEngine,
  applyAction,
  suggestedActions,
  activatedAbilities,
  projectGame,
} from "../../../../engine/src/index.ts";
import type { PlayerId } from "../../../../engine/src/index.ts";
const fields = ["ogn-280-298", "ogn-297-298"];
const runeIds: Record<Domain, string> = {
  fury: "ogn-007-298",
  calm: "ogn-042-298",
  mind: "ogn-089-298",
  body: "ogn-126-298",
  chaos: "ogn-166-298",
  order: "ogn-214-298",
};
const resources = () =>
  Object.values(runeIds).flatMap((cardId) => Array.from({ length: 12 }, () => ({ cardId })));
function fund(game: RiftboundTestEngine, id: string, player: PlayerId = "p1") {
  const cost = getGameplayCard(id).cost;
  game.asPlayer(player).energy(cost.energy);
  if (cost.power) game.asPlayer(player).power(runeIds[cost.domains[0]], cost.power);
}
function play(
  game: RiftboundTestEngine,
  id: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  fund(game, id, player);
  game.asPlayer(player).play(game.id(player, id, "hand"), { targets });
}

const heimer = "ogn-111-298";
function borrowed(
  game: RiftboundTestEngine,
  donorId: string,
  source = game.id("p1", heimer, "board"),
) {
  const native = getGameplayCard(donorId).behavior!.activated![0];
  const option = activatedAbilities(game.state, game.card(source)).find(
    (entry) => JSON.stringify(entry.ability) === JSON.stringify(native),
  );
  if (!option) throw new Error(`Missing borrowed ability from ${donorId}`);
  return option.id;
}
function options(game: RiftboundTestEngine, source = game.id("p1", heimer, "board")) {
  return activatedAbilities(game.state, game.card(source));
}
describe("Heimerdinger's live exhaust abilities", () => {
  it("gains exhaust abilities from friendly legends, units, and gear, excluding runes and non-exhaust abilities", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          legend: "ogn-257-298",
          hand: ["ogn-032-298"],
          trash: ["ogn-090-298"],
          board: [
            { cardId: heimer },
            { cardId: "ogn-078-298" },
            { cardId: "ogn-017-298" },
            { cardId: "ogn-036-298" },
            { cardId: "ogn-157-298" },
            { cardId: "ogn-212-298" },
            { cardId: runeIds.fury },
          ],
        },
        p2: { legend: "ogn-267-298", board: [{ cardId: "ogn-098-298" }] },
      },
      fields,
    );
    expect(options(game)).toHaveLength(3);
    for (const id of ["ogn-257-298", "ogn-078-298", "ogn-017-298"])
      expect(borrowed(game, id)).toEqual(expect.any(String));
    const view = projectGame(game.state);
    expect(view.cards.find((c) => c.cardId === heimer)?.activatedAbilities).toEqual(options(game));
  });
  it("exhausts and buffs Heimerdinger, without copying Lee Sin's unlimited-buff passive", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-173-298"],
          board: [...resources(), { cardId: heimer }, { cardId: "ogn-078-298", ready: false }],
        },
      },
      fields,
    );
    const source = game.id("p1", heimer),
      donor = game.id("p1", "ogn-078-298"),
      ability = borrowed(game, "ogn-078-298");
    game.playerOne.activate(source, ability);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(source)).toMatchObject({ ready: false, buff: 1 });
    expect(game.card(donor)).toMatchObject({ ready: false, buff: 0 });
    fund(game, "ogn-173-298");
    game.playerOne.play(game.id("p1", "ogn-173-298"), {
      targets: [[source]],
      destinations: ["battlefield:0"],
    });
    game.settle({ triggerOrder: "listed" });
    game.pass();
    game.pass(); // close the empty battlefield showdown
    game.playerOne.activate(source, ability);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(source).buff).toBe(1);
  });
  it("another is relative to Heimerdinger and may choose the original gear", () => {
    const game = new RiftboundTestEngine(
      { p1: { board: [{ cardId: heimer }, { cardId: "ogn-181-298" }] } },
      fields,
    );
    const source = game.id("p1", heimer),
      donor = game.id("p1", "ogn-181-298"),
      ability = borrowed(game, "ogn-181-298");
    game.playerOne.expectFailure({ type: "activate", card: source, ability, targets: [[source]] });
    game.playerOne.activate(source, ability, { targets: [[donor]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(donor).zone).toBe("hand");
    expect(game.card(source).ready).toBe(false);
    expect(options(game)).toEqual([]);
  });
  it("keeps the printed Chaos cost and kills Heimerdinger without gaining Treasure Trove's leave trigger", () => {
    const game = new RiftboundTestEngine(
      { p1: { board: [...resources(), { cardId: heimer }, { cardId: "ogn-186-298" }] } },
      fields,
    );
    const source = game.id("p1", heimer),
      donor = game.id("p1", "ogn-186-298"),
      ability = borrowed(game, "ogn-186-298");
    game.playerOne.power(runeIds.mind, 1);
    const action = { type: "activate" as const, card: source, ability };
    const before = game.state;
    game.playerOne.expectFailure(action);
    expect(game.state).toEqual(before);
    game.playerOne.power(runeIds.chaos, 1);
    game.act("p1", action);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(source).zone).toBe("trash");
    expect(game.card(donor)).toMatchObject({ zone: "board", ready: true });
    expect(game.playerOne.state.deck).toHaveLength(20);
    expect(game.playerOne.state.power.mind).toBe(1);
    expect(game.playerOne.state.power.chaos).toBe(0);
  });
  it("checks Caitlyn's restriction on Heimerdinger and uses his current Might", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          board: [
            { cardId: heimer, buff: 1 },
            { cardId: "ogn-068-298", location: "battlefield:0" },
          ],
        },
        p2: { board: [{ cardId: "ogn-049-298", location: "battlefield:1" }] },
      },
      fields,
    );
    const source = game.id("p1", heimer),
      ability = borrowed(game, "ogn-068-298"),
      target = game.id("p2", "ogn-049-298");
    const action = { type: "activate" as const, card: source, ability, targets: [[target]] };
    game.playerOne.expectFailure(action);
    game.playerOne.move([source], "battlefield:0");
    // Moving exhausted Heimerdinger does not grant a free activation.
    game.playerOne.expectFailure(action);
  });
  it.each(["donor", "source"])(
    "a finalized Might-based ability survives donor loss, but needs its own source (%s removed)",
    (removed) => {
      const game = new RiftboundTestEngine(
        {
          p1: {
            hand: ["ogn-104-298"],
            board: [
              ...resources(),
              { cardId: heimer, buff: 1, location: "battlefield:0" },
              { cardId: "ogn-068-298" },
            ],
          },
          p2: { board: [{ cardId: "ogn-049-298", location: "battlefield:1" }] },
        },
        fields,
      );
      const source = game.id("p1", heimer),
        donor = game.id("p1", "ogn-068-298"),
        target = game.id("p2", "ogn-049-298");
      game.playerOne.activate(source, borrowed(game, "ogn-068-298"), { targets: [[target]] });
      expect(game.state.chain[0].source.id).toBe(source);
      play(game, "ogn-104-298", [[removed === "donor" ? donor : source]]);
      game.settle({ triggerOrder: "listed" });
      expect(game.card(target).damage).toBe(removed === "donor" ? 4 : 0);
    },
  );
  it("a fixed-damage ability still resolves after Heimerdinger leaves the board", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-104-298"],
          board: [...resources(), { cardId: heimer }, { cardId: "ogn-017-298", ready: false }],
        },
        p2: { board: [{ cardId: "ogn-049-298", location: "battlefield:0" }] },
      },
      fields,
    );
    const source = game.id("p1", heimer),
      target = game.id("p2", "ogn-049-298");
    game.playerOne.activate(source, borrowed(game, "ogn-017-298"), { targets: [[target]] });
    play(game, "ogn-104-298", [[source]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(target).damage).toBe(2);
  });
  it("retains normal timing instead of allowing every copied ability as a Reaction", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-050-298"],
          board: [...resources(), { cardId: heimer }, { cardId: "ogn-017-298" }],
        },
        p2: { board: [{ cardId: "ogn-049-298", location: "battlefield:0" }] },
      },
      fields,
    );
    const target = game.id("p2", "ogn-049-298");
    play(game, "ogn-050-298", [[target]]);
    game.playerOne.expectFailure({
      type: "activate",
      card: game.id("p1", heimer),
      ability: borrowed(game, "ogn-017-298"),
      targets: [[target]],
    });
    expect(game.card(game.id("p1", heimer)).ready).toBe(true);
  });
  it("uses copied Reaction Add abilities during a pending trigger's Deflect payment", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-051-298"],
          board: [...resources(), { cardId: heimer }, { cardId: "ogn-120-298", ready: false }],
        },
        p2: { board: [{ cardId: "ogn-013-298" }] },
      },
      fields,
    );
    play(game, "ogn-051-298");
    const prompt = game.state.prompt,
      source = game.id("p1", heimer);
    expect(prompt?.type).toBe("targets");
    const action = {
      type: "activate" as const,
      card: source,
      ability: borrowed(game, "ogn-120-298"),
    };
    expect([...suggestedActions(game.state, "p1")]).toContainEqual(expect.objectContaining(action));
    game.act("p1", action);
    expect(game.state.prompt).toEqual(prompt);
    expect(game.playerOne.state.power.mind).toBe(1);
    expect(game.card(source).ready).toBe(false);
    const target = game.id("p2", "ogn-013-298");
    game.playerOne.chooseTargets([[target]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(target).stunned).toBe(true);
    expect(game.playerOne.state.power.mind).toBe(0);
  });
  it("preserves additional card costs and can sacrifice Heimerdinger to Malzahar's copied Add ability", () => {
    const game = new RiftboundTestEngine(
      { p1: { board: [{ cardId: heimer }, { cardId: "ogn-113-298" }] } },
      fields,
    );
    const source = game.id("p1", heimer),
      donor = game.id("p1", "ogn-113-298"),
      ability = borrowed(game, "ogn-113-298");
    game.playerOne.expectFailure({ type: "activate", card: source, ability });
    game.playerOne.activate(source, ability, { costs: [[source]] });
    expect(game.card(source).zone).toBe("trash");
    expect(game.card(donor)).toMatchObject({ zone: "board", ready: true });
    expect(game.playerOne.state.power.universal).toBe(2);
    expect(game.state.chain).toHaveLength(0);
  });
  it("removing an earlier donor leaves other ability IDs stable and rejects the stale command", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-104-298"],
          board: [
            ...resources(),
            { cardId: heimer },
            { cardId: "ogn-068-298" },
            { cardId: "ogn-078-298" },
          ],
        },
      },
      fields,
    );
    const source = game.id("p1", heimer),
      old = borrowed(game, "ogn-068-298"),
      retained = borrowed(game, "ogn-078-298");
    play(game, "ogn-104-298", [[game.id("p1", "ogn-068-298")]]);
    game.settle({ triggerOrder: "listed" });
    expect(borrowed(game, "ogn-078-298")).toBe(retained);
    game.playerOne.expectFailure({ type: "activate", card: source, ability: old });
    game.playerOne.activate(source, retained);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(source).buff).toBe(1);
  });
  it("gains abilities from a newly controlled enemy-owned donor", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-203-298"], board: [...resources(), { cardId: heimer }] },
        p2: { board: [{ cardId: "ogn-078-298", location: "battlefield:0" }] },
      },
      fields,
    );
    expect(options(game)).toEqual([]);
    const donor = game.id("p2", "ogn-078-298");
    play(game, "ogn-203-298", [[donor]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(donor)).toMatchObject({ owner: "p2", controller: "p1" });
    game.playerOne.activate(game.id("p1", heimer), borrowed(game, "ogn-078-298"));
    game.settle({ triggerOrder: "listed" });
    expect(game.card(game.id("p1", heimer)).buff).toBe(1);
  });
  it("applies multiple Heimerdinger grants once each in timestamp order and recomputes after reentry", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-104-298"],
          board: [
            ...resources(),
            { cardId: heimer },
            { cardId: heimer },
            { cardId: "ogn-078-298" },
          ],
        },
      },
      fields,
    );
    const [first, second] = game.ids("p1", heimer);
    expect(options(game, first)).toHaveLength(1);
    expect(options(game, second)).toHaveLength(2);
    const stale = options(game, first)[0].id;
    play(game, "ogn-104-298", [[first]]);
    game.settle({ triggerOrder: "listed" });
    expect(options(game, second)).toHaveLength(1);
    play(game, heimer);
    game.settle({ triggerOrder: "listed" });
    expect(options(game, second)).toHaveLength(1);
    expect(options(game, first)).toHaveLength(2);
    expect(options(game, first).map((entry) => entry.id)).not.toContain(stale);
    expect(game.card(first).abilityTimestamp).toBeGreaterThan(game.card(second).abilityTimestamp!);
  });
  it("serializes a borrowed ability command and executes it identically", () => {
    const game = new RiftboundTestEngine(
      { p1: { board: [{ cardId: heimer }, { cardId: "ogn-078-298" }] } },
      fields,
    );
    const action = {
      type: "activate" as const,
      card: game.id("p1", heimer),
      ability: borrowed(game, "ogn-078-298"),
    };
    expect([...suggestedActions(game.state, "p1")]).toContainEqual(expect.objectContaining(action));
    const snapshot = JSON.parse(JSON.stringify(game.state));
    game.act("p1", action);
    expect(JSON.parse(JSON.stringify(applyAction(snapshot, "p1", action)))).toEqual(
      JSON.parse(JSON.stringify({ ok: true, state: game.state })),
    );
    game.settle({ triggerOrder: "listed" });
    expect(game.card(game.id("p1", heimer)).buff).toBe(1);
  });
});
