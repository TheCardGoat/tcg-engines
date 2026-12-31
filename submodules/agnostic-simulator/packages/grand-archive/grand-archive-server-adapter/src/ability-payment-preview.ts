import type { EntityCandidate, InteractionInput, InteractionSubmissionValue } from "@tcg/protocol";
import type {
  GrandArchiveCommand,
  GrandArchiveMatchRuntime,
  GrandArchivePayableCost,
  GrandArchiveCostPreviewStep,
  GrandArchiveReservePaymentSource,
} from "@tcg/grand-archive-engine/simulator";
import { grandArchiveObjectId } from "@tcg/grand-archive-engine/runtime";

type CardCommand = Extract<GrandArchiveCommand, { move: "activate-card" }>;
type Payment = Pick<
  CardCommand,
  | "reservePayment"
  | "costSelections"
  | "costPaymentOrders"
  | "costOptionIndex"
  | "payOptionalCost"
  | "brewIngredientIds"
  | "kindleCardIds"
  | "paymentContributions"
>;

function index(value: string): number {
  if (!/^(0|[1-9][0-9]*)$/.test(value) || !Number.isSafeInteger(Number(value)))
    throw new Error("Invalid payment index.");
  return Number(value);
}
function ids(value: InteractionSubmissionValue): string[] {
  if (!Array.isArray(value) || value.some((id) => !id.trim()))
    throw new Error("Payment selections must be identifiers.");
  return value;
}
type Payer = { runtime: GrandArchiveMatchRuntime; actorId: string };

// The selection contains entity IDs. The engine validates the payment method,
// ownership, keyword and cost against its own candidates before committing.
export function memorySources(selected: readonly string[], payer: Payer) {
  const floatingMemoryCardIds: ReturnType<typeof grandArchiveObjectId>[] = [];
  const activeMemoryObjectIds: ReturnType<typeof grandArchiveObjectId>[] = [];
  for (const raw of selected) {
    const id = grandArchiveObjectId(raw);
    const object = payer.runtime.state.objects[id];
    if (object?.zone === "field" && object.controllerId === payer.actorId)
      activeMemoryObjectIds.push(id);
    else floatingMemoryCardIds.push(id);
  }
  return {
    floatingMemoryCardIds,
    ...(activeMemoryObjectIds.length ? { activeMemoryObjectIds } : {}),
  };
}

