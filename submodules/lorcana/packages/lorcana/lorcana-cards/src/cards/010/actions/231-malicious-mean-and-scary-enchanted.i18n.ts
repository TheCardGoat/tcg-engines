import type { I18nProperties, Languages } from "@tcg/lorcana-types";

export const maliciousMeanAndScaryEnchantedI18n: Record<Languages, I18nProperties> = {
  en: {
    name: "Malicious, Mean, and Scary",
    text: "Put 1 damage counter on each opposing character.",
  },
  de: {
    name: "Furchterregend schrecklich",
    text: "Lege je 1 Schadensmarker auf alle gegnerischen Charaktere.",
  },
  fr: {
    name: "Malin, méchant, vilain",
    text: [
      {
        title:
          "(Vous pouvez {E} un personnage coûtant 3 ou plus pour chanter cette chanson gratuitement.)",
      },
      {
        title: "Placez 1 dommage sur chaque personnage adverse.",
      },
    ],
  },
  it: {
    name: "È un Piacere Spaventare",
    text: [
      {
        title:
          "(Un personaggio con costo 3 o superiore può {E} per cantare questa canzone gratis.)",
      },
      {
        title: "Metti 1 segnalino danno su ogni personaggio avversario.",
      },
    ],
  },
  es: {
    name: "Malicioso, malo y aterrador",
    text: "Pon 1 contador de daño en cada personaje contrario.",
  },
};
