import { applyPriorityActions } from "@tcg/riftbound-engine";
import { settleFixturePriority } from "./fixtures/fixture-priority";
import { showdownView } from "./showdown-view";
import { projectAutomatedBoardData } from "@tcg/riftbound-server-adapter/automated-presentation";
import { expect, it } from "vitest";
import { createDecisionScene } from "./DecisionScenesFixture.page";
import { projectRiftboundPractice } from "./practice-projection";
import { pendingAutomatedCard, pendingProjectedCard } from "./AutomatedSpellFocus";

it("keeps Discipline on the public chain while combat damage uses the current board", () => {
  const state = settleFixturePriority(createDecisionScene("discipline-chain"));
  const projected = (viewer: "p1" | "p2") =>
    pendingAutomatedCard(state, projectRiftboundPractice(state, viewer), viewer);
  expect(projected("p1")).toMatchObject({
    entity: { title: "Discipline" },
    label: "On chain · Opponent passed Priority",
    showSourceCaption: true,
  });
  expect(projected("p2")?.label).toBe("On chain · You passed Priority");
  expect(showdownView(state)).toMatchObject({
    passLabel: "Pass to resolve Discipline",
    yours: 4,
    theirs: 8,
  });
  const result = applyPriorityActions(state, "p1", [{ type: "pass" }]);
  if (!result.ok) throw new Error(result.error);
  expect(result.state.chain).toHaveLength(0);
  expect(showdownView(result.state)).toMatchObject({ yours: 6, theirs: 8 });
});

it("holds the public source throughout a response window and a resolution decision", () => {
  for (const scene of ["chain", "payment"]) {
    const state = createDecisionScene(scene);
    const board = projectRiftboundPractice(state, "p1");
    const item = state.resolution?.item ?? state.chain.at(-1)!;
    const card = pendingAutomatedCard(state, board, "p1");
    expect(card?.entity.id).toBe(item.spell ?? item.source.id);
    expect(card?.anchorId).toBe(`riftbound-pending:${item.id}`);
    expect(card?.side).toBe(item.controller === "p1" ? "right" : "left");
  }
});

it("identifies a battlefield as the source of a queued or resolving ability for either seat", () => {
  const state = createDecisionScene("prompt-choice");
  const item = state.resolution!.item;
  for (const viewer of ["p1", "p2"] as const) {
    const board = projectRiftboundPractice(state, viewer);
    expect(pendingAutomatedCard(state, board, viewer)).toMatchObject({
      label: "Resolving battlefield ability",
      showSourceCaption: true,
      entity: { title: "Startipped Peak" },
    });
    expect(
      pendingProjectedCard(
        {
          id: item.id,
          card: item.source.id,
          controller: item.controller,
          resolving: false,
        },
        board,
        viewer,
      )?.label,
    ).toBe("Battlefield ability up next");
  }
});

it("does not recover concealed identity from the authoritative source snapshot", () => {
  const state = createDecisionScene("chain");
  const board = projectRiftboundPractice(state, "p2");
  const item = state.chain.at(-1)!;
  board.cards[item.spell ?? item.source.id]!.face = "down";
  expect(pendingAutomatedCard(state, board, "p2")).toBeNull();
});

it("has no pending source after the engine lifecycle ends", () => {
  const state = createDecisionScene("main");
  expect(pendingAutomatedCard(state, projectRiftboundPractice(state, "p1"), "p1")).toBeNull();
});

it("marks a choosing-target stage as an ephemeral local preview", () => {
  const state = createDecisionScene("play-trigger");
  const board = projectRiftboundPractice(state, "p1");
  const prompt = state.prompt;
  if (prompt?.type !== "targets") throw new Error("Scene must stop on a targets prompt");
  const card = pendingProjectedCard(
    {
      id: `choosing:${prompt.trigger.id}`,
      card: prompt.trigger.source.id,
      controller: prompt.trigger.controller,
      resolving: false,
    },
    board,
    "p1",
  );
  expect(card?.ephemeral).toBe(true);
  expect(card?.label).toBe("Choosing target");
  expect(card?.side).toBe("right");
  expect(card?.instanceKey).toBe(prompt.trigger.source.id);
});

it("renders the same source from the minimal hosted payload without engine state", () => {
  const state = createDecisionScene("payment");
  const board = projectRiftboundPractice(state, "p1");
  const item = state.resolution!.item;
  const pending = {
    id: item.id,
    card: item.spell ?? item.source.id,
    controller: item.controller,
    resolving: true,
  };
  expect(pendingProjectedCard(pending, board, "p1")).toEqual(
    pendingAutomatedCard(state, board, "p1"),
  );
  board.cards[pending.card]!.face = "down";
  expect(pendingProjectedCard(pending, board, "p1")).toBeNull();
  expect(pendingProjectedCard(undefined, board, "p1")).toBeNull();
});

it("projects mixed-player responses in resolution order for either viewer", () => {
  const state = createDecisionScene("spell-stack");
  const [first, response, counter] = state.chain;
  for (const viewer of ["p1", "p2"] as const) {
    const { presentation } = projectAutomatedBoardData(state, viewer);
    expect(presentation.pending).toMatchObject({
      id: counter!.id,
      controller: "p1",
      targets: [response!.spell],
    });
    expect(presentation.queued?.map(({ id, controller }) => ({ id, controller }))).toEqual([
      { id: response!.id, controller: "p2" },
      { id: first!.id, controller: "p1" },
    ]);
    const board = projectRiftboundPractice(state, viewer);
    const opponentResponse = pendingProjectedCard(presentation.queued?.[0], board, viewer);
    expect(opponentResponse?.ownerLabel).toBe(viewer === "p1" ? "Opponent" : "You");
  }
});
