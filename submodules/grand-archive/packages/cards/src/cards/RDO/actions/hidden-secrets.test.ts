import { describe, expect, it } from "vitest";
import {
  GrandArchiveTestEngine,
  grandArchiveObjectActiveKeywords,
} from "@tcg/grand-archive-engine/testing";
import { hiddenSecrets } from "./hidden-secrets.ts";
import { stockedOutpost } from "../domains/stocked-outpost.ts";
import { spiritOfFire } from "../../DOA/champions/spirit-of-fire.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";

function fixture(domain: "own" | "opponent" | "none" = "own", emptyDeck = false) {
  const game = GrandArchiveTestEngine.startFixture({
    playerOne: {
      id: "p1",
      champion: spiritOfFire,
      zones: {
        field: [giantTortoise, ...(domain === "own" ? [stockedOutpost] : [])],
        hand: [hiddenSecrets, woodlandSquirrels, woodlandSquirrels],
        "main-deck": emptyDeck ? [] : [woodlandSquirrels, woodlandSquirrels],
      },
    },
    playerTwo: {
      id: "p2",
      champion: spiritOfFire,
      zones: {
        field: [giantTortoise, ...(domain === "opponent" ? [stockedOutpost] : [])],
        "main-deck": [woodlandSquirrels, woodlandSquirrels],
      },
    },
  });
  const p = game.player("p1"),
    q = game.player("p2"),
    own = p.card(giantTortoise).objectId,
    opponent = q.card(giantTortoise).objectId;
  const pay = p
    .cards(woodlandSquirrels, { zone: "hand" })
    .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
  return { game, p, q, own, opponent, pay };
}
/** @covers 0op51dZYc6-a1 */
describe("Hidden Secrets — choose up to two only with your domain", () => {
  for (const domain of ["own", "opponent", "none"] as const)
    for (const modes of [[], ["mode-1"], ["mode-2"], ["mode-2", "mode-1"]])
      it(`${domain} domain, modes=${modes.join(",") || "none"}`, () => {
        const { game, p, q, own, pay } = fixture(domain),
          before = structuredClone(game.state),
          deck = p.zone("main-deck");
        const options = {
          reservePayment: pay,
          modeIds: modes,
          ...(modes.includes("mode-1") ? { targets: { "target-1": [own] } } : {}),
        };
        if (domain !== "own" && modes.length !== 1) {
          expect(() => p.activate(hiddenSecrets, options)).toThrow();
          expect(game.state).toEqual(before);
          return;
        }
        p.activate(hiddenSecrets, options);
        const paid = p.zone("memory"),
          copy = restoreImbuedEntry(game);
        for (const current of [game, copy]) {
          passEffectsStack(current);
          expect(current.player(p.id).zone("memory")).toEqual(
            modes.includes("mode-2") ? [...paid, deck[0]!] : paid,
          );
          expect(current.player(p.id).zone("hand")).toHaveLength(0);
          expect(
            grandArchiveObjectActiveKeywords(
              current.program,
              current.state,
              current.state.objects[own]!,
            ).some((k) => k.name === "stealth"),
          ).toBe(modes.includes("mode-1"));
          expect(current.state.decision).toBeNull();
          expect(current.state.stack).toHaveLength(0);
          advanceToMain(current, q.id);
          expect(
            grandArchiveObjectActiveKeywords(
              current.program,
              current.state,
              current.state.objects[own]!,
            ).some((k) => k.name === "stealth"),
          ).toBe(false);
        }
        expect(copy.state).toEqual(game.state);
      });
  it("can choose stealth with no ally target", () => {
    const { game, p, pay } = fixture("none");
    p.activate(hiddenSecrets, {
      reservePayment: pay,
      modeIds: ["mode-1"],
      targets: { "target-1": [] },
    });
    passEffectsStack(game);
    expect(p.zone("memory")).toHaveLength(2);
    expect(game.state.stack).toHaveLength(0);
  });
  it("can give stealth to an opposing ally", () => {
    const { game, p, pay, opponent } = fixture("none");
    p.activate(hiddenSecrets, {
      reservePayment: pay,
      modeIds: ["mode-1"],
      targets: { "target-1": [opponent] },
    });
    passEffectsStack(game);
    expect(
      grandArchiveObjectActiveKeywords(
        game.program,
        game.state,
        game.state.objects[opponent]!,
      ).some((k) => k.name === "stealth"),
    ).toBe(true);
  });
  it("rejects repeated or unknown modes, a non-ally target, excess targets, and insufficient payment", () => {
    const { game, p, pay, own, opponent } = fixture();
    const before = structuredClone(game.state);
    for (const options of [
      { reservePayment: pay, modeIds: ["mode-1", "mode-1"], targets: { "target-1": [own] } },
      { reservePayment: pay, modeIds: ["unknown"] },
      {
        reservePayment: pay,
        modeIds: ["mode-1"],
        targets: { "target-1": [p.card(spiritOfFire).objectId] },
      },
      { reservePayment: pay, modeIds: ["mode-1"], targets: { "target-1": [own, opponent] } },
      { reservePayment: pay.slice(0, 1), modeIds: ["mode-2"] },
    ]) {
      expect(() => p.activate(hiddenSecrets, options)).toThrow();
      expect(game.state).toEqual(before);
    }
    p.activate(hiddenSecrets, { reservePayment: pay, modeIds: ["mode-2"] });
    passEffectsStack(game);
    expect(p.zone("memory")).toHaveLength(3);
  });
  it.each([false, true])("an empty deck only loses if draw was selected: %s", (draw) => {
    const { game, p, pay } = fixture("own", true);
    p.activate(hiddenSecrets, { reservePayment: pay, modeIds: draw ? ["mode-2"] : [] });
    passEffectsStack(game);
    expect(game.state.players[p.id]?.lost).toBe(draw);
  });
});