export function readGrandArchivePaymentDraft(
  values: Readonly<Record<string, InteractionSubmissionValue>>,
  payer?: Payer,
): Payment {
  const contributionIds =
    values["payment:contributions"] === undefined
      ? undefined
      : ids(values["payment:contributions"]);
  const contributionValues = new Map<string, Record<string, InteractionSubmissionValue>>();
  const reserveParts: { start: number; sources: GrandArchiveReservePaymentSource[] }[] = [];
  const costSelections: NonNullable<Payment["costSelections"]>[number][] = [];
  const costPaymentOrders: { path: number[]; order: number[] }[] = [];
  let kindleCardIds: CardCommand["kindleCardIds"];
  let brewIngredientIds: CardCommand["brewIngredientIds"];
  let costOptionIndex: number | undefined;
  let payOptionalCost: boolean | undefined;
  for (const [id, value] of Object.entries(values)) {
    if (!id.startsWith("payment:")) continue;
    if (id === "payment:contributions") continue;
    if (id.startsWith("payment:contribution:")) {
      const match = /^payment:contribution:([^:]+):(.+)$/.exec(id);
      if (!match) throw new Error("Invalid contribution payment input.");
      let ruleId: string;
      try {
        ruleId = decodeURIComponent(match[1]!);
      } catch {
        throw new Error("Invalid contribution identity.");
      }
      if (encodeURIComponent(ruleId) !== match[1] || !contributionIds?.includes(ruleId))
        throw new Error("Payment does not belong to a selected contribution.");
      if (match[2]!.startsWith("contribution") || ["brew", "kindle"].includes(match[2]!))
        throw new Error("Invalid nested contribution payment.");
      const nested = contributionValues.get(ruleId) ?? {};
      nested[`payment:${match[2]}`] = value;
      contributionValues.set(ruleId, nested);
    } else if (id.startsWith("payment:reserve:")) {
      reserveParts.push({
        start: index(id.slice("payment:reserve:".length)),
        sources: ids(value).map((source) => {
          if (source.startsWith("card:") && source.length > 5)
            return { kind: "card", cardId: grandArchiveObjectId(source.slice(5)) };
          if (source.startsWith("reservable:") && source.length > 11)
            return { kind: "reservable", objectId: grandArchiveObjectId(source.slice(11)) };
          throw new Error("Unknown reserve payment source.");
        }),
      });
    } else if (id.startsWith("payment:memory-selection:")) {
      const position = index(id.slice("payment:memory-selection:".length));
      if (position >= Object.keys(values).length || costSelections[position] !== undefined)
        throw new Error("Invalid memory payment selection position.");
      const selected = ids(value);
      const randomOnly = selected.length === 1 && selected[0]!.startsWith("random:");
      if (randomOnly && index(selected[0]!.slice("random:".length)) === 0)
        throw new Error("Random memory confirmation requires a positive amount.");
      if (!payer && !randomOnly && selected.length)
        throw new Error("Missing memory payment context.");
      costSelections[position] = {
        kind: "memory-payment",
        ...(randomOnly || !payer ? { floatingMemoryCardIds: [] } : memorySources(selected, payer)),
      };
    } else if (id.startsWith("payment:selection:")) {
      const position = index(id.slice("payment:selection:".length));
      // Bound array allocation by the number of submitted fields, never an arbitrary client index.
      if (position >= Object.keys(values).length || costSelections[position] !== undefined)
        throw new Error("Invalid payment selection position.");
      if (typeof value === "object" && value !== null && !Array.isArray(value)) {
        const allocations = Object.entries(value)
          .map(([id, amount]) => {
            if (
              !id.trim() ||
              typeof amount !== "number" ||
              !Number.isSafeInteger(amount) ||
              amount < 0
            )
              throw new Error(
                "Counter allocations require object identifiers and non-negative safe integers.",
              );
            return { objectId: grandArchiveObjectId(id), amount };
          })
          .filter(({ amount }) => amount > 0);
        costSelections[position] = { kind: "counter-allocation", allocations };
      } else costSelections[position] = ids(value).map(grandArchiveObjectId);
    } else if (id.startsWith("payment:order:")) {
      const path = id.slice("payment:order:".length);
      costPaymentOrders.push({
        path: path ? path.split(".").map(index) : [],
        order: ids(value).map(index),
      });
    } else if (id === "payment:kindle") {
      kindleCardIds = ids(value).map(grandArchiveObjectId);
    } else if (id === "payment:brew") {
      brewIngredientIds = ids(value).map(grandArchiveObjectId);
    } else if (id === "payment:option") {
      const selected = ids(value);
      if (selected.length !== 1) throw new Error("Choose one alternative cost.");
      costOptionIndex = index(selected[0]!);
    } else if (id === "payment:optional") {
      if (typeof value !== "boolean") throw new Error("Choose whether to pay the optional cost.");
      payOptionalCost = value;
    } else throw new Error("Unknown payment input.");
  }
  const reservePayment: GrandArchiveReservePaymentSource[] = [];
  for (const part of reserveParts.sort((a, b) => a.start - b.start)) {
    if (part.start !== reservePayment.length)
      throw new Error("Reserve payment steps must be consecutive.");
    reservePayment.push(...part.sources);
  }
  const paymentContributions = contributionIds?.map((ruleId) => {
    const nested = contributionValues.get(ruleId) ?? {};
    const { ["payment:sources"]: sourceValue, ...structured } = nested;
    return {
      ruleId,
      ...readGrandArchivePaymentDraft(structured, payer),
      ...(sourceValue !== undefined
        ? { paymentSourceIds: ids(sourceValue).map(grandArchiveObjectId) }
        : {}),
    };
  });
  return {
    ...(paymentContributions !== undefined ? { paymentContributions } : {}),
    ...(kindleCardIds !== undefined ? { kindleCardIds } : {}),
    ...(brewIngredientIds !== undefined ? { brewIngredientIds } : {}),
    ...(reserveParts.length ? { reservePayment } : {}),
    ...(costSelections.length ? { costSelections } : {}),
    ...(costPaymentOrders.length ? { costPaymentOrders } : {}),
    ...(costOptionIndex !== undefined ? { costOptionIndex } : {}),
    ...(payOptionalCost !== undefined ? { payOptionalCost } : {}),
  };
}

