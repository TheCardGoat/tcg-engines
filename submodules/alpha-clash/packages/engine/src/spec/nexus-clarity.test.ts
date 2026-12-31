import { expect, it } from "vite-plus/test";
import { getCard, hawk, action } from "@tcg/alpha-clash-cards";
import type { AcActionCard } from "@tcg/alpha-clash-types";
import { stagedCardData } from "@tcg/alpha-clash-cards/review";
import { Spec } from "../testing/index.ts";
import { alphaClashExpertCandidates } from "../automation/candidates.ts";
import { manifestOptions } from "../manifest.ts";
import { hasAffiliationForEffect } from "../state.ts";
import { staged, white, blue, black, triggers, select, roundTrip } from "./nexus-helpers.ts";

const clarity = staged(76),
  lefty = staged("ac-tp1-034"),
  clarify = getCard("ac-ac1-121"),
  haven = getCard("ac-ac1-094"),
  guest = staged(89),
  purge = staged(103),
  buff = staged(38);
const plain = action({
  id: "simple",
  name: "Simple",
  subtype: "basic",
  cost: { total: 1 },
  colors: [],
  effects: [{ type: "draw", controller: "friendly", amount: 1 }],
});
const both: AcActionCard = {
  ...plain,
  id: "both",
  name: "Two options",
  cost: { total: 2 },
  manifestCost: { kind: "health", amount: 2 },
  effects: [
    {
      type: "ready",
      target: { type: "card", zones: ["clash"], cardTypes: ["clash"], chosen: true },
    },
  ],
};
const definitions = [...stagedCardData, plain, both];
const cost = [white, white, white, white, white];
it("AC8-076 FAC applies the in-play targeting restriction to both classes, not an activated ability", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: {
      hand: [clarity],
      resource: cost,
      deck: [lefty, clarify, buff, plain, purge, hawk],
    },
  });
  g.playerOne.play(clarity);
  triggers(g);
  const p = g.state.pendingChoices[0];
  if (p?.kind !== "modal") throw Error("Expected Clarity selection");
  expect(p.options.map((o) => o.label).sort()).toEqual([clarify.name, purge.name, "Done"].sort());
  select(g, clarify.name);
  triggers(g);
  expect(g.playerOne.zone(clarify)).toBe("hand");
  expect(
    g.state.moveLog.some((m) => m.type === "effect.reveal" && m.message.includes(clarify.name)),
  ).toBe(true);
  expect(g.state.deckOrder["player-one"].map((id) => g.state.cards[id].definitionId)).toEqual(
    [lefty, buff, plain, purge, hawk].map((c) => c.id),
  );
});
it.each([true, false])(
  "76 opposing Clash gains Alpha only for this controller's effects while Haven is present (%s)",
  (present) => {
    let g = Spec.fromFixture({
      definitions,
      playerOne: {
        hand: [clarity, clarify],
        clash: present ? [haven] : [],
        resource: cost,
        oblivion: Array.from({ length: 8 }, () => blue),
        deck: [clarify],
      },
      playerTwo: { clash: [guest], oblivion: [guest] },
    });
    const copy = g.playerOne.hand(clarify).instanceId;
    g.playerOne.play(clarity);
    triggers(g);
    select(g, clarify.name);
    triggers(g);
    g = roundTrip(g);
    const target = g.playerTwo.at(guest, "clash"),
      id = target.instanceId;
    expect(hasAffiliationForEffect(g.state, target, "player-one", ["alpha"])).toBe(present);
    expect(hasAffiliationForEffect(g.state, target, "player-two", ["alpha"])).toBe(false);
    expect(
      hasAffiliationForEffect(g.state, g.playerTwo.at(guest, "oblivion"), "player-one", ["alpha"]),
    ).toBe(false);
    const cards = g.state.oblivionOrder["player-one"].slice();
    const play = {
      type: "playCard",
      playerId: "player-one",
      cardId: copy,
      targetId: id,
      manifest: true,
      manifestCardIds: cards,
    } as const;
    if (!present) {
      expect(g.fail(play)).toBeTruthy();
      return;
    }
    expect(g.fail({ ...play, manifestCardIds: cards.slice(1) })).toMatch(/Manifest/);
    g.run(play);
    triggers(g);
    expect(g.state.cards[id].controller).toBe("player-one");
    expect(g.state.cards[id].ready).toBe(true);
    expect(cards.every((payment) => g.state.cards[payment].zone === "banished")).toBe(true);
    expect(
      manifestOptions(g.state, "player-one", g.playerOne.at(clarify, "hand").instanceId),
    ).toEqual([]);
  },
);
it.each([0, 1])(
  "704.39e-f select either cost, never both, for a name with a printed Manifest (%i)",
  (index) => {
    const g = Spec.fromFixture({
      definitions,
      playerOne: {
        hand: [clarity],
        deck: [both],
        resource: cost,
        oblivion: [blue, black],
        health: 20,
      },
    });
    g.playerOne.play(clarity);
    triggers(g);
    select(g, both.name);
    triggers(g);
    const cardId = g.playerOne.at(both, "hand").instanceId,
      ids = [blue, black].map((card) => g.playerOne.at(card, "oblivion").instanceId);
    const play = {
      type: "playCard",
      playerId: "player-one",
      cardId,
      targetId: g.playerOne.at(clarity, "clash").instanceId,
      manifest: true,
    } as const;
    expect(manifestOptions(g.state, "player-one", cardId).map((o) => o.kind)).toEqual([
      "health",
      "banish",
    ]);
    expect(alphaClashExpertCandidates(g.state, "player-one")).toContainEqual(
      expect.objectContaining({ cardId, manifest: true, manifestIndex: 1 }),
    );
    expect(g.fail({ ...play, manifestIndex: 2 })).toMatch(/Manifest/);
    expect(g.fail({ ...play, manifestIndex: 0, manifestCardIds: ids })).toMatch(/Manifest/);
    g.run({ ...play, manifestIndex: index, manifestCardIds: index === 1 ? ids : [] });
    triggers(g);
    expect(ids.map((id) => g.state.cards[id].zone)).toEqual(
      index === 1 ? ["banished", "banished"] : ["oblivion", "oblivion"],
    );
    expect(g.playerOne.health()).toBe(index === 1 ? 20 : 18);
  },
);
it.each(["decline", "turn", "ordinary"])("76 grant not available after %s", (mode) => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { hand: [clarity, purge], deck: [purge], resource: [...cost, white, white] },
  });
  g.playerOne.play(clarity);
  triggers(g);
  select(g, mode === "decline" ? "Done" : purge.name);
  triggers(g);
  if (mode === "turn") {
    g.playerOne.endTurn();
    triggers(g);
  }
  if (mode === "ordinary") {
    g.playerOne.play(purge, clarity);
    triggers(g);
  }
  expect(manifestOptions(g.state, "player-one", g.playerOne.at(purge, "hand").instanceId)).toEqual(
    [],
  );
});
