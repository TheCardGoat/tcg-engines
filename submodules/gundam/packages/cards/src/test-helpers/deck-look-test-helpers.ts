import { expect } from "vite-plus/test";
import {
  createMockBase,
  expectSuccess,
  expectFailure,
  type GundamPlayerActions,
  type PendingChoicePrompt,
} from "@tcg/gundam-engine";

// Never read a hidden deck from a fixture to verify where a card went.
// A second legal look makes the post-resolution order visible to the owner.
export function inspectionBase() {
  return createMockBase({
    effects: [
      {
        type: "activated",
        activation: { timing: ["activate:main", "activate:action"] },
        directives: [{ action: { action: "lookAtTopDeck", count: 10, return: "topAndBottom" } }],
        sourceText:
          "【Activate·Main/Action】Look at the top 10 cards of your deck. Return them to the top or bottom in any order.",
      },
    ],
  });
}

export function inspectTopFirst(p: GundamPlayerActions, op: GundamPlayerActions) {
  expect(p.deckCount()).toBeLessThanOrEqual(10);
  expectSuccess(p.activateBaseAbility(p.getCardsInZone("baseSection")[0]!));
  const { prompt, index } = expectPrivateLook(p, op, p.deckCount());
  const ids = [...prompt.revealedCardIds];
  expectSuccess(
    p.resolveEffect({
      deckLookAnswers: { [index]: { toTop: ids.slice(0, -1), toBottom: ids.slice(-1) } },
    }),
  );
  expect(p.getBoardView().pendingChoice).toBeFalsy();
  return ids;
}

/** Exercise the controller's real prompt and the observer's filtered state. */
export function expectPrivateLook(
  p: GundamPlayerActions,
  op: GundamPlayerActions,
  count: number,
  timing: "main" | "enemyTurn" = "main",
): {
  prompt: Extract<PendingChoicePrompt, { kind: "deckLook" }>;
  size: number;
  index: number;
  select: (id?: string) => ReturnType<GundamPlayerActions["resolveEffect"]>;
  randomBottom: (id?: string) => void;
  rejectInvalid: () => void;
} {
  const choice = p.getBoardView().pendingChoice;
  if (choice?.kind !== "deckLook") throw new Error("Expected a mandatory deck look");
  const prompt = choice;
  const size = p.deckCount();
  expect(prompt.revealedCardIds).toHaveLength(count);
  const ownDeck = p.getView().zones.zones[`deck:${p.playerId}`]!.cards;
  expect(ownDeck).toHaveLength(size);
  expect(ownDeck.slice(0, size - count).every((card) => card.faceDown && !card.definitionId)).toBe(
    true,
  );
  expect(
    ownDeck
      .slice(-count)
      .map((card) => card.instanceId)
      .reverse(),
  ).toEqual(prompt.revealedCardIds);
  expect(op.getBoardView().pendingChoice).toBeUndefined();
  const observer = JSON.stringify(op.getView());
  const visible = Object.values(p.getView().zones.zones).flatMap((zone) => zone.cards);
  for (const id of prompt.revealedCardIds) {
    expect(observer).not.toContain(id);
    expect(visible.find((c) => c.instanceId === id)).toMatchObject({ faceDown: false });
  }
  const index = prompt.directiveIndex;
  function select(tutorCardId?: string) {
    return p.resolveEffect({ deckLookAnswers: { [index]: tutorCardId ? { tutorCardId } : {} } });
  }
  function randomBottom(tutorCardId?: string) {
    expect(prompt.randomizeRemainingToBottom).toBe(true);
    expectSuccess(select(tutorCardId));
    const remaining = prompt.revealedCardIds.filter((id) => id !== tutorCardId);
    expect(p.deckCount()).toBe(size - (tutorCardId ? 1 : 0));
    if (timing === "enemyTurn") expectSuccess(op.passPhase());
    const after = inspectTopFirst(p, op);
    expect(new Set(after.slice(size - count))).toEqual(new Set(remaining));
    expect(after.slice(0, size - count).every((id) => !prompt.revealedCardIds.includes(id))).toBe(
      true,
    );
  }
  function rejectInvalid() {
    expectFailure(p.resolveEffect({}), "MISSING_DECK_LOOK_ANSWER");
    expectFailure(op.resolveEffect({ deckLookAnswers: { [index]: {} } }));
    expectFailure(select("not-revealed"), "INVALID_DECK_LOOK_TUTOR");
    if (prompt.randomizeRemainingToBottom) {
      expectFailure(
        p.resolveEffect({
          deckLookAnswers: { [index]: { toBottom: [...prompt.revealedCardIds] } },
        }),
        "INVALID_DECK_LOOK_ROUTING",
      );
    }
    expect(p.getBoardView().pendingChoice).toMatchObject({
      kind: "deckLook",
      directiveIndex: index,
    });
    expect(p.deckCount()).toBe(size);
    expect(p.getBoardView().pendingChoice).toMatchObject({
      revealedCardIds: prompt.revealedCardIds,
    });
  }
  return { prompt, size, index, select, randomBottom, rejectInvalid };
}
