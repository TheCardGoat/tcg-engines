import { expect, it } from "vite-plus/test";
import { hasIncompleteDirective } from "../../scripts/effect-parser/coverage.ts";
import { parseEffect } from "../../scripts/parseEffect.ts";

it("rejects a parsed effect with no action, including a nested missing branch", () => {
  expect(
    hasIncompleteDirective([
      { type: "triggered", activation: { timing: ["attack"] }, directives: [] },
    ]),
  ).toBe(true);
  expect(
    hasIncompleteDirective([
      {
        directives: [
          { action: { action: "dealDamage" } },
          { condition: { type: "unitCount" }, thenDirectives: [] },
        ],
      },
    ]),
  ).toBe(true);
  expect(hasIncompleteDirective([{ directives: [{ kind: "chooseOne", options: [] }] }])).toBe(true);
  expect(
    hasIncompleteDirective([
      { directives: [{ action: { action: "resolveThenQueue", followUp: { directives: [] } } }] },
    ]),
  ).toBe(true);
  expect(
    hasIncompleteDirective([
      { directives: [{ action: { action: "unparsedText", text: "lost effect" } }] },
    ]),
  ).toBe(true);
});
it("accepts keyword-only cards, empty timing lists and nonempty actions", () => {
  expect(hasIncompleteDirective([])).toBe(false);
  expect(
    hasIncompleteDirective([
      { activation: { timing: [] }, directives: [{ action: { action: "draw", count: 1 } }] },
    ]),
  ).toBe(false);
  expect(hasIncompleteDirective(parseEffect("【When Linked】Draw 1.", "unit"))).toBe(false);
});

it.each(["", "During your turn, ", "During your opponent's turn, ", "【During Pair】"])(
  "rejects a lost condition rather than applying a permanent bonus (%s)",
  (prefix) => {
    const effects = parseEffect(
      prefix + "While an unrecognized prerequisite holds, this Unit gets AP+3.",
      "unit",
    );
    expect(hasIncompleteDirective(effects)).toBe(true);
    expect(JSON.stringify(effects)).not.toContain('"action":"statModifier"');
  },
);

it("keeps an unknown timing visible when a later Burst parses", () => {
  const effects = parseEffect(
    "When a future set event occurs, draw 1.\n【Burst】Add this card to your hand.",
    "pilot",
  );
  expect(hasIncompleteDirective(effects)).toBe(true);
  expect(effects).toHaveLength(2);
  expect(effects[1]?.activation.timing).toEqual(["burst"]);
});
it("keeps recognized keyword and alternate name metadata separate", () => {
  expect(
    parseEffect("<Blocker> (Rest this Unit to change the attack target to it.)", "unit"),
  ).toEqual([]);
  const effects = parseEffect(
    "This card's name is also treated as [Mu La Flaga].\n【Burst】Add this card to your hand.",
    "pilot",
  );
  expect(effects).toHaveLength(1);
  expect(hasIncompleteDirective(effects)).toBe(false);
});

it("refuses an unknown activation cost instead of treating payment as the effect", () => {
  const text = "【Activate･Main】Destroy 1 historical Unit and 1 future Unit：Draw 2.";
  const effects = parseEffect(text, "unit");
  expect(hasIncompleteDirective(effects)).toBe(true);
});
