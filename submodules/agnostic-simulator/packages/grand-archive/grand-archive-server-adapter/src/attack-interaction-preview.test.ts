import { expect, it } from "vitest";
import { hailfinch, spiritOfFire, woodlandSquirrels } from "@tcg/grand-archive-cards";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  GrandArchiveMatchRuntime,
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "@tcg/grand-archive-engine/simulator";
import {
  INTERACTION_PROTOCOL_VERSION,
  InteractionPreviewResult,
  buildInteractionSubmission,
  type InteractionSubmissionValue,
} from "@tcg/protocol";
import { GrandArchiveServerEngine } from "./server-engine.ts";
import { grandArchivePreviewView } from "./interaction-preview.ts";
import { GRAND_ARCHIVE_ATTACK_ACTION_ID } from "./attack-interaction-preview.ts";

it.each([
  ["p1", false, 0],
  ["p2", false, 0],
  ["p1", true, 0],
  ["p2", true, 0],
  ["p1", false, 2],
  ["p2", false, 2],
  ["p1", true, 2],
  ["p2", true, 2],
] as const)(
  "discovers and submits a paid Hailfinch attack after restore for %s, Cleave=%s, Multistrike=%s",
  (actor, cleave, multistrike) => {
    if (woodlandSquirrels.layout.kind !== "single-faced") throw new Error("Expected face");
    const attackerCard: import("@tcg/grand-archive-types").GrandArchiveCard<
      import("@tcg/grand-archive-types").GrandArchiveAbilityDefinition
    > =
      cleave || multistrike
        ? {
            ...woodlandSquirrels,
            canonicalId: "nativeCleave",
            slug: "native-cleave",
            layout: {
              kind: "single-faced",
              face: {
                ...woodlandSquirrels.layout.face,
                id: "nativeCleave:face:default",
                catalogId: "nativeCleave",
                abilities: [
                  ...(cleave
                    ? [
                        {
                          id: "nativeCleave-a1" as const,
                          kind: "static" as const,
                          staticKind: "intrinsic" as const,
                          text: "Synthetic Cleave control.",
                          keyword: { name: "cleave" as const },
                        },
                      ]
                    : []),
                  ...(multistrike
                    ? [
                        {
                          id: "nativeCleave-a2" as const,
                          kind: "static" as const,
                          staticKind: "intrinsic" as const,
                          text: "Synthetic Multistrike control.",
                          keyword: { name: "multistrike" as const, value: multistrike },
                        },
                      ]
                    : []),
                ],
              },
            },
          }
        : woodlandSquirrels;
    const attacker = {
      champion: spiritOfFire,
      zones: {
        field: [attackerCard],
        hand: Array.from({ length: 30 }, () => woodlandSquirrels),
      },
    };
    const defender = {
      champion: spiritOfFire,
      zones: { field: [hailfinch], hand: [woodlandSquirrels] },
    };
    const game = GrandArchiveTestEngine.startFixture({
      playerOne: { id: "p1", ...(actor === "p1" ? attacker : defender) },
      playerTwo: { id: "p2", ...(actor === "p2" ? attacker : defender) },
      firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
    });
    const p = game.player(actor),
      q = game.player(actor === "p1" ? "p2" : "p1");
    const server = new GrandArchiveServerEngine(
      game.program,
      new GrandArchiveMatchRuntime(
        game.program,
        restoreGrandArchiveMatchSnapshot(
          game.program,
          JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state))),
        ),
      ),
    );
    const before = structuredClone(server.runtime.state);
    const action = server
      .getInteractionView(actor)
      .actions.find((action) => action.id === GRAND_ARCHIVE_ATTACK_ACTION_ID);
    expect(action).toMatchObject({ requiresPreview: true, intent: "attack" });
    expect(
      server.getInteractionView(actor).actions.find((action) => action.intent === "attack")?.id,
    ).toBe(GRAND_ARCHIVE_ATTACK_ACTION_ID);
    const request = {
      protocolVersion: INTERACTION_PROTOCOL_VERSION,
      stateVersion: server.getStateID(),
      actionId: GRAND_ARCHIVE_ATTACK_ACTION_ID,
    } as const;
    const preview = (values: Record<string, InteractionSubmissionValue>) => {
      const result = server.previewInteraction(actor, { ...request, values });
      expect(InteractionPreviewResult.safeParse(result).success, JSON.stringify(result)).toBe(true);
      expect(JSON.stringify(result)).not.toContain(q.zone("hand")[0]!.objectId);
      return result;
    };
    expect(preview({}).status).toBe("incomplete");
    const values: Record<string, InteractionSubmissionValue> = {
      attacker: [p.card(attackerCard, { zone: "field" }).objectId],
      weapons: [],
      "attack-kind": [cleave ? "cleave" : "targeted"],
      "attack-targets": cleave ? [] : [q.card(hailfinch).objectId],
      ...(cleave ? { "cleave-player": [q.id] } : {}),
    };
    const participantDraft = { attacker: values.attacker!, weapons: [] };
    const declaration = preview(participantDraft);
    if (declaration.status === "unavailable") throw new Error(declaration.message);
    expect(declaration.action.inputs.at(-1)).toMatchObject({
      id: "attack-kind",
      options: [{ id: cleave ? "cleave" : "targeted" }],
    });
    const targetDraft = preview({
      ...participantDraft,
      "attack-kind": [cleave ? "cleave" : "targeted"],
    });
    if (targetDraft.status === "unavailable") throw new Error(targetDraft.message);
    if (cleave && !multistrike) {
      expect(targetDraft.action.inputs.some((input) => input.id === "attack-targets")).toBe(false);
      expect(targetDraft.action.inputs.at(-1)).toMatchObject({ id: "cleave-player" });
    } else {
      expect(targetDraft.action.inputs.at(-1)).toMatchObject({
        id: "attack-targets",
        min: cleave ? 0 : 1,
        max: Math.min(2, (cleave ? 0 : 1) + multistrike),
      });
    }
    expect(preview({ ...values, "attack-kind": [cleave ? "targeted" : "cleave"] }).status).toBe(
      "invalid",
    );
    if (!multistrike)
      expect(
        preview({
          ...values,
          "attack-targets": [q.card(hailfinch).objectId, q.card(spiritOfFire).objectId],
        }).status,
      ).toBe("invalid");
    const payment = preview(values);
    expect(payment.status, JSON.stringify(payment)).toBe("incomplete");
    if (payment.status === "unavailable") throw new Error(payment.message);
    expect(payment.action.inputs.at(-1)).toMatchObject({ id: "payment:reserve:0", min: 2, max: 2 });
    const hand = p.zone("hand").map((card) => card.objectId);
    const selected = hand.slice(-2);
    values["payment:reserve:0"] = selected.map((id) => `card:${id}`);
    expect(
      preview({ ...values, "payment:reserve:0": [`card:${hand[0]}`, `card:${hand[0]}`] }).status,
    ).toBe("invalid");
    expect(
      preview({
        ...values,
        "attack-targets": [p.card(attackerCard, { zone: "field" }).objectId],
      }).status,
    ).toBe("invalid");
    expect(server.previewInteraction(q.id, { ...request, values }).status).toBe("unavailable");
    const ready = preview(values);
    expect(ready.status, JSON.stringify(ready)).toBe("ready");
    expect(server.runtime.state).toEqual(before);
    if (ready.status !== "ready") throw new Error(JSON.stringify(ready));
    const submission = buildInteractionSubmission({
      view: grandArchivePreviewView(actor, ready),
      action: ready.action,
      values: ready.values,
    });
    const context = { gameId: "native-paid-attack", sourceAuthority: "server" as const };
    expect(server.submitInteraction(q.id, submission, context).success).toBe(false);
    expect(
      server.submitInteraction(
        actor,
        { ...submission, stateVersion: submission.stateVersion + 1 },
        context,
      ).success,
    ).toBe(false);
    expect(server.runtime.state).toEqual(before);
    expect(
      server.submitInteraction(actor, JSON.parse(JSON.stringify(submission)), context).success,
    ).toBe(true);
    expect(server.runtime.state.zones[p.id].memory).toEqual(selected);
    expect(server.runtime.state.combat?.targetIds).toContain(q.card(hailfinch).objectId);
    expect(server.runtime.state.combat?.targetIds).toHaveLength(cleave ? 2 : 1);
    expect(server.submitInteraction(actor, submission, context).success).toBe(false);
  },
);
