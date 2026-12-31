import { expect, it } from "vitest";
import { createDecisionScene } from "./DecisionScenesFixture.page";
import { projectRiftboundPractice } from "./practice-projection";
import { previewMovePlan } from "./move-plan-preview";

it("previews units with their real gear without spending readiness or changing the source board", () => {
  const native = createDecisionScene("equipped-group-move");
  const board = projectRiftboundPractice(native, "p1");
  const scout = Object.values(board.cards).find((card) => card.cardId === "ogn-216-298")!;
  const gears = Object.values(board.cards).filter((card) => card.attachedTo === scout.id);
  expect(gears).toHaveLength(2);
  const preview = previewMovePlan(board, { cards: [scout.id], zone: "battlefieldTwo" });
  for (const card of [scout, ...gears]) {
    expect(preview.cards[card.id]?.zone).toBe("battlefieldTwo");
    expect(preview.cards[card.id]?.rotation).toBe(card.rotation);
    expect(board.cards[card.id]?.zone).toBe("base");
  }
  expect(previewMovePlan(board, undefined)).toBe(board);
  expect(previewMovePlan(preview, { cards: [scout.id], zone: "battlefieldTwo" })).toBe(preview);
});
