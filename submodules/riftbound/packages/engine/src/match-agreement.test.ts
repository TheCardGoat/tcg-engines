import { describe, expect, it } from "vitest";
import { adjudicateMatch, projectMatch } from "./index.ts";
import { Match, fields } from "./match-test-helpers.ts";

describe("tournament concessions and intentional draws", () => {
  it("a game draw needs the opponent's acceptance and retains fields and starter for the next game", () => {
    const g = new Match();
    g.start(fields[0], fields[1], "p2");
    g.act("p1", { type: "offerDraw", scope: "game" });
    const offer = g.state.drawOffer!;
    expect(projectMatch(g.state, "p2").drawOffer).toEqual(offer);
    g.reject(
      JSON.parse('"spectator"'),
      { type: "acceptDraw", offerId: offer.id },
      "Unknown player",
    );
    g.reject("p1", { type: "acceptDraw", offerId: offer.id }, "Only the opponent");
    g.reject("p2", { type: "offerDraw", scope: "match" }, "already pending");
    g.state = JSON.parse(JSON.stringify(g.state));
    g.act("p2", { type: "acceptDraw", offerId: offer.id });
    expect(g.state.wins).toEqual({ p1: 0, p2: 0 });
    expect(g.state.results).toHaveLength(1);
    expect(g.state.drawOffer).toBeUndefined();
    g.start();
    expect(g.state.game?.firstPlayer).toBe("p2");
    expect(g.state.selected).toEqual({ p1: fields[0], p2: fields[1] });
  });
  it("a mutually agreed match draw ends a non-tied series without recording an unfinished game", () => {
    const g = new Match();
    g.start();
    g.win("p1");
    g.start();
    const completed = structuredClone(g.state.results);
    g.act("p2", { type: "offerDraw", scope: "match" });
    const id = g.state.drawOffer!.id;
    g.act("p1", { type: "acceptDraw", offerId: id });
    expect(projectMatch(g.state, "p1")).toMatchObject({
      phase: "finished",
      matchConclusion: "agreedDraw",
      wins: { p1: 1, p2: 0 },
      results: completed,
    });
    expect(g.state.winner).toBeUndefined();
    expect(g.state.game).toBeUndefined();
    g.reject("p1", { type: "concedeMatch" }, "finished");
  });
  it("either player may dismiss an offer and a late acceptance cannot accept its replacement", () => {
    const g = new Match();
    g.reject("p1", { type: "offerDraw", scope: "game" }, "active game");
    for (const player of ["p1", "p2"] as const) {
      g.act("p1", { type: "offerDraw", scope: "match" });
      const id = g.state.drawOffer!.id;
      g.act(player, { type: "dismissDraw", offerId: id });
      g.act("p1", { type: "offerDraw", scope: "match" });
      g.reject("p2", { type: "acceptDraw", offerId: id }, "no longer pending");
      g.act("p2", { type: "dismissDraw", offerId: g.state.drawOffer!.id });
    }
    g.start();
    g.act("p1", { type: "offerDraw", scope: "game" });
    const id = g.state.drawOffer!.id;
    g.win("p2");
    g.start();
    g.reject("p2", { type: "acceptDraw", offerId: id }, "no longer pending");
  });
  it("a match concession during private selection awards the opponent the match and keeps the field private", () => {
    const g = new Match();
    g.act("p1", { type: "selectBattlefield", cardId: fields[0] });
    g.act("p1", { type: "concedeMatch" });
    expect(projectMatch(g.state, "p2")).toMatchObject({
      phase: "finished",
      winner: "p2",
      matchConclusion: "concession",
      selected: {},
      results: [],
      wins: { p1: 0, p2: 0 },
    });
  });
  it("the official records refusal to play as a match concession even when the refusing player leads", () => {
    const g = new Match();
    g.start();
    g.win("p2");
    g.start();
    g.act("p1", { type: "offerDraw", scope: "match" });
    const result = adjudicateMatch(g.state, { type: "refusalToPlay", player: "p2" });
    expect(result.ok).toBe(true);
    expect(result.state).toMatchObject({
      phase: "finished",
      winner: "p1",
      matchConclusion: "refusalToPlay",
      wins: { p1: 0, p2: 1 },
    });
    expect(result.state.results).toEqual(g.state.results);
    expect(result.state.drawOffer).toBeUndefined();
    expect(g.state.phase).toBe("playing");
  });
});
