import type { I18nProperties, Languages } from "@tcg/lorcana-types";

export const whatElseCanIDoEnchantedI18n: Record<Languages, I18nProperties> = {
  en: {
    name: "What Else Can I Do?",
    text: "Look at the top 2 cards of your deck. Put one into your hand and the other into your inkwell facedown and exerted. If a character sang this song, your characters gain Ward until the start of your next turn.",
  },
  de: {
    name: "Was kann ich noch tun?",
    text: "Schaue dir die obersten 2 Karten deines Decks an. Nimm 1 davon auf deine Hand und lege die andere verdeckt und erschöpft in deinen Tintenvorrat. Falls einer deiner Charaktere dieses Lied gesungen hat, erhalten deine Charaktere bis zu Beginn deines nächsten Zuges <Behütet>. (Gegnerische Mitspielende können die Charaktere nicht auswählen, außer um sie herauszufordern.)",
  },
  fr: {
    name: "Que sais-je faire d’autre ?",
    text: [
      {
        title:
          "(Vous pouvez {E} un personnage coûtant 5 ou plus pour chanter cette chanson gratuitement.)",
      },
      {
        title:
          "Regardez les 2 cartes du dessus de votre pioche. Ajoutez-en une à votre main et placez l'autre dans votre réserve d'encre, face cachée et épuisée. Si un personnage a chanté cette chanson, vos personnages gagnent <Hors d'atteinte> jusqu'au début de votre prochain tour. (Les adversaires ne peuvent pas choisir ces personnages, hormis pour un défi.)",
      },
    ],
  },
  it: {
    name: "Cos'Altro Farò?",
    text: [
      {
        title:
          "(Un personaggio con costo 5 o superiore può {E} per cantare questa canzone gratis.)",
      },
      {
        title:
          "Guarda le prime 2 carte del tuo mazzo. Aggiungine una alla tua mano e l'altra al tuo calamaio, a faccia in giù e impegnata. Se un personaggio ha cantato questa canzone, i tuoi personaggi ottengono <Protetto> fino all'inizio del tuo prossimo turno. (Gli avversari non possono sceglierli se non per sfidarli.)",
      },
    ],
  },
  es: {
    name: "¿Qué más puedo hacer?",
    text: "Mira las 2 primeras cartas de tu mazo. Pon uno en tu mano y el otro en tu tintero boca abajo y ejerce presión. Si un personaje canta esta canción, tus personajes ganan Protección hasta el comienzo de tu siguiente turno.",
  },
};
