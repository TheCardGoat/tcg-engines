import { defineFamilyI18n } from "../../authoring/family-i18n.ts";
import { eideticEndpoint } from "./eidetic-endpoint.ts";

export const eideticEndpointI18n = defineFamilyI18n(eideticEndpoint, {
  en: {
    name: "Eidetic Endpoint",
    typeText: "Chaos Ranger Action - Arrow Attack",
    text: "When this is put face-up into your arsenal, turn all cards in all arsenals face-up.\nGo again",
  },
});
export const {
  red: eideticEndpointRedI18n,
  yellow: eideticEndpointYellowI18n,
  blue: eideticEndpointBlueI18n,
} = eideticEndpointI18n.cards;
