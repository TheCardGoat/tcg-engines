import type { AcEffect, AcTarget } from "@tcg/alpha-clash-types";
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/sacrificial-strength.generated.ts";

const resource: AcTarget = {
  type: "card",
  controller: "friendly",
  zones: ["resource"],
  status: "engaged",
};
const readyResource: AcEffect = { type: "ready", target: { ...resource, chosen: true } };
const clash: AcTarget = {
  type: "card",
  controller: "friendly",
  zones: ["clash"],
  cardTypes: ["clash"],
};

export const SacrificialStrength = defineCard(acPrintedCard, {
  effects: [
    {
      type: "chooseTarget",
      target: clash,
      moveRequirement: "sendOblivion",
      prompt: "Choose a Clash card to send to Oblivion",
      effects: [{ type: "sendToOblivion", target: { ...clash, chosen: true } }],
    },
    {
      type: "chooseTarget",
      target: resource,
      prompt: "Choose the first resource to ready",
      effects: [
        readyResource,
        {
          type: "chooseTarget",
          target: resource,
          prompt: "Choose the second resource to ready",
          effects: [readyResource],
        },
      ],
    },
  ],
});
