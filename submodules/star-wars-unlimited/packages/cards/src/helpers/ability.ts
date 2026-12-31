import type {
  SwuAbility,
  SwuAbilityLimit,
  SwuCondition,
  SwuCost,
  SwuEffect,
  SwuKeyword,
  SwuTarget,
  SwuTrigger,
} from "@tcg/star-wars-unlimited-types";

interface AbilityInput {
  readonly text: string;
  readonly from?: SwuAbility["from"];
  readonly effects?: readonly SwuEffect[];
  readonly target?: SwuTarget;
  readonly costs?: readonly SwuCost[];
  readonly conditions?: readonly SwuCondition[];
  readonly optional?: boolean;
  readonly limit?: SwuAbilityLimit;
}

function makeAbility(
  kind: SwuAbility["kind"],
  input: AbilityInput,
  extras: { readonly trigger?: SwuTrigger; readonly keyword?: SwuKeyword } = {},
): SwuAbility {
  return {
    kind,
    text: input.text,
    ...(input.from && { from: input.from }),
    effects: input.effects ?? [],
    ...(input.target ? { target: input.target } : {}),
    ...(input.costs ? { costs: input.costs } : {}),
    ...(input.conditions ? { conditions: input.conditions } : {}),
    ...(input.optional === undefined ? {} : { optional: input.optional }),
    ...(input.limit ? { limit: input.limit } : {}),
    ...(extras.trigger ? { trigger: extras.trigger } : {}),
    ...(extras.keyword ? { keyword: extras.keyword } : {}),
  };
}

export const ability = {
  // Use for equivalent wording only. Reprints can carry earlier labels and reminder text.
  reprint(source: readonly SwuAbility[], labels: readonly string[]): SwuAbility[] {
    if (source.length !== labels.length || labels.some((label) => !label.trim())) {
      throw new Error("Check reprint labels against the current abilities");
    }
    return source.map((rule, i) => ({ ...rule, text: labels[i] }));
  },
  deployOrPilot(minimum: number): SwuAbility {
    return {
      kind: "action",
      face: "leader",
      trigger: { event: "epicAction" },
      text:
        "With " +
        minimum +
        " resources, deploy as a unit or as a pilot on a friendly Vehicle without a Pilot.",
      mayDeployAsPilot: true,
      limit: "oncePerGame",
      conditions: [
        {
          type: "resources",
          controller: "friendly",
          comparison: { operator: "gte", value: minimum },
        },
      ],
      effects: [{ type: "move", target: { type: "self" }, to: "groundArena" }],
    };
  },
  action(input: AbilityInput): SwuAbility {
    return makeAbility("action", input, { trigger: { event: "action" } });
  },
  constant(input: AbilityInput): SwuAbility {
    return makeAbility("constant", input);
  },
  keyword(keyword: SwuKeyword, text: string): SwuAbility {
    return makeAbility("keyword", { text }, { keyword });
  },
  onAttack(input: AbilityInput): SwuAbility {
    return makeAbility("triggered", input, { trigger: { event: "attack" } });
  },
  replacement(input: AbilityInput & { readonly replaces?: SwuTrigger }): SwuAbility {
    return makeAbility("replacement", input, {
      trigger: input.replaces ?? { event: "replacement" },
    });
  },
  triggered(trigger: SwuTrigger, input: AbilityInput): SwuAbility {
    return makeAbility("triggered", input, { trigger });
  },
  whenPlayed(input: AbilityInput): SwuAbility {
    return makeAbility("triggered", input, { trigger: { event: "played" } });
  },
};
