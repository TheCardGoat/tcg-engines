import { getAllCardsSync } from "@tcg/lorcana-cards/cards/sync";
import {
  getCardNameVariants,
  type LorcanaProjectedBoardView,
  type ResolutionExecutionOptions,
} from "@tcg/lorcana-engine";
import {
  buildPlayerInteractionView,
  buildPendingPromptQueue,
  buildResolutionAmountSelectionState,
} from "@tcg/lorcana-interaction";
import type { PlayerId } from "@tcg/lorcana-types";
import type { InteractionAction, InteractionInput, InteractionSubmission } from "@tcg/protocol";

export const entryModeInput = {
  kind: "boolean",
  id: "enterPlayExerted",
  text: { key: "How should this character enter play?" },
  trueText: { key: "Exerted" },
  falseText: { key: "Ready" },
} satisfies InteractionInput;

type Values = InteractionSubmission["values"];
export type LorcanaCommand = { move: string; args: Record<string, unknown> };
export type AddLorcanaAction = (
  id: string,
  label: string,
  intent: InteractionAction["intent"],
  inputs: InteractionInput[],
  command: (values: Values) => LorcanaCommand | undefined,
  source?: string,
) => void;

function resolveCommand(
  id: string,
  bag: boolean,
  options: ResolutionExecutionOptions,
  selectedTargets?: readonly string[],
): LorcanaCommand {
  if (!bag) return { move: "resolveEffect", args: { effectId: id, params: options } };
  const { targets } = options;
  const params =
    targets && "kind" in targets
      ? {
          ...options,
          slottedTargets: targets,
          targets:
            selectedTargets ??
            Object.values(targets).flatMap((value) => (Array.isArray(value) ? value : [])),
        }
      : options;
  return { move: "resolveBag", args: { bagId: id, params } };
}

