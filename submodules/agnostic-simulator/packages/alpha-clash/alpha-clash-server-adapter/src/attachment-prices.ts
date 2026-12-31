import {
  attachmentPrices,
  getDefinition,
  type AcCommand,
  type MatchState,
  type PlayerId,
} from "@tcg/alpha-clash-engine";
import type { InteractionAction, InteractionInput } from "@tcg/protocol";
import { readRecord, readStrings, readInteger } from "./command-declarations";

type Attachment = Extract<AcCommand, { type: "attachWeapon" }>;
type Payment = Pick<
  Attachment,
  | "spendTemper"
  | "spendTemperCount"
  | "spendCounters"
  | "costOption"
  | "diminishForAttach"
  | "sendForAttachId"
  | "banishForAttachIds"
>;
type Price = ReturnType<typeof attachmentPrices>[number];

function describe(state: MatchState, price: Price) {
  const lines = Object.entries(price.pips)
    .filter(([, n]) => n > 0)
    .map(([color, n]) => n + " " + color);
  if (price.spendTemper)
    lines.push(`Remove ${price.spendTemperCount ?? 1} Temper for ${price.spendTemper}`);
  if (price.spendCounters)
    lines.push(
      `Remove ${price.spendCounters.counters.join(" + ")} from ${getDefinition(state, price.spendCounters.cardId).name} (${price.spendCounters.cardId})`,
    );
  if (price.diminishForAttach) lines.push(`Diminish ${price.diminishForAttach}`);
  if (price.sendForAttachId)
    lines.push(
      `Send ${getDefinition(state, price.sendForAttachId).name} (${price.sendForAttachId}) to Oblivion`,
    );
  if (price.banishForAttachIds)
    lines.push(
      "Banish " +
        price.banishForAttachIds
          .map((id) => getDefinition(state, id).name + " (" + id + ")")
          .join(" and ") +
        " from Oblivion and lose " +
        price.loseHealth +
        " health",
    );
  return lines.join(" · ") || "No resources";
}

/** The state version binds the option to the engine's exact payment list. */
export function attachmentPaymentInput(
  action: InteractionAction,
  state: MatchState,
  seat: PlayerId,
): Extract<InteractionInput, { kind: "option-selection" }> | undefined {
  const [type, weaponId] = action.id.split(":");
  if ((type !== "attachWeapon" && type !== "detachWeapon") || !weaponId) return;
  const prices = attachmentPrices(state, weaponId, seat, type === "attachWeapon");
  const needsCards = prices.some((p) => p.banishForAttachIds || p.sendForAttachId);
  if (!needsCards && prices.length < 2) return;
  const options = prices.flatMap((price, i) =>
    price.payable ? [{ id: String(i), text: { key: describe(state, price) }, enabled: true }] : [],
  );
  if (!options.length || (!needsCards && options.length === 1 && options[0].id === "0")) return;
  return {
    kind: "option-selection",
    id: "attachmentPayment",
    text: { key: "Choose how to pay" },
    required: true,
    min: 1,
    max: 1,
    options,
  };
}

export function readAttachmentPayment(
  state: MatchState,
  seat: PlayerId,
  weaponId: string,
  attach: boolean,
  payload: Record<string, unknown>,
): Payment {
  const index = payload.attachmentPayment;
  // Bot commands carry the actual cost fields, interaction submissions carry an index.
  const direct = [
    payload.costOption,
    payload.spendTemper,
    payload.spendTemperCount,
    payload.spendCounters,
    payload.diminishForAttach,
    payload.sendForAttachId,
    payload.banishForAttachIds,
  ].some((value) => value !== undefined);
  if (!direct && index === undefined) return {};
  if (
    !state.cards[weaponId] ||
    state.cards[weaponId].controller !== seat ||
    state.cards[weaponId].faceDown
  )
    throw Error("Unavailable Weapon.");
  const prices = attachmentPrices(state, weaponId, seat, attach);
  let price: Price | undefined;
  if (index !== undefined) {
    if (direct || typeof index !== "string" || !/^(0|[1-9][0-9]*)$/.test(index))
      throw Error("Invalid attachment payment.");
    price = prices[Number(index)];
  } else {
    const payment =
      payload.spendCounters === undefined ? undefined : readRecord(payload.spendCounters);
    const counters = readStrings(payment?.counters);
    const temperCount = readInteger(payload.spendTemperCount);
    const diminish = readInteger(payload.diminishForAttach);
    const banished = readStrings(payload.banishForAttachIds);
    price = prices.find(
      (p) =>
        p.payable &&
        (payload.costOption === undefined || payload.costOption === p.option) &&
        payload.spendTemper === p.spendTemper &&
        temperCount === p.spendTemperCount &&
        diminish === p.diminishForAttach &&
        payload.sendForAttachId === p.sendForAttachId &&
        (p.banishForAttachIds
          ? p.banishForAttachIds.length === banished?.length &&
            p.banishForAttachIds.every((id) => banished?.includes(id))
          : banished === undefined) &&
        (payment
          ? p.spendCounters &&
            p.spendCounters.cardId === payment.cardId &&
            counters?.length === p.spendCounters.counters.length &&
            counters.every((n, i) => n === p.spendCounters?.counters[i])
          : !p.spendCounters),
    );
  }
  if (!price?.payable) throw Error("Invalid attachment payment.");
  return {
    costOption: price.option,
    spendTemper: price.spendTemper,
    spendTemperCount: price.spendTemperCount,
    spendCounters: price.spendCounters,
    diminishForAttach: price.diminishForAttach,
    sendForAttachId: price.sendForAttachId,
    banishForAttachIds: price.banishForAttachIds,
  };
}
