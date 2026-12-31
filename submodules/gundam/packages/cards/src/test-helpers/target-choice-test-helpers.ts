import { expect } from "vite-plus/test";
import { expectFailure, expectSuccess, type GundamPlayerActions } from "@tcg/gundam-engine";

/** Verify who can choose and the complete legal set before resolving the printed effect. */
export function chooseSingleTarget(
  player: GundamPlayerActions,
  other: GundamPlayerActions,
  legal: readonly string[],
  target: string,
  invalid: readonly string[] = [],
): void {
  expect(legal).toContain(target);
  const choice = player.getBoardView().pendingChoice;
  if (choice?.kind !== "targetSelection") throw new Error("Missing target choice");
  expect(choice).toMatchObject({ minTargets: 1, maxTargets: 1 });
  expect([...choice.legalTargetIds].sort()).toEqual([...legal].sort());
  expectFailure(other.resolveEffect({ targets: [target] }));
  for (const id of invalid)
    expectFailure(player.resolveEffect({ targets: [id] }), "ILLEGAL_TARGET");
  if (legal.length > 1)
    expectFailure(player.resolveEffect({ targets: legal.slice(0, 2) }), "WRONG_TARGET_COUNT");
  expectSuccess(player.resolveEffect({ targets: [target] }));
}

/** The choice belongs to the controller, including at a Burst opportunity. */
export function answerOptional(player: GundamPlayerActions, answer: boolean): void {
  const prompt = player.getBoardView().pendingChoice;
  const index =
    prompt?.kind === "optional"
      ? prompt.directiveIndex
      : prompt?.kind === "targetSelection"
        ? prompt.optionalDirectiveIndex
        : undefined;
  if (index === undefined) throw new Error("Missing optional choice");
  if (prompt?.kind === "targetSelection") {
    const targets = prompt.legalTargetIds.slice(0, prompt.minTargets);
    expectFailure(player.resolveEffect({ targets }), "MISSING_OPTIONAL_ANSWER");
    expectFailure(
      player.resolveEffect({ targets, optionalAnswers: { [index]: false } }),
      "TARGETS_WITH_DECLINED_OPTIONAL",
    );
  }
  expectSuccess(player.resolveEffect({ optionalAnswers: { [index]: answer } }));
}
