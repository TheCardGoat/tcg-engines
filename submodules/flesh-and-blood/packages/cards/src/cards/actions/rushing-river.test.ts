import { describe, expect, it } from "vitest";
import { FabTestEngine, FAB_MANUAL_HARNESS } from "@tcg/flesh-and-blood-engine/testing";
import { dash } from "../heroes/dash.ts";
import { bravo } from "../heroes/bravo.ts";
import { torrentOfTempoYellow } from "./torrent-of-tempo.ts";
import { snatchRed } from "./snatch.ts";
import { nimblismBlue } from "./nimblism.ts";
import { brutalAssaultBlue } from "./brutal-assault.ts";
import { rushingRiverRed, rushingRiverYellow, rushingRiverBlue } from "./rushing-river.ts";

/**
 * Rushing River (CRU060) — Ninja Action - Attack, cost 0, power 3, def 3,
 * printed Go again.
 *
 * Printed text (i18n, source of truth):
 * 'Combo - If Torrent of Tempo was the last attack this combat chain,
 * Rushing River gains +1{p}, go again, and "If Rushing River hits, draw X
 * cards then put X cards from your hand on top of your deck in any order,
 * where X is the number of attacks that have hit this combat chain."'
 *
 * /fab-rules Mode B handoff:
 * - citations: 8.4 (Combo label), 7.5 (Damage Step / hit = damage dealt),
 *   8.5 (Draw, Put effect keywords), 6.6 (triggered effects).
 * - constraints: the +1{p} and the granted on-hit trigger apply only when
 *   Torrent of Tempo was the immediately preceding attack; X counts every
 *   attack that has HIT this combat chain (including earlier links);
 *   go again arrives ONLY with the armed combo (grant-property), never
 *   as a card-level keyword (removed 2026-08-19: unprinted).
 *
 */

/** Seat the armed combo on an open chain: Torrent of Tempo (link 1). */
function playTorrentLead(game: ReturnType<typeof FabTestEngine.start>) {
  const Bravo = game.as(bravo);
  Bravo.playAttack(torrentOfTempoYellow); // Link 1: cost 1, 4{p}, go again.
  game.passBoth();
  game.advanceCombatTo("resolution");
  return Bravo;
}

describe("Rushing River (CRU060) AAA", () => {
  it("combo: after Torrent of Tempo, Rushing River enters at 4{p} with go again", () => {
    const game = FabTestEngine.start(
      {
        hero: bravo,
        hand: [torrentOfTempoYellow, rushingRiverRed],
        resourcePoints: 2,
        actionPoints: 2,
        deck: 6,
      },
      { hero: dash, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Bravo = playTorrentLead(game);

    Bravo.playAttack(rushingRiverRed); // Link 2: combo armed.
    game.passBoth();
    const link = game.combat()?.activeLink;
    expect(link?.attackPower).toBe(4); // 3 + combo 1.
    expect(link?.keywords ?? []).toContain("go-again"); // Granted by the armed combo.
  });

  it("draws two before choosing which two of three cards to return and in what order", () => {
    const game = FabTestEngine.start(
      {
        hero: bravo,
        hand: [torrentOfTempoYellow, rushingRiverRed, snatchRed],
        resourcePoints: 2,
        actionPoints: 2,
        deck: [nimblismBlue, brutalAssaultBlue],
      },
      { hero: dash, hand: [], life: 20, deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Bravo = playTorrentLead(game);
    Bravo.playAttack(rushingRiverRed);
    game.untilIdle({ entityTargets: "pause" });
    const q = Bravo.expectDecision("entity-target");
    expect(q.min).toBe(2);
    expect(q.max).toBe(2);
    expect(Bravo.zone("hand")).toHaveLength(3);
    Bravo.target(snatchRed, brutalAssaultBlue);
    game.untilIdle({ ordering: "listed" });
    expect(Bravo.zone("hand")).toEqual([nimblismBlue.canonicalId]);
    expect(Bravo.zone("deck")).toEqual([snatchRed.canonicalId, brutalAssaultBlue.canonicalId]);
  });

  it.each([
    { river: rushingRiverYellow, bottom: brutalAssaultBlue, top: nimblismBlue },
    { river: rushingRiverBlue, bottom: nimblismBlue, top: brutalAssaultBlue },
  ])(
    "lets the player order both cards even with no other cards in hand ($river.slug)",
    ({ river, top, bottom }) => {
      const game = FabTestEngine.start(
        {
          hero: bravo,
          hand: [torrentOfTempoYellow, river],
          resourcePoints: 2,
          actionPoints: 2,
          deck: [nimblismBlue, brutalAssaultBlue],
        },
        { hero: dash, hand: [], life: 20, deck: 6 },
        FAB_MANUAL_HARNESS,
      );
      const Bravo = playTorrentLead(game);
      Bravo.playAttack(river);
      const order = game.advanceToDecision(Bravo, "ordering");
      expect(order.entries).toHaveLength(2);
      expect(Bravo.zone("hand")).toHaveLength(2);
      const orderedIds = [Bravo.ref(bottom).instanceId, Bravo.ref(top).instanceId];
      game.answerDecision(Bravo.id, { kind: "ordering", orderedIds });
      game.untilIdle({ ordering: "listed" });
      expect(Bravo.zone("hand")).toHaveLength(0);
      expect(Bravo.zone("deck")).toEqual([bottom.canonicalId, top.canonicalId]);
    },
  );

  it("boundary: solo Rushing River (no combo) hits for printed 3{p}, keeps the action point spent, and draws nothing", () => {
    const game = FabTestEngine.start(
      { hero: bravo, hand: [rushingRiverRed], actionPoints: 1, deck: 6 },
      { hero: dash, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Dash = game.as(dash);
    const Bravo = game.as(bravo);

    // Fresh chain: combo gate NOT armed, so no on-hit trigger is granted
    // and combat resolves cleanly at printed stats.
    Bravo.playAttack(rushingRiverRed);
    game.resolveCombatNoReactions();

    expect(Dash.life()).toBe(17); // 20 - 3.
    expect(Bravo.actionPoints()).toBe(0); // No go again without the combo (printed).
    // No draw clause without the combo: hand stays empty, deck untouched.
    expect(Bravo.zone("hand")).toHaveLength(0);
    expect(Bravo.zone("deck")).toHaveLength(6);
  });
});
