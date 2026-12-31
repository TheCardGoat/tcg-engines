import type { CardBehavior, GameplayCard } from "@tcg/riftbound-types";
import { legacyPreviews } from "./legacy-printings.ts";

// Private preview keys deliberately do not have the form of upstream printing IDs.
export const legacyKey = (number: string) => "preview:lgc:" + number;
const ionian = "preview:lgc:token:ionian";
const chosen = { target: 0 } as const;

const primaryKinds: Record<(typeof legacyPreviews)[number]["cardType"], GameplayCard["kind"]> = {
  "champion unit": "unit",
  "gear unit": "unit",
  unit: "unit",
  gear: "gear",
  "token gear": "gear",
  spell: "spell",
  "signature spell": "spell",
  legend: "legend",
  "basic rune": "rune",
};

const behaviors = new Map<string, CardBehavior>([
  [
    "029",
    {
      effects: [],
      keywords: { ganking: 1 },
      triggers: [
        {
          event: "damage",
          subject: { battlefield: true },
          requiresSurvival: true,
          countPlays: true,
          effects: [
            { type: "mightCounter", to: "self" },
            { type: "points", amount: 1, onTriggerPlay: 3 },
          ],
        },
      ],
    },
  ],
  [
    "041",
    {
      effects: [],
      triggers: [
        {
          event: "play",
          additionalEvents: ["createPermanent"],
          optional: true,
          targets: [{ kind: "gear" }],
          effects: [{ type: "kill", to: chosen }],
        },
      ],
    },
  ],
  [
    "056",
    {
      effects: [],
      triggers: [
        {
          event: "play",
          additionalEvents: ["createPermanent"],
          targets: [
            {
              kind: "card",
              zone: "trash",
              owner: "self",
              oneOf: [
                { zone: "trash", domain: "chaos" },
                { zone: "trash", domain: "order" },
              ],
            },
          ],
          effects: [{ type: "return", to: chosen }],
        },
      ],
    },
  ],
  [
    "095",
    {
      effects: [],
      keywords: { deflect: 3 },
      playLocation: "anyBattlefield",
      countersPerGearDeathOnEntry: 2,
      cannotMoveFromBattlefield: true,
    },
  ],
  ["135", { effects: [{ type: "collectMightyUnit" }] }],
  [
    "171",
    {
      effects: [],
      triggers: [
        {
          event: "play",
          additionalEvents: ["createPermanent"],
          effects: [],
          modes: [
            { label: "Add a counter", effects: [{ type: "mightCounter", to: "self" }] },
            {
              label: "Create an Ionian",
              effects: [{ type: "createUnitToken", cardId: ionian, here: true }],
            },
          ],
        },
      ],
    },
  ],
  [
    "205",
    {
      effects: [],
      triggers: [
        {
          event: "end",
          scope: "any",
          condition: "friendlyTokenDiedThisTurn",
          targets: [{ kind: "unit", relation: "friendly" }],
          effects: [{ type: "mightCounter", to: chosen }],
        },
      ],
    },
  ],
  [
    "214",
    {
      effects: [
        { type: "createGear", cardId: legacyKey("T06"), ready: true },
        { type: "createGear", cardId: legacyKey("T06"), ready: true },
        {
          type: "reflexive",
          ability: {
            targets: [{ kind: "gear", relation: "friendly", min: 0, max: "any" }],
            effects: [{ type: "animateGear", target: 0, untilTurnEnd: { might: 3 } }],
          },
        },
      ],
    },
  ],
  ["223", { effects: [], unitedRepeat: { cost: { energy: 2, power: 1, domains: [] } } }],
  [
    "239",
    {
      effects: [],
      activated: [
        { timing: "reaction", exhaust: true, effects: [{ type: "add", power: "universal" }] },
      ],
    },
  ],
  [
    "T06",
    {
      effects: [],
      activated: [
        {
          timing: "reaction",
          exhaust: true,
          cardCosts: [{ type: "kill", amount: 1, self: true }],
          effects: [{ type: "add", energy: 1 }],
        },
      ],
    },
  ],
]);

export function legacyGameplay(
  released: ReadonlyMap<string, GameplayCard>,
): ReadonlyMap<string, GameplayCard> {
  const records = new Map<string, GameplayCard>();
  for (const printing of legacyPreviews) {
    const { numbers, name, subtitle, tags, domains, cardType, energy, power, might, source } =
      printing;
    const behavior =
      cardType === "basic rune"
        ? released.get("rad-" + numbers[0].toLowerCase())?.behavior
        : behaviors.get(numbers[0]);
    // A future reveal can be reviewed before its logic exists. It must not
    // register as a vanilla card or stop the released registry from loading.
    if (!behavior) continue;
    for (const code of numbers) {
      const id = legacyKey(code);
      if (records.has(id) || released.has(id)) throw new Error("Duplicate preview key " + id);
      records.set(id, {
        id,
        name: subtitle ? name + ", " + subtitle : name,
        kind: primaryKinds[cardType],
        ...(cardType === "gear unit" && { kinds: ["unit", "gear"] }),
        tags,
        domains,
        token: cardType === "token gear",
        champion: cardType === "champion unit",
        signature: cardType === "signature spell",
        cost: { energy: energy ?? 0, power: power ?? 0, domains },
        ...(might !== undefined && { might }),
        rulesText: "",
        sourceUrl: source,
        behavior,
      });
    }
  }
  // Implied by Conscript. There is no separate published collector number.
  records.set(ionian, {
    id: ionian,
    name: "Ionian",
    kind: "unit",
    domains: [],
    tags: ["Ionia"],
    champion: false,
    signature: false,
    token: true,
    cost: { energy: 0, power: 0, domains: [] },
    might: 1,
    behavior: { effects: [] },
    rulesText: "",
    sourceUrl: records.get(legacyKey("171"))!.sourceUrl,
  });
  return records;
}
