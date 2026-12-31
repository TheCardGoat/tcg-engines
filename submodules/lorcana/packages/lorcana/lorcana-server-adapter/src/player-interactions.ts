import {
  addPendingInteractions,
  entryModeInput,
  type LorcanaCommand,
} from "./pending-interactions";
import { hasBodyguard, hasMayEnterPlayExertedOption, getShiftRules } from "@tcg/lorcana-engine";
import type { AvailableMoveId, LorcanaClient, MoveOptionSelectableCost } from "@tcg/lorcana-engine";
import {
  INTERACTION_PROTOCOL_VERSION,
  validateInteractionSubmission,
  type EngineInteractionView,
  type InteractionAction,
  type InteractionInput,
  type InteractionSubmission,
} from "@tcg/protocol";

type Values = InteractionSubmission["values"];
type Command = LorcanaCommand | undefined;

const labels: Record<AvailableMoveId, string> = {
  activateAbility: "Activate ability",
  challenge: "Challenge",
  chooseWhoGoesFirst: "Choose starting player",
  concede: "Concede",
  moveCharacterToLocation: "Move to location",
  passTurn: "End turn",
  playCard: "Play",
  putCardIntoInkwell: "Ink",
  quest: "Quest",
  questWithAll: "Quest with all",
  shiftCard: "Shift",
  singCard: "Sing",
};

function selectedIds(value: Values[string]): string[] {
  return typeof value === "string" ? [value] : Array.isArray(value) ? value : [];
}

function shiftCostText(cost: MoveOptionSelectableCost, fallback: string): string {
  const type = cost.cardType ? cost.cardType + " " : "";
  const cards = cost.count + " " + type + (cost.count === 1 ? "card" : "cards");
  if (cost.kind === "discardCards") return "Discard " + cards;
  if (cost.kind === "putOnDeckBottom")
    return "Put " + cards + " from discard on the bottom of the deck";
  return fallback;
}

