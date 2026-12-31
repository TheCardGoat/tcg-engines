import { RiftboundTestEngine, applyAction, suggestedActions } from "@tcg/riftbound-engine";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { expect, it } from "vitest";
import { advanceBotMatch, createBotMatch } from "./bot-match";
import { decideRiftboundBot, riftboundDecider } from "./practice";
import { auditImmediateWin } from "./immediate-win-audit";

it("does not present an exhausted suggestion stream as exhaustive legal coverage", () => {
  const game = new RiftboundTestEngine({
    p1: { board: Array.from({ length: 3 }, () => ({ cardId: "ven-009-166" })) },
    p2: { board: [{ cardId: "sfd-036-221", location: "battlefield:0" }] },
  });
  game.playerOne.move(game.ids("p1", "ven-009-166", "board"), "battlefield:0");
  const state = game.state;
  if (state.prompt?.type !== "orderTriggers") throw new Error("Expected native trigger order");
  expect(state.prompt.ids).toHaveLength(3);
  const reversed = { type: "orderTriggers" as const, ids: [...state.prompt.ids].reverse() };
  expect(applyAction(state, "p1", reversed).ok).toBe(true);
  const suggestions = [...suggestedActions(state, "p1")];
  expect(suggestions).not.toContainEqual(reversed);
  const report = auditImmediateWin(state, suggestions[0]);
  expect(report).toMatchObject({ searchComplete: true, coverage: "suggested-actions-only" });
  expect(report).not.toHaveProperty("complete");
});

it("does not mistake an opponent hold win for the acting player winning", () => {
  let match = createBotMatch(17);
  while (!match.session.state.winner && match.cursor < 2000)
    match = advanceBotMatch(match, decideRiftboundBot(match.session.state), match.cursor);
  expect(match.session.state.winner).toBeDefined();
  const before = match.frames.at(-2)!.state;
  expect(riftboundDecider(before)).not.toBe(match.session.state.winner);
  const winning = match.session.actions.at(-1)!.action;
  expect(auditImmediateWin(before, winning).missedWin).toBeUndefined();
  expect(auditImmediateWin(before, { type: "concede" }).missedWin).toBeUndefined();
});
it("reports bounded searches as incomplete instead of certifying them", () => {
  let match = createBotMatch(17);
  while (match.session.state.phase === "mulligan")
    match = advanceBotMatch(match, decideRiftboundBot(match.session.state), match.cursor);
  expect(auditImmediateWin(match.session.state, { type: "concede" }, 1)).toMatchObject({
    checked: 1,
    searchComplete: false,
  });
});

it("finds a missed immediate win after native combat and death-trigger resolution", () => {
  const heron = getGameplayCard("ven-044-166");
  const recruit = getGameplayCard("ogn-219-298");
  const poro = getGameplayCard("sfd-036-221");
  const game = new RiftboundTestEngine(
    {
      p1: { points: 7, board: [{ cardId: heron }, { cardId: recruit }] },
      p2: { board: [{ cardId: poro, location: "battlefield:0" }], deck: [recruit] },
    },
    ["ogn-280-298", "ogn-297-298"],
  );
  // Earn the other battlefield's scoring history through native actions first.
  game.playerOne.move([game.id("p1", recruit.id)], "battlefield:1");
  game.pass();
  game.pass();
  const attacker = game.id("p1", heron.id);
  const defender = game.id("p2", poro.id);
  game.playerOne.move([attacker], "battlefield:0");
  game.settle({ triggerOrder: "listed" });
  game.pass();
  game.pass();
  game.playerOne.assignDamage([defender]);
  game.playerTwo.assignDamage([attacker]);
  game.playerTwo.pass();
  const before = game.state;
  const preserved = structuredClone(before);
  expect(before.winner).toBeUndefined();
  expect(riftboundDecider(before)).toBe("p1");

  const report = auditImmediateWin(before, { type: "concede" });
  expect(report).toMatchObject({ searchComplete: true, missedWin: { type: "pass" } });
  expect(report.checked).toBeGreaterThan(0);
  if (!report.missedWin) throw new Error("Expected the native winning action");
  const result = applyAction(before, "p1", report.missedWin);
  expect(result.ok).toBe(true);
  if (!result.ok) throw new Error(result.error);
  expect(result.state.winner).toBe("p1");
  expect(auditImmediateWin(before, report.missedWin)).toEqual({
    checked: 0,
    searchComplete: true,
    coverage: "suggested-actions-only",
  });
  expect(before).toEqual(preserved);
});

it("reports an invalid selected action without certifying the position", () => {
  const state = createBotMatch(17).session.state;
  const preserved = structuredClone(state);
  const report = auditImmediateWin(state, { type: "endTurn" });
  expect(report).toMatchObject({ checked: 0, searchComplete: false });
  expect(report.invalid).toBeTruthy();
  expect(report.missedWin).toBeUndefined();
  expect(state).toEqual(preserved);
});
