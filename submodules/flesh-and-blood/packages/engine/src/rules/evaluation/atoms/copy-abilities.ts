import type { FabContinuousAtom } from "../../continuous/ir.ts";
import type { FabActiveContinuousAtom, FabEvaluatedRule, FabRulesFacts } from "../../rules-view.ts";
import { applyAbility } from "./ability.ts";
import { contextFor, record, resolveTarget, type MutableObject } from "../atom-support.ts";

export function applyCopyAbilitiesAtom(
  entry: FabActiveContinuousAtom,
  subject: MutableObject,
  objects: ReadonlyMap<string, MutableObject>,
  facts: FabRulesFacts,
  rules: readonly FabEvaluatedRule[],
  atom: Extract<FabContinuousAtom, { kind: "copy-abilities" }>,
): void {
  // CR 1.7.1, 2.12.3. Copy the reference's rules text, including
  // keywords. Stage-six grants still respect "can't gain" restrictions.
  const sources =
    atom.frozenAbilities ??
    resolveTarget(atom.source, contextFor(entry, facts), objects)
      .filter((source) => source !== subject)
      .map((source) => source.copyable ?? source.input.base);
  for (const source of sources) {
    for (const keyword of source.keywords) {
      applyAbility(entry, subject, { kind: "keyword", keyword }, "grant", rules);
    }
    for (const ability of source.abilities) {
      applyAbility(entry, subject, { kind: "ability", ability }, "grant", rules);
    }
  }
  record(subject, entry, "abilities", "copy");
}