/** Rebuild from a seated client on every accepted version. The wire carries no native payload. */
export function lorcanaPlayerInteractions(client: LorcanaClient) {
  const board = client.getBoard();
  const actorId = client.getClientPlayerId();
  const player = board.playerOrder.find((id) => id === actorId);
  const actions: InteractionAction[] = [];
  const commands = new Map<string, (values: Values) => Command>();
  const request = `${board.gameID}:${actorId}:${board.stateID}`;
  function add(
    id: string,
    label: string,
    intent: InteractionAction["intent"],
    inputs: InteractionInput[],
    command: (values: Values) => Command,
    source?: string,
  ) {
    actions.push({
      id,
      requestId: request,
      text: { key: label },
      intent,
      enabled: true,
      inputs,
      ...(source ? { source: { kind: "card" as const, instanceId: source } } : {}),
    });
    commands.set(id, command);
  }
  function selectCards(
    ids: string[],
    label: string,
    min = 1,
    max = 1,
  ): Extract<InteractionInput, { kind: "entity-selection" }> {
    return {
      kind: "entity-selection",
      id: "cards",
      role: "target",
      text: { key: label },
      entityKinds: ["card"],
      min,
      max,
      ordered: false,
      candidates: ids.map((id) => ({
        entity: { kind: "card", instanceId: id },
        text: { key: board.cards[id]?.fullName ?? "Card" },
        enabled: true,
      })),
    };
  }

  function costFields(costs: readonly MoveOptionSelectableCost[], forShift = false) {
    const labels: Record<MoveOptionSelectableCost["kind"], string> = {
      discardCards: "Discard cards",
      revealCards: "Reveal cards",
      exertCharacters: "Exert characters",
      exertItems: "Exert items",
      banishCharacters: "Banish characters",
      banishItems: "Banish items",
      putOnDeckBottom: "Put cards on the bottom of the deck",
    };
    return costs.map((cost) => ({
      ...selectCards(
        cost.candidateCardIds,
        forShift ? shiftCostText(cost, labels[cost.kind]) : labels[cost.kind],
        cost.count,
        cost.count,
      ),
      id: cost.kind,
      role: "cost" as const,
    }));
  }
  function costGroups(costs: readonly MoveOptionSelectableCost[]) {
    let variants: { costs: MoveOptionSelectableCost[]; keys: string[]; names: string[] }[] = [
      { costs: [], keys: [], names: [] },
    ];
    for (const cost of costs) {
      variants = variants.flatMap((variant) =>
        cost.candidateGroups
          ? cost.candidateGroups
              .filter((group) => group.length >= cost.count)
              .map((group) => ({
                costs: [...variant.costs, { ...cost, candidateCardIds: group }],
                keys: [...variant.keys, group[0]!],
                names: [...variant.names, client.getCardDefinitionByInstanceId(group[0]!).name],
              }))
          : [{ ...variant, costs: [...variant.costs, cost] }],
      );
    }
    return variants;
  }
  function selectedCosts(costs: readonly MoveOptionSelectableCost[], values: Values) {
    return Object.fromEntries(costs.map((cost) => [cost.kind, selectedIds(values[cost.kind])]));
  }

  const nativeMoves = client.enumerateMoves();
  if (player && board.status !== "finished")
    addPendingInteractions(board, player, nativeMoves, add);
  if (
    board.status !== "finished" &&
    nativeMoves.includes("alterHand") &&
    board.pendingMulligan.some((id) => id === actorId)
  ) {
    const hand = board.players[actorId]!.hand;
    add(
      "alterHand",
      "Choose cards to replace",
      "mulligan",
      hand.length ? [selectCards(hand, "Cards to replace", 0, hand.length)] : [],
      (values) => ({
        move: "alterHand",
        args: { playerId: actorId, cardsToMulligan: selectedIds(values.cards) },
      }),
    );
  }
  function discover(inkDrops: number) {
    const funding = inkDrops ? { inkDrops } : {};
    for (const { moveId, selectableCardIds } of client.getAvailableMoves(funding)) {
      if (
        inkDrops &&
        moveId !== "playCard" &&
        moveId !== "activateAbility" &&
        moveId !== "moveCharacterToLocation" &&
        moveId !== "shiftCard"
      )
        continue;
      if (moveId === "chooseWhoGoesFirst") {
        if (board.choosingFirstPlayer === actorId) {
          for (const [index, playerId] of board.playerOrder.entries()) {
            add(`first:${playerId}`, `Player ${index + 1} goes first`, "choose-option", [], () => ({
              move: moveId,
              args: { playerId },
            }));
          }
        }
        continue;
      }
      if (moveId === "passTurn" || moveId === "questWithAll" || moveId === "concede") {
        add(
          moveId,
          labels[moveId],
          moveId === "passTurn" ? "pass" : moveId === "concede" ? "concede" : "activate",
          [],
          () => ({ move: moveId, args: moveId === "concede" ? { playerId: actorId } : {} }),
        );
        continue;
      }
      for (const cardId of selectableCardIds) {
        const id = `${moveId}:${cardId}`;
        const label = `${labels[moveId]} · ${board.cards[cardId]?.fullName ?? "Card"}`;
        if (moveId === "quest" || moveId === "putCardIntoInkwell") {
          add(
            id,
            label,
            moveId === "quest" ? "activate" : "resource-card",
            [],
            () => ({ move: moveId, args: { cardId } }),
            cardId,
          );
          continue;
        }
        const definition = client.getCardDefinitionByInstanceId(cardId);
        function offer(
          id: string,
          label: string,
          intent: InteractionAction["intent"],
          inputs: InteractionInput[],
          command: (values: Values) => Command,
        ) {
          const entryChoice =
            intent === "play-card" &&
            definition.cardType === "character" &&
            (hasBodyguard(definition) || hasMayEnterPlayExertedOption(definition));
          add(
            id + (inkDrops ? ":drops:" + inkDrops : ""),
            label +
              (inkDrops && moveId !== "shiftCard"
                ? " · Use up to " + inkDrops + (inkDrops === 1 ? " ink drop" : " ink drops")
                : ""),
            intent,
            entryChoice ? [...inputs, entryModeInput] : inputs,
            (values) => {
              const result = command(values);
              if (!result) return;
              return {
                move: result.move,
                args: {
                  ...result.args,
                  ...funding,
                  ...(entryChoice ? { enterPlayExerted: values.enterPlayExerted === true } : {}),
                },
              };
            },
            cardId,
          );
        }
        const options = client.getMoveOptions(moveId, cardId, funding);
        const targets = options.flatMap((option) =>
          option.kind === "card" ? [option.cardId] : [],
        );
        if (moveId === "singCard") {
          for (const option of options) {
            if (option.kind !== "singTogether") continue;
            const singers = option.singers.map((singer) => singer.cardId);
            add(
              id + ":together",
              label + " together",
              "play-card",
              [
                selectCards(
                  singers,
                  "Choose singers with total cost " + option.requiredTotal + " or more",
                  1,
                  singers.length,
                ),
              ],
              (values) => ({
                move: "playCard",
                args: { cardId, cost: "singTogether", singers: selectedIds(values.cards) },
              }),
              cardId,
            );
          }
        }
        if (moveId === "shiftCard") {
          const targetOptions = options.filter((option) => option.kind === "card");
          const shiftRules = getShiftRules(definition);
          const multi = shiftRules?.multiShift;
          const groups = multi
            ? Array.from(
                client.multiShiftGroups(
                  cardId,
                  targets,
                  targetOptions[0]?.selectableCosts ?? [],
                  inkDrops,
                ),
                (bases) => ({ bases, costs: targetOptions[0]?.selectableCosts ?? [] }),
              )
            : targetOptions.map((option) => ({
                bases: [option.cardId],
                costs: option.selectableCosts ?? [],
              }));
          for (const { bases, costs } of groups) {
            const base = bases[0]!;
            const inkCost = costs.length ? undefined : client.getShiftInkCost(cardId, base);
            if (inkDrops > (inkCost ?? 0)) continue;
            const costLabel = costs.map((cost) => cost.kind).join("-");
            const fields = costFields(costs, true);
            const paymentLabels = fields.map((field) => field.text.key);
            if (inkCost !== undefined) paymentLabels.push(inkCost - inkDrops + " ink");
            if (inkDrops)
              paymentLabels.push(inkDrops + (inkDrops === 1 ? " ink drop" : " ink drops"));
            if (shiftRules?.inkDropsCost)
              paymentLabels.push(
                "Remove " +
                  shiftRules.inkDropsCost +
                  (shiftRules.inkDropsCost === 1 ? " ink drop" : " ink drops"),
              );
            const names = bases
              .map((baseId) => {
                const name = board.cards[baseId]?.fullName ?? "card";
                const play = board.players[actorId]!.play;
                if (
                  !play.some((other) => other !== baseId && board.cards[other]?.fullName === name)
                )
                  return name;
                return name + " (position " + (play.indexOf(baseId) + 1) + ")";
              })
              .join(" and ");
            offer(
              [id, ...bases, ...(costLabel ? [costLabel] : [])].join(":"),
              label +
                " onto " +
                names +
                (paymentLabels.length ? " · " + paymentLabels.join(" + ") : ""),
              "play-card",
              fields,
              (values) => {
                const payment = selectedCosts(costs, values);
                return {
                  move: "playCard",
                  args: {
                    cardId,
                    cost: "shift",
                    shiftTarget: bases[0],
                    ...(bases.length > 1 ? { additionalShiftTargets: bases.slice(1) } : {}),
                    ...(payment.discardCards ? { discardCards: payment.discardCards } : {}),
                    ...(payment.putOnDeckBottom
                      ? { deckBottomTargets: payment.putOnDeckBottom }
                      : {}),
                  },
                };
              },
            );
          }
          continue;
        }
        if (moveId === "playCard") {
          const context = player && client.getPlayCardTargetSelectionContext(cardId, player);
          const inputs =
            context && targets.length
              ? [
                  selectCards(
                    targets,
                    "Choose targets",
                    context.minSelections,
                    Math.min(targets.length, context.maxSelections),
                  ),
                ]
              : [];
          const targetArgs = (values: Values) =>
            values.cards ? { targets: selectedIds(values.cards) } : {};
          if (
            client.validateMove("playCard", { args: { cardId, cost: "standard", ...funding } })
              .valid
          ) {
            offer(id, label, "play-card", inputs, (values) => ({
              move: "playCard",
              args: { cardId, cost: "standard", ...targetArgs(values) },
            }));
          }
          if (!inkDrops)
            for (const cost of client.getAlternativePlayCosts(cardId)) {
              const field = costFields([cost])[0]!;
              offer(
                id + ":" + cost.kind,
                label + " · " + field.text.key,
                "play-card",
                [...inputs, field],
                (values) => {
                  const cards = selectedIds(values[cost.kind]);
                  const args =
                    cost.kind === "banishItems"
                      ? { cost: "sacrifice", sacrificeTarget: cards[0] }
                      : cost.kind === "exertItems"
                        ? { cost: "exert-items", exertTargets: cards }
                        : { cost: "put-on-deck-bottom", deckBottomTarget: cards[0] };
                  return { move: "playCard", args: { cardId, ...args, ...targetArgs(values) } };
                },
              );
            }
        } else if (moveId === "activateAbility") {
          for (const option of options) {
            if (option.kind !== "ability" || inkDrops > (option.inkCost ?? 0)) continue;
            const costs = option.selectableCosts ?? [];
            for (const variant of costGroups(costs)) {
              const groupLabel = variant.names.join(" · ");
              offer(
                [id, option.abilityIndex, ...variant.keys].join(":"),
                [label, option.abilityLabel, ...(groupLabel ? [groupLabel] : [])].join(" · "),
                "activate",
                costFields(variant.costs),
                (values) => ({
                  move: moveId,
                  args: {
                    cardId,
                    abilityIndex: option.abilityIndex,
                    ...(costs.length ? { costs: selectedCosts(costs, values) } : {}),
                  },
                }),
              );
            }
          }
        } else if (targets.length) {
          offer(
            id,
            label,
            moveId === "challenge"
              ? "attack"
              : moveId === "moveCharacterToLocation"
                ? "move-card"
                : "play-card",
            [selectCards(targets, moveId === "challenge" ? "Choose defender" : "Choose card")],
            (values) => {
              const [target] = selectedIds(values.cards);
              switch (moveId) {
                case "challenge":
                  return { move: moveId, args: { attackerId: cardId, defenderId: target } };
                case "moveCharacterToLocation":
                  return { move: moveId, args: { characterId: cardId, locationId: target } };
                case "singCard":
                  return { move: "playCard", args: { cardId, cost: "sing", singer: target } };
              }
            },
          );
        }
      }
    }
  }
  if (board.status !== "finished") {
    const held = board.players[actorId]?.inkDrops ?? 0;
    for (let drops = 0; drops <= held; drops++) discover(drops);
  }
  const view: EngineInteractionView = {
    gameSlug: "lorcana",
    actorId,
    stateVersion: board.stateID,
    protocolVersion: INTERACTION_PROTOCOL_VERSION,
    actions,
    status: board.status === "finished" ? "game-over" : actions.length ? "ready" : "waiting",
  };
  return {
    view,
    command(submission: InteractionSubmission) {
      if (!validateInteractionSubmission(view, submission).ok) return undefined;
      return commands.get(submission.actionId)?.(submission.values);
    },
  };
}