function costText(cost: GrandArchivePayableCost): string {
  switch (cost.kind) {
    case "pay-reserve-with-counters": {
      const counter =
        typeof cost.method.counter === "string" ? cost.method.counter : cost.method.counter.named;
      return `${costText(cost.cost)} by removing ${counter} counters`;
    }
    case "pay-reserve-with-kindle":
      return `${costText(cost.cost)} (Kindle available)`;
    case "brew":
      return "Sacrifice Brew ingredients";
    case "all":
      return cost.costs.map(costText).join("; ");
    case "one-of":
      return `Choose: ${cost.costs.map(costText).join(" or ")}`;
    case "optional":
      return `Optional: ${costText(cost.cost)}`;
    case "pay-reserve":
      return `Pay ${typeof cost.amount === "number" ? cost.amount : "the declared"} reserve`;
    case "pay-memory":
      return `Pay ${typeof cost.amount === "number" ? cost.amount : "the declared"} memory`;
    case "rest":
    case "select-and-rest":
      return "Rest";
    case "wake":
      return "Wake up";
    case "sacrifice":
    case "select-and-sacrifice":
      return "Sacrifice";
    case "banish-self":
      return "Banish this card";
    case "discard-self":
      return "Discard this card";
    case "move-self":
    case "select-and-move":
      return `Move from ${cost.from.replaceAll("-", " ")} to ${cost.to.replaceAll("-", " ")}`;
    case "add-counter":
      return "Add counters";
    case "remove-counter":
    case "select-and-remove-counters":
      return "Remove counters";
    case "recover":
      return "Recover damage";
    case "take-damage":
      return "Take damage";
    case "select-and-reveal":
    case "reveal":
      return "Reveal cards";
    case "delevel-champion":
      return "Delevel your champion";
  }
}

function memorySourceLabel(
  step: Extract<GrandArchiveCostPreviewStep, { activeCandidateIds?: readonly string[] }>,
) {
  const instructions: string[] = [];
  if (step.kind === "memory-cost") instructions.push(`Pay ${step.amount} memory.`);
  const active = step.activeCandidateIds?.length ?? 0;
  if (active > 0) instructions.push("Sacrifice field objects with Active Memory.");
  if (step.candidateIds.length > active)
    instructions.push("Banish graveyard cards with Floating Memory.");
  if (step.kind === "memory-cost")
    instructions.push("The remainder is paid with random memory cards.");
  else if (!step.minimum) instructions.push("You can choose none.");
  return instructions.join(" ");
}

