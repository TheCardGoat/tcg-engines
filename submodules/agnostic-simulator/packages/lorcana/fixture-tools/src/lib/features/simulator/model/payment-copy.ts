import { m } from "$lib/i18n/messages.js";
import type {
  ResolutionSelectionOption,
  TargetResolutionSelectionContext,
} from "@tcg/lorcana-engine";

export function getPaymentOptionLabel(
  option: Pick<ResolutionSelectionOption, "label" | "payment">,
): string {
  const p = option.payment;
  if (!p) return option.label;
  if (p.kind === "funding") {
    if (p.drops === 0) return m["sim.payment.funding.ink"]({ ink: p.ink });
    const drops =
      p.drops === 1
        ? m["sim.inkDropsBadge.countOne"]({ count: p.drops })
        : m["sim.inkDropsBadge.countMany"]({ count: p.drops });
    if (p.ink === 0) return m["sim.payment.funding.drops"]({ drops });
    return m["sim.payment.funding.mixed"]({ ink: p.ink, drops });
  }
  switch (p.cost) {
    case "standard":
      return m["sim.payment.method.ink"]({});
    case "shift":
      return p.shift === "discard"
        ? m["sim.payment.method.shiftDiscard"]({})
        : p.shift === "deck-bottom"
          ? m["sim.payment.method.shiftBottom"]({})
          : m["sim.actions.label.shiftCard"]({});
    case "sing":
      return m["sim.payment.method.sing"]({});
    case "singTogether":
      return m["sim.card.tags.singTogether.label"]({});
    case "sacrifice":
      return m["sim.payment.method.banishItem"]({});
    case "exert-items":
      return m["sim.payment.method.exertItems"]({});
    case "put-on-deck-bottom":
      return m["sim.payment.method.toyBottom"]({});
    default:
      return option.label;
  }
}

export function getPaymentTargetLabel(
  context: TargetResolutionSelectionContext,
): string | undefined {
  switch (context.paymentField) {
    case "entryMode":
      return m["sim.payment.target.entry"]({});
    case "shiftTargets":
      return m["sim.payment.target.shift"]({});
    case "discardCards":
      return m["sim.payment.target.discard"]({});
    case "deckBottomTargets":
      return m["sim.payment.target.fiveBottom"]({});
    case "singer":
      return m["sim.payment.target.singer"]({});
    case "singers":
      return m["sim.payment.target.singers"]({});
    case "sacrificeTarget":
      return m["sim.payment.target.banishItem"]({});
    case "exertTargets":
      return m["sim.payment.target.exertItems"]({});
    case "deckBottomTarget":
      return m["sim.payment.target.toyBottom"]({});
    default:
      return context.promptLabel;
  }
}
