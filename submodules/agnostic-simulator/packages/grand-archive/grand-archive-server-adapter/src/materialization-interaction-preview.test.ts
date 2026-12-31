import { expect, it } from "vitest";
import {
  crystalOfEmpowerment,
  evaporationSynchron,
  nippingKicker,
  spiritOfWind,
  woodlandSquirrels,
  grayWolf,
  giantTortoise,
} from "@tcg/grand-archive-cards";
import type { GrandArchiveCard, GrandArchiveExecutableAbility } from "@tcg/grand-archive-types";
import { GrandArchiveTestEngine, activeMemoryFixture } from "@tcg/grand-archive-engine/testing";
import {
  GrandArchiveMatchRuntime,
  listGrandArchiveLegalCommands,
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "@tcg/grand-archive-engine/simulator";
import {
  INTERACTION_PROTOCOL_VERSION,
  InteractionPreviewResult,
  buildInteractionSubmission,
  type InteractionSubmissionValue,
} from "@tcg/protocol";
import { commandForGrandArchiveSubmission } from "./interaction.ts";
import { GrandArchiveServerEngine } from "./server-engine.ts";
import {
  grandArchiveMaterializationActionId,
  grandArchivePreviewView,
} from "./interaction-preview.ts";

it.each([
  { minimum: 0, mixed: false },
  { minimum: 30, mixed: false },
  { minimum: 30, mixed: true },
])(
  "restores materialization choices without exposing random memory (minimum $minimum, mixed $mixed)",
  ({ minimum, mixed }) => {
    if (crystalOfEmpowerment.layout.kind !== "single-faced") throw new Error("Expected face");
    const card: GrandArchiveCard<GrandArchiveExecutableAbility> = {
      ...crystalOfEmpowerment,
      canonicalId: "native-materialization-adapter",
      slug: "native-materialization-adapter",
      layout: {
        kind: "single-faced",
        face: {
          ...crystalOfEmpowerment.layout.face,
          id: "native-materialization-adapter:face:default",
          catalogId: "native-materialization-adapter",
          cost: { kind: "memory", amount: mixed ? 4 : 3 },
          abilities: [
            {
              id: "nativeMaterializationAdapter-a1",
              kind: "card-resolution",
              text: "Put X counters on target champion.",
              variables: [{ kind: "chosen", symbol: "X", minimum, maximum: 40 }],
              targets: [
                {
                  id: "champion",
                  kind: "target",
                  declared: "announcement",
                  chooser: "controller",
                  count: { kind: "exactly", amount: 1 },
                  candidates: {
                    kind: "object",
                    zones: ["field"],
                    player: "each-opponent",
                    filter: { kind: "type", oneOf: ["CHAMPION"] },
                  },
                },
              ],
              effect: {
                kind: "add-counter",
                subject: { kind: "bound", binding: "champion" },
                counter: { named: "materialized" },
                amount: { kind: "variable", symbol: "X" },
              },
            },
          ],
        },
      },
    };
    const base = GrandArchiveTestEngine.startFixture({
      phase: "materialize",
      playerOne: {
        id: "p1",
        champion: spiritOfWind,
        zones: {
          "material-deck": [card],
          field: [evaporationSynchron, ...(mixed ? [activeMemoryFixture(woodlandSquirrels)] : [])],
          graveyard: [nippingKicker],
          memory: [woodlandSquirrels, grayWolf, giantTortoise],
        },
      },
      playerTwo: { id: "p2", champion: spiritOfWind, zones: { graveyard: [nippingKicker] } },
    });
    const synchronId = base.player("p1").card(evaporationSynchron).objectId;
    const state = restoreGrandArchiveMatchSnapshot(
      base.program,
      JSON.parse(
        JSON.stringify(
          serializeGrandArchiveMatchSnapshot({
            ...base.state,
            objects: {
              ...base.state.objects,
              [synchronId]: {
                ...base.state.objects[synchronId]!,
                counters: { "named:refinement": 2 },
              },
            },
          }),
        ),
      ),
    );
    const server = new GrandArchiveServerEngine(
      base.program,
      new GrandArchiveMatchRuntime(base.program, state),
    );
    const sourceId = base.player("p1").card(card).objectId;
    expect(
      listGrandArchiveLegalCommands(base.program, state, base.player("p1").id).some(
        (entry) => entry.command.move === "materialize" && entry.command.cardId === sourceId,
      ),
    ).toBe(minimum === 0);
    const actions = server
      .getInteractionView("p1")
      .actions.filter((action) => action.source?.instanceId === sourceId);
    expect(actions).toHaveLength(1);
    expect(actions[0]?.requiresPreview === true).toBe(minimum === 30);
    const floatingId = base.player("p1").card(nippingKicker).objectId;
    const activeId = mixed
      ? base.player("p1").card(activeMemoryFixture(woodlandSquirrels)).objectId
      : undefined;
    const sourcesField = mixed ? "payment:memory-sources" : "payment:floating-memory";
    const target = base.player("p2").card(spiritOfWind).objectId;
    const actionId = grandArchiveMaterializationActionId({ move: "materialize", cardId: sourceId });
    const ruleId = `static:${synchronId}:rAiEX6Ra4p-a2:0`;
    const counterField = `payment:contribution:${encodeURIComponent(ruleId)}:selection:0`;
    const request = {
      protocolVersion: INTERACTION_PROTOCOL_VERSION,
      stateVersion: server.getStateID(),
      actionId,
    } as const;
    const values: Record<string, InteractionSubmissionValue> = {
      "variable:X": 32,
      "target:champion": [target],
      [sourcesField]: activeId ? [activeId, floatingId] : [floatingId],
      "payment:contributions": [ruleId],
      [counterField]: { [synchronId]: 1 },
      "payment:memory": ["1"],
    };
    const preview = (draft: typeof values) => {
      const result = server.previewInteraction("p1", { ...request, values: draft });
      expect(InteractionPreviewResult.safeParse(result).success, JSON.stringify(result)).toBe(true);
      for (const id of state.zones[base.player("p1").id].memory)
        expect(JSON.stringify(result)).not.toContain(id);
      return result;
    };
    const before = structuredClone(server.runtime.state);
    if (minimum === 30)
      expect(
        server.getInteractionView("p1").actions.find((action) => action.id === actionId),
      ).toMatchObject({
        intent: "move-card",
        requiresPreview: true,
        source: { instanceId: sourceId },
      });
    const floating = preview({ "variable:X": 32, "target:champion": [target] });
    expect(floating.status).toBe("incomplete");
    if (floating.status === "unavailable") throw new Error(floating.message);
    expect(floating.action.inputs.at(-1)).toMatchObject({
      id: sourcesField,
      kind: "entity-selection",
      min: 0,
      max: mixed ? 2 : 1,
    });
    const { [counterField]: _counter, ...missingCounter } = values;
    const counter = preview(missingCounter);
    if (counter.status === "unavailable") throw new Error(counter.message);
    expect(counter.action.inputs.at(-1)).toMatchObject({
      id: counterField,
      kind: "entity-allocation",
      totalMin: 1,
      totalMax: 2,
    });
    const { ["payment:memory"]: _memory, ...missingMemory } = values;
    const memory = preview(missingMemory);
    if (memory.status === "unavailable") throw new Error(memory.message);
    expect(memory.action.inputs.at(-1)).toMatchObject({
      id: "payment:memory",
      kind: "option-selection",
      options: [{ id: "1" }],
    });
    expect(preview({ ...values, "payment:memory": ["2"] }).status).toBe("invalid");
    expect(
      preview({
        ...values,
        [sourcesField]: [base.player("p2").card(nippingKicker).objectId],
      }).status,
    ).toBe("invalid");
    expect(preview({ ...values, [counterField]: { [synchronId]: 3 } }).status).toBe("invalid");
    expect(server.previewInteraction("p2", { ...request, values }).status).toBe("unavailable");
    const ready = preview(JSON.parse(JSON.stringify(values)));
    expect(ready.status).toBe("ready");
    expect(server.runtime.state).toEqual(before);
    if (ready.status !== "ready") throw new Error(JSON.stringify(ready));
    const submission = buildInteractionSubmission({
      view: grandArchivePreviewView("p1", ready),
      action: ready.action,
      values: ready.values,
      correlationId: "materialization-payment",
    });
    expect(
      commandForGrandArchiveSubmission(server.runtime, "p1", submission)?.command,
    ).toMatchObject({ move: "materialize", cardId: sourceId, variables: { X: 32 } });
    expect(commandForGrandArchiveSubmission(server.runtime, "p2", submission)).toBeNull();
    expect(
      commandForGrandArchiveSubmission(server.runtime, "p1", {
        ...submission,
        stateVersion: submission.stateVersion + 1,
      }),
    ).toBeNull();
    if (activeId) {
      // An old client may attach the former Floating Memory field to a mixed payment.
      expect(
        commandForGrandArchiveSubmission(server.runtime, "p1", {
          ...submission,
          values: { ...submission.values, "payment:floating-memory": [floatingId] },
        }),
      ).toBeNull();
      expect(server.runtime.state).toEqual(before);
    }
    const context = { gameId: "materialization-preview", sourceAuthority: "server" as const };
    expect(server.submitInteraction("p1", submission, context).success).toBe(true);
    expect(server.runtime.state.objects[sourceId]!.zone).toBe("effects-stack");
    expect(server.runtime.state.objects[floatingId]!.zone).toBe("banishment");
    if (activeId) expect(server.runtime.state.objects[activeId]!.zone).toBe("graveyard");
    expect(server.runtime.state.objects[synchronId]!.counters["named:refinement"]).toBe(1);
    expect(server.runtime.state.zones[base.player("p1").id].memory).toHaveLength(2);
    expect(server.submitInteraction("p1", submission, context).success).toBe(false);
    expect(preview(values).status).toBe("unavailable");
  },
);