export function grandArchivePaymentInputs(
  steps: readonly GrandArchiveCostPreviewStep[],
  candidates: ReadonlyMap<string, EntityCandidate>,
): InteractionInput[] {
  const candidate = (id: string) => {
    const result = candidates.get(id);
    if (!result) throw new Error("This payment needs a private selection context.");
    return result;
  };
  return steps.map((step): InteractionInput => {
    const base = { id: step.id, required: true };
    if (step.kind === "memory-cost" && step.candidateIds.length === 0 && step.amount > 0)
      return {
        ...base,
        kind: "option-selection",
        text: { key: `Pay ${step.amount} memory by banishing random memory cards.` },
        min: 1,
        max: 1,
        options: [
          {
            id: `random:${step.amount}`,
            text: { key: `Pay ${step.amount} random memory` },
            enabled: true,
          },
        ],
      };
    switch (step.kind) {
      case "contribution-choice":
        return {
          ...base,
          kind: "option-selection",
          required: false,
          text: { key: "Choose contribution methods in payment order, or choose none." },
          min: 0,
          max: step.options.length,
          options: step.options.map((option) => ({
            id: option.ruleId,
            text: {
              key: `${option.sourceId ? (candidate(option.sourceId).text?.key ?? "Payment source") : "Payment method"}: ${option.cost ? costText(option.cost) : "Banish eligible cards"} to pay ${option.costKind}`,
            },
            enabled: true,
          })),
        };
      case "reserve-payment": {
        if (step.amount > step.candidates.length)
          throw new Error("There are not enough reserve payment sources.");
        return {
          ...base,
          kind: "option-selection",
          text: { key: `Pay ${step.amount} reserve.` },
          min: step.amount,
          max: step.amount,
          options: step.candidates.map((source) => {
            const id = source.kind === "card" ? source.cardId : source.objectId;
            const view = candidate(id);
            return {
              id: `${source.kind}:${id}`,
              entity: view.entity,
              text: view.text ?? { key: "Payment card" },
              enabled: true,
            };
          }),
        };
      }
      case "memory-payment":
        return {
          ...base,
          kind: "option-selection",
          text: { key: `Pay ${step.amount} memory by banishing random memory cards.` },
          required: true,
          min: 1,
          max: 1,
          options: [
            {
              id: String(step.amount),
              text: { key: `Pay ${step.amount} random memory` },
              enabled: true,
            },
          ],
        };
      case "memory-cost":
      case "memory-source-payment":
      case "floating-memory-payment":
      case "kindle-payment":
      case "brew-payment":
      case "cost-selection": {
        if (step.kind === "cost-selection" && step.allowRepeated && step.candidateIds.length > 0) {
          if (step.cost.kind !== "select-and-remove-counters" || !step.counterAmounts)
            throw new Error("Counter payment has no native allocation limits.");
          const balances = step.counterAmounts;
          const capacity = step.cost.singleObject
            ? Math.max(...balances.map(({ maximum }) => maximum))
            : balances.reduce(
                (total, entry) => Math.min(Number.MAX_SAFE_INTEGER, total + entry.maximum),
                0,
              );
          const maximum = Math.min(step.maximum ?? capacity, capacity);
          if (step.minimum > maximum) throw new Error("There are not enough eligible counters.");
          return {
            ...base,
            kind: "entity-allocation",
            role: "cost",
            entityKinds: ["card"],
            text: { key: "Choose how many counters to remove from each object." },
            required: step.minimum > 0,
            totalMin: step.minimum,
            totalMax: maximum,
            allowEmpty: step.minimum === 0,
            ...(step.cost.singleObject ? { maxRecipients: 1 } : {}),
            candidates: balances.map(({ objectId, maximum: available }) => ({
              ...candidate(objectId),
              min: 0,
              max: Math.min(available, maximum),
            })),
          };
        }
        const eligible = step.candidateIds.map(candidate);
        const maximum = Math.min(step.maximum ?? eligible.length, eligible.length);
        if (step.minimum > maximum)
          throw new Error("There are not enough eligible payment objects.");
        return {
          ...base,
          kind: "entity-selection",
          role: "cost",
          text: {
            key:
              step.kind === "cost-selection"
                ? costText(step.cost)
                : step.kind === "memory-cost" || step.kind === "memory-source-payment"
                  ? memorySourceLabel(step)
                  : step.kind === "kindle-payment"
                    ? "Banish Fire cards from your graveyard to pay with Kindle"
                    : step.kind === "floating-memory-payment"
                      ? step.minimum > 0
                        ? "Banish Floating Memory cards from your graveyard to finish the memory payment"
                        : "Banish Floating Memory cards from your graveyard, or choose none"
                      : "Sacrifice Brew ingredients",
          },
          required: step.minimum > 0,
          min: step.minimum,
          max: maximum,
          ordered: false,
          entityKinds: ["card"],
          candidates: eligible,
        };
      }
      case "cost-order":
        return {
          ...base,
          kind: "ordering",
          text: { key: "Choose the cost payment order." },
          entityKind: "resource",
          min: step.costs.length,
          max: step.costs.length,
          candidates: step.costs.map((cost, i) => ({
            entity: { kind: "resource", instanceId: String(i) },
            text: { key: `${i + 1}. ${costText(cost)}` },
            enabled: true,
          })),
        };
      case "cost-option":
        return {
          ...base,
          kind: "option-selection",
          text: { key: "Choose a cost." },
          min: 1,
          max: 1,
          options: step.costs.map((cost, i) => ({
            id: String(i),
            text: {
              key: step.labels?.[i] ? `${costText(cost)} — ${step.labels[i]}` : costText(cost),
            },
            enabled: true,
          })),
        };
      case "optional-cost":
        return {
          ...base,
          kind: "boolean",
          text: { key: `Pay the optional cost: ${costText(step.cost)}?` },
          trueText: { key: "Pay" },
          falseText: { key: "Decline" },
        };
    }
  });
}
