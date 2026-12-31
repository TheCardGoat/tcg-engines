import type { GrandArchiveEffect } from "@tcg/grand-archive-types";
import type { GrandArchiveStackItem } from "../../game/model.ts";
import { GrandArchiveUnsupportedRuleError } from "./evaluation.ts";
import { applyGrandArchiveInlineRestrictions } from "../../rules/abilities/ability-restrictions.ts";

export function itemEffect(
  item: GrandArchiveStackItem,
  ability = itemAbility(item),
): GrandArchiveEffect | undefined {
  if (item.kind === "replacement-follow-up") return item.effect;
  if (
    item.kind === "card-activation" ||
    item.kind === "materialization" ||
    item.kind === "bestowment"
  ) {
    const effects = [
      ...(ability?.effect ? [applyGrandArchiveInlineRestrictions(ability, ability.effect)] : []),
      ...(item.activationResult?.afterResolutionEffects ?? []),
    ];
    const [first, ...rest] = effects;
    if (!first) return undefined;
    return rest.length === 0 ? first : { kind: "sequence", effects: [first, ...rest] };
  }
  if (!ability) return undefined;
  if ("effect" in ability && ability.effect) {
    return applyGrandArchiveInlineRestrictions(ability, ability.effect);
  }
  if ("intrinsic" in ability && ability.intrinsic && ability.keyword.name === "intercept") {
    return {
      kind: "optional",
      player: "controller",
      allOrNothing: true,
      effect: {
        kind: "retarget",
        subject: { kind: "current-attack" },
        chooser: "controller",
        oldTarget: { kind: "event-recipient" },
        newTarget: { kind: "source" },
        requireNewTargetObedience: true,
      },
    };
  }
  if ("intrinsic" in ability && ability.intrinsic && ability.keyword.name === "vigor") {
    return { kind: "wake", subject: { kind: "source" } };
  }
  if ("intrinsic" in ability && ability.intrinsic && ability.keyword.name === "foster") {
    return {
      kind: "set-object-state",
      subject: { kind: "source" },
      state: "fostered",
      value: true,
    };
  }
  if ("intrinsic" in ability && ability.intrinsic && ability.keyword.name === "preserve") {
    return {
      kind: "sequence",
      effects: [
        {
          kind: "move",
          subject: { kind: "source" },
          from: "graveyard",
          destination: { zone: "material-deck" },
          facing: "face-up",
          bindResultAs: "preserved-card",
        },
        {
          kind: "set-object-state",
          subject: { kind: "bound", binding: "preserved-card" },
          state: "preserved",
          value: true,
        },
      ],
    };
  }
  if ("cascade" in ability && ability.cascade) {
    const selected = item.selectedModeIds.flatMap((modeId) => {
      const mode = ability.cascade?.modes.find((entry) => entry.id === modeId);
      return mode ? [mode] : [];
    });
    if (selected.length > 1) {
      throw new Error("A Cascade ability selected more than one corresponding effect");
    }
    return selected[0]?.effect;
  }
  throw new GrandArchiveUnsupportedRuleError("intrinsic stack ability registry");
}

export function itemAbility(item: GrandArchiveStackItem) {
  return item.kind === "replacement-follow-up" ? undefined : item.ability;
}

function allEmbeddedModes(
  effect: import("@tcg/grand-archive-types").GrandArchiveEffect,
): readonly import("@tcg/grand-archive-types").GrandArchiveModeEffect[] {
  switch (effect.kind) {
    case "select-modes":
      return effect.modes;
    case "sequence":
      return effect.effects.flatMap(allEmbeddedModes);
    case "conditional":
      return [
        ...allEmbeddedModes(effect.then),
        ...(effect.else ? allEmbeddedModes(effect.else) : []),
      ];
    case "perform-as":
    case "bind-value":
    case "attempt":
      return allEmbeddedModes(effect.effect);
    case "unless-performed":
      return [...allEmbeddedModes(effect.alternative), ...allEmbeddedModes(effect.otherwise)];
    default:
      return [];
  }
}

export function selectedModes(item: GrandArchiveStackItem, ability = itemAbility(item)) {
  const explicit = ability?.modes?.modes ?? [];
  const cascade = ability && "cascade" in ability ? (ability.cascade?.modes ?? []) : [];
  const effect = itemEffect(item, ability);
  const embedded = effect ? allEmbeddedModes(effect) : [];
  return item.selectedModeIds.map((id) => {
    const mode = [...explicit, ...cascade, ...embedded].find((candidate) => candidate.id === id);
    if (!mode) throw new Error(`Selected mode no longer exists: ${id}`);
    return mode;
  });
}
