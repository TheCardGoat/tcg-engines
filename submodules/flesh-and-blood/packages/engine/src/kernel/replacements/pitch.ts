import type { FabRulesSnapshot } from "../transaction-kernel.ts";
import type { FabProposedEventGroup } from "../../rules/events.ts";
import { reduceFabEventJournal } from "../event-journal.ts";
import { isPitchGainReplacement, singleUsePitchBonus } from "./admission.ts";
import { kernelReplacementFor } from "./apply.ts";
import { collectApplicableReplacementCandidates } from "./collect.ts";

/** Run the same mandatory pitch replacements in the isolated payment preview.
 * The original proposal stays unchanged for the final journal transaction. */
export function previewPaymentJournal(
  state: FabRulesSnapshot,
  groups: readonly FabProposedEventGroup[],
) {
  const pitches = groups.flatMap((group) => group.events.filter((event) => event.name === "pitch"));
  if (!pitches.length) return reduceFabEventJournal(state, groups);
  const replacements = collectApplicableReplacementCandidates(state, pitches)
    .filter((candidate) => !candidate.optional && isPitchGainReplacement(candidate.effect))
    // Quote the maximum legal gain if the payer can order two replacements.
    // The full transaction still asks the payer for their preferred order.
    .sort((a, b) => (singleUsePitchBonus(b.effect) ?? 0) - (singleUsePitchBonus(a.effect) ?? 0))
    .map((candidate) => kernelReplacementFor(candidate));
  return reduceFabEventJournal(state, groups, { replacements });
}
