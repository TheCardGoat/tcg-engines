import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/i-m-avenging.generated.ts";
const clash = { type: "card", cardTypes: ["clash"], zones: ["clash"] } as const;
const distracted = { ...clash, controller: "opponent", status: "ready" } as const;
const grant = {
  type: "grantAbility",
  target: { type: "declared", index: 0, selector: clash },
  ability: {
    kind: "triggered",
    text: "Trigger - Attack: Distract target ready Clash card you don't control.",
    trigger: { event: "attackDeclared" },
    effects: [
      {
        type: "chooseTarget",
        target: distracted,
        effects: [{ type: "distract", target: { ...distracted, chosen: true } }],
      },
    ],
  },
} as const;
const send = {
  type: "sendToOblivion",
  target: {
    type: "declared",
    index: 0,
    selector: { type: "card", cardTypes: ["accessory"], subtypes: ["trap"], zones: ["accessory"] },
  },
} as const;
export const IMAvenging = defineCard(acPrintedCard, {
  effects: [],
  modes: [
    { label: "Grant the attack distraction trigger", effects: [grant] },
    { label: "Send a Trap to Oblivion", effects: [send] },
    {
      label: "Choose both",
      condition: {
        type: "cardCount",
        target: {
          type: "card",
          cardTypes: ["clashground"],
          zones: ["clashground"],
          controller: "friendly",
        },
        comparison: { operator: "gte", value: 1 },
      },
      effects: [grant, { ...send, target: { ...send.target, index: 1 } }],
    },
  ],
});
