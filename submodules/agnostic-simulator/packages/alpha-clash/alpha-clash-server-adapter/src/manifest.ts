import {
  previewResourceCost,
  canPayCost,
  manifestOptions,
  manifestCandidates,
  manifestPaymentSize,
  manifestError,
  type MatchState,
  type PlayerId,
} from "@tcg/alpha-clash-engine";
import type { AcManifestCost } from "@tcg/alpha-clash-types";
import type { InteractionAction, InteractionInput, InteractionSubmission } from "@tcg/protocol";

function label(price: AcManifestCost) {
  switch (price.kind) {
    case "health":
      return `Pay ${price.amount} health`;
    case "diminish":
      return `Diminish ${price.amount} cards`;
    case "wrathTemper":
      return "Return a qualifying Dragon to your deck";
    case "removeCounters":
      return `Remove ${price.amount} ${price.counter} counters`;
    case "send":
      return `Send ${price.amount} to Oblivion`;
    case "engage":
      return `Engage ${price.amount}`;
    case "banish":
      return `Banish ${price.amount}`;
    case "discard":
      return `Discard ${price.amount}`;
    case "return":
      return `Return ${price.amount} to hand`;
  }
}
const when = (id: string) => [{ all: [{ inputId: "manifestRoute", value: [id] }] }];

export function withManifestRoute(
  action: InteractionAction,
  state: MatchState,
  seat: PlayerId,
): InteractionAction {
  const [move, cardId] = action.id.split(":");
  if ((move !== "playCard" && move !== "respond") || !cardId) return action;
  const prices = manifestOptions(state, seat, cardId);
  if (!prices.length) return action;
  // An incomplete target/mode declaration has no final quote yet.
  const quoted = previewResourceCost(state, { type: move, playerId: seat, cardId });
  const normalAvailable = !quoted || canPayCost(state, seat, quoted);
  const payments: InteractionInput[] = [];
  const routes = prices.map((price, manifestIndex) => {
    const id = manifestIndex === 0 ? "manifest" : `manifest:${manifestIndex}`;
    const size = manifestPaymentSize(price);
    const ids = manifestCandidates(state, seat, cardId, price);
    const enabled =
      manifestError(state, {
        type: move,
        playerId: seat,
        cardId,
        manifest: true,
        manifestIndex,
        manifestCardIds: ids.slice(0, size),
      }) === undefined;
    if (size && enabled) {
      // One source may pay several counters. Separate picks preserve repeated
      // instance IDs, which native dispatch checks against the actual balances.
      const slots = price.kind === "removeCounters" ? size : 1;
      const count = slots > 1 ? 1 : size;
      for (let i = 0; i < slots; i++)
        payments.push({
          kind: "entity-selection",
          role: "cost",
          id: `manifestPayment:${manifestIndex}:${i}`,
          text: {
            key:
              price.kind === "removeCounters" ? `${price.counter} counter ${i + 1}` : label(price),
          },
          required: false,
          requiredWhen: when(id),
          min: count,
          max: count,
          ordered: false,
          entityKinds: ["card"],
          candidates: [...new Set(ids)].map((instanceId) => ({
            entity: { kind: "card", instanceId },
            enabled: true,
          })),
        });
    }
    return { id, text: { key: `Manifest · ${label(price)}` }, enabled };
  });
  return {
    ...action,
    enabled: action.enabled && (normalAvailable || routes.some((route) => route.enabled)),
    inputs: [
      {
        kind: "option-selection",
        id: "manifestRoute",
        text: { key: "Choose how to play" },
        required: true,
        min: 1,
        max: 1,
        options: [
          { id: "normal", text: { key: "Pay the resource cost" }, enabled: normalAvailable },
          ...routes,
        ],
      },
      ...payments,
      ...action.inputs.map((input) => {
        if (
          !/^(resourcePayment|xResourcePayment|discountResourcePayment:|healthResourcePayment:|sacrificeResourcePayment:|costResources)/.test(
            input.id,
          )
        )
          return input;
        const normal = when("normal");
        return {
          ...input,
          required: false,
          requiredWhen: input.requiredWhen?.length
            ? input.requiredWhen.map((condition) => ({ all: [...condition.all, ...normal[0].all] }))
            : normal,
        };
      }),
    ],
  };
}

export function manifestDeclaration(
  route: string | undefined,
  values: InteractionSubmission["values"],
) {
  if (!route || route === "normal") return {};
  const manifestIndex = route === "manifest" ? 0 : Number(route.split(":")[1]);
  const manifestCardIds = Object.entries(values)
    .filter(([id]) => id.startsWith(`manifestPayment:${manifestIndex}:`))
    .flatMap(([, value]) =>
      Array.isArray(value) ? value.filter((v): v is string => typeof v === "string") : [],
    );
  return {
    manifest: true,
    ...(manifestIndex ? { manifestIndex } : {}),
    ...(manifestCardIds.length ? { manifestCardIds } : {}),
  };
}
