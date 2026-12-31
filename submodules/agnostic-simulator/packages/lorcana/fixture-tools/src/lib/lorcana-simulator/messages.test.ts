import { describe, expect, it } from "bun:test";
import { m } from "$lib/i18n/messages.js";
import * as generatedMessages from "$lib/paraglide/messages.js";
import enMessages from "../../messages/en.json";

describe("compiled fixture messages", () => {
  it("exports each catalog entry before the English fallback can hide missing translations", () => {
    const missing = Object.keys(enMessages).filter(
      (key) => key !== "$schema" && typeof Reflect.get(generatedMessages, key) !== "function",
    );
    expect(missing).toEqual([]);
    expect(m["sim.season.results.eyebrow"]({}, { locale: "pt-br" })).toBe("Classificação final");
  });

  it("substitutes both values in the most played card summary", () => {
    expect(m["sim.postGame.highlight.mostPlayedDetail"]({ card: "Broom", count: 3 })).toBe(
      "Broom was played 3x.",
    );
  });
});

describe("paraglide messages proxy fallback", () => {
  it("returns translated strings for known generated keys", () => {
    expect(m["sim.pregame.chooseFirst.button.playerOne"]({})).toBe("Player One goes first");
  });

  it("resolves newly cataloged adapter labels through generated messages", () => {
    expect(m["sim.actions.label.challenge"]({})).toBe("Challenge");
    expect(m["sim.actions.label.activateAbility"]({})).toBe("Activate Ability");
    expect(m["sim.actions.label.moveToLocation"]({})).toBe("Move to Location");
  });

  it("resolves newly cataloged tag labels through generated messages", () => {
    expect(m["sim.card.tags.freshInk.label"]({})).toBe("Fresh Ink");
    expect(m["sim.card.tags.damage.label"]({ count: 3 })).toBe("Damaged 3");
  });

  it("resolves stacked second-layer guidance copy through generated messages", () => {
    expect(m["sim.guidance.secondLayer.chooseCategoryAction"]({ category: "Challenge" })).toBe(
      "Choose a Challenge action.",
    );
  });

  it("resolves post-game replay and finalization labels", () => {
    expect(m["sim.postGame.replay.watch"]({})).toBe("Watch Replay");
    expect(m["sim.postGame.replay.saveOnDevice"]({})).toBe("Save on this device");
    expect(m["sim.postGame.finalization.pending"]({})).toBe("Finalizing match…");
    expect(m["sim.postGame.finalization.failed"]({})).toBe("Match finalization failed");
  });

  it("falls back to the English catalog when a key is not generated but exists in en.json", () => {
    expect(m["sim.pregame.chooseFirst.button"]({})).toBe("Player One goes first");
  });

  it("returns a bracketed message id fallback when key is not found anywhere", () => {
    expect(m["sim.pregame.chooseFirst.missingKey"]({})).toBe(
      "[sim.pregame.chooseFirst.missingKey]",
    );
  });

  it("does not throw when invoking fallback handlers", () => {
    expect(() => {
      m["sim.pregame.chooseFirst.missingKey"]();
    }).not.toThrow();
  });
});