export function addPendingInteractions(
  board: LorcanaProjectedBoardView,
  actor: PlayerId,
  moves: readonly string[],
  add: AddLorcanaAction,
) {
  const queue = buildPendingPromptQueue(board);
  const canChooseBag =
    moves.includes("resolveBag") && !board.pendingChoice && !board.pendingEffects.length;
  if (canChooseBag) {
    for (const effect of board.bagEffects) {
      if (effect.selectionContext || effect.controllerId !== actor) continue;
      const name = effect.sourceId && board.cards[effect.sourceId]?.fullName;
      add(
        "bag:" + effect.id,
        name ? "Resolve · " + name : "Resolve ability",
        "activate",
        [],
        () => resolveCommand(effect.id, true, {}),
        effect.sourceId,
      );
    }
  }
  for (const entry of canChooseBag ? queue.entries : queue.active ? [queue.active] : []) {
    const bag = entry.origin === "bag";
    if (!moves.includes(bag ? "resolveBag" : "resolveEffect")) continue;
    const prompt = buildPlayerInteractionView(board, actor, { pendingRequestId: entry.requestId });
    const active = prompt.activePrompt;
    if (!active || active.requestId !== entry.requestId || prompt.viewerRole !== "chooser")
      continue;
    function offer(
      id: string,
      label: string,
      inputs: InteractionInput[],
      payload: (values: Values) => ResolutionExecutionOptions | null,
    ) {
      add(
        "resolve:" + entry.requestId + ":" + id,
        label,
        "choose-option",
        inputs,
        (values) => {
          const params = payload(values);
          return params
            ? resolveCommand(
                entry.requestId,
                bag,
                params,
                Array.isArray(values.targets) ? values.targets : undefined,
              )
            : undefined;
        },
        active?.sourceCardId,
      );
    }

    for (const choice of prompt.interactions) {
      switch (choice.kind) {
        case "select-choice":
          if (choice.legal) offer("option:" + choice.index, choice.label, [], () => choice.payload);
          break;
        case "accept-optional":
          offer("accept", choice.acceptLabel, [], () => choice.payload);
          break;
        case "decline-optional":
          offer("decline", choice.rejectLabel, [], () => choice.payload);
          break;
        case "decline-target-prompt":
          offer("decline", "Decline", [], () => choice.payload);
          break;
        case "name-card": {
          const names = [...new Set(getAllCardsSync().flatMap(getCardNameVariants))].sort();
          offer(
            "name",
            "Name a card",
            [
              {
                kind: "option-selection",
                id: "name",
                text: { key: "Card name" },
                min: 1,
                max: 1,
                options: names.map((name) => ({ id: name, text: { key: name }, enabled: true })),
              },
            ],
            (values) =>
              Array.isArray(values.name) && values.name[0]
                ? choice.buildPayload(values.name[0])
                : null,
          );
          break;
        }
      }
    }

    const context = entry.selectionContext;
    if (context.kind === "target-selection" || context.kind === "discard-choice") {
      const cards = context.cardCandidateIds;
      const players = context.playerCandidateIds;
      const candidates = [
        ...cards.map((id) => ({
          entity: { kind: "card" as const, instanceId: id },
          text: { key: board.cards[id]?.fullName ?? "Card" },
          enabled: true,
        })),
        ...players.map((id) => ({
          entity: { kind: "player" as const, instanceId: id },
          text: { key: "Player " + (board.playerOrder.indexOf(id) + 1) },
          enabled: true,
        })),
      ];
      if (candidates.length && active.minSelections <= candidates.length) {
        const slots = active.slots ?? [];
        const snapshots = Object.fromEntries(
          [...new Set([...cards, ...slots.flatMap((slot) => slot.targetCardId ?? [])])].flatMap(
            (id) => {
              const card = board.cards[id];
              return card
                ? [
                    [
                      id,
                      { label: card.fullName ?? "", isMasked: !card.fullName, damage: card.damage },
                    ],
                  ]
                : [];
            },
          ),
        );
        function amountFor(ids: readonly string[]) {
          let next = 0;
          const selectedTargets = slots.length
            ? slots.flatMap(
                (slot) => slot.targetCardId ?? (slot.autoResolved ? [] : (ids[next++] ?? [])),
              )
            : ids;
          return buildResolutionAmountSelectionState({
            payload: entry.effect.payload,
            selectedTargets,
            cardSnapshotsById: snapshots,
          });
        }
        const amount = amountFor([]);
        // Single-target choices can have different damage caps. Keep each displayed range
        // valid for every target in that action, including named-card replacements.
        const groups = new Map<number, typeof candidates>();
        for (const candidate of candidates) {
          const max =
            amount && active.maxSelections === 1
              ? amountFor([candidate.entity.instanceId])!.max
              : (amount?.max ?? 0);
          const group = groups.get(max) ?? [];
          group.push(candidate);
          groups.set(max, group);
        }
        for (const [max, group] of groups) {
          offer(
            groups.size === 1 ? "targets" : "targets:" + max,
            groups.size === 1 ? "Choose targets" : amount!.label + " (0–" + max + ")",
            [
              {
                kind: "entity-selection",
                id: "targets",
                role: "target",
                text: { key: "Choose targets in order" },
                entityKinds: ["card", "player"],
                min: active.minSelections,
                max: Math.min(active.maxSelections, group.length),
                ordered: true,
                candidates: group,
              },
              ...(amount
                ? [
                    {
                      kind: "number" as const,
                      id: "amount",
                      text: { key: amount.label },
                      min: 0,
                      max,
                      step: 1,
                      required: true,
                    },
                  ]
                : []),
              ...(context.playCardEntryModeCandidateIds?.length ? [entryModeInput] : []),
            ],
            (values) => {
              const ids = Array.isArray(values.targets) ? values.targets : [];
              const selectedCards = ids.flatMap((id) => cards.find((card) => card === id) ?? []);
              const selectedPlayers = ids.flatMap(
                (id) => players.find((player) => player === id) ?? [],
              );
              let payload = buildPlayerInteractionView(board, actor, {
                pendingRequestId: entry.requestId,
                pendingSelectedCardIds: selectedCards,
                pendingSelectedPlayerIds: selectedPlayers,
              }).submission.submitPayload;
              if (payload && amount) {
                const chosen = values.amount;
                if (
                  typeof chosen !== "number" ||
                  !Number.isInteger(chosen) ||
                  chosen < 0 ||
                  chosen > amountFor(ids)!.max
                )
                  return null;
                payload = { ...payload, amount: chosen };
              }
              if (
                payload &&
                selectedCards.some((id) => context.playCardEntryModeCandidateIds?.includes(id))
              ) {
                return { ...payload, enterPlayExerted: values.enterPlayExerted === true };
              }
              return payload;
            },
          );
        }
      } else if (prompt.submission.canSubmit || active.autoRejected) {
        offer("resolve", "Resolve ability", [], () => prompt.submission.submitPayload ?? {});
      }
    }
    const revealed = active.scryRevealed;
    const destinations = active.scryDestinations;
    if (revealed?.length && destinations?.length) {
      offer(
        "scry",
        "Place revealed cards",
        [
          {
            kind: "entity-partition",
            id: "placements",
            text: { key: "Place revealed cards" },
            entityKind: "card",
            candidates: revealed.map((card) => ({
              entity: { kind: "card", instanceId: card.cardId },
              text: { key: card.label },
              enabled: true,
            })),
            assignment: "exhaustive",
            routes: destinations.map((dest) => ({
              id: dest.id,
              text: { key: dest.label },
              kind: "destination",
              ordered: dest.orderingEnabled,
              min: dest.min,
              max: dest.max ?? revealed.length,
              candidateIds: revealed
                .filter((card) => card.eligibleDestinationIds.includes(dest.id))
                .map((card) => card.cardId),
            })),
          },
        ],
        (values) => {
          const routes = values.placements;
          if (!routes || typeof routes !== "object" || Array.isArray(routes)) return null;
          return buildPlayerInteractionView(board, actor, {
            pendingRequestId: entry.requestId,
            pendingScryAssignments: destinations.map((dest) => {
              const ids = routes[dest.id];
              return { id: dest.id, zone: dest.zone, cards: Array.isArray(ids) ? ids : [] };
            }),
          }).submission.submitPayload;
        },
      );
    }
  }
}
