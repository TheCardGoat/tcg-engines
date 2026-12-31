import type { I18nProperties, Languages } from "@tcg/lorcana-types";

export const reviveEnchantedI18n: Record<Languages, I18nProperties> = {
  en: {
    name: "Revive",
    text: "Play a character card with cost 5 or less from your discard for free.",
  },
  de: {
    name: "Wiedererwachen",
    text: "Spiele einen Charakter, der 5 oder weniger kostet, kostenlos aus deinem Ablagestapel aus.",
  },
  fr: {
    name: "Ranimer",
    text: "Jouez gratuitement un personnage de votre défausse ayant un coût de 5 ou moins.",
  },
  it: {
    name: "Rivitalizzare",
    text: "Gioca un personaggio con costo 5 o inferiore dai tuoi scarti gratis.",
  },
  es: {
    name: "Reanimar",
    text: "Juega gratis una carta de personaje con coste 5 o menos de tu descarte.",
  },
};
