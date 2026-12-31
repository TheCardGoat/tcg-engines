import type { RawOPCard } from "./types/scraper.ts";

// Keep Bandai's capture intact. Only supersede the exact obsolete field after
// review. The same ruling applies to alternate illustrations with this number.
interface Correction {
  name: string;
  field: "sub_types" | "card_text";
  printed: string;
  corrected: string;
  notice: string;
}

const law = "Supernovas/Heart Pirates";
const otama =
  "[Activate: Main] You may rest this Character: If there is a Character with a cost of 8 or more, give up to 1 of your opponent's Characters -2000 power during this turn.";
const jugon = "[Your Turn] This Character gains +1000 power for each of your [Kung Fu Jugon].";
const corrections = new Map<string, Correction>([
  [
    "OP14-009",
    {
      name: "Trafalgar Law",
      field: "sub_types",
      printed: "The Seven Warlords of the Sea/" + law,
      corrected: law,
      notice: "https://en.onepiece-cardgame.com/topics/notice-op14-009.php",
    },
  ],
  [
    "OP16-081",
    {
      name: "Otama",
      field: "card_text",
      printed: otama.replace("If there is", "If you have"),
      corrected: otama,
      notice: "https://en.onepiece-cardgame.com/news/notice-op16.html",
    },
  ],
  [
    "OP18-005",
    {
      name: "Kung Fu Jugon",
      field: "card_text",
      printed: jugon.replace("each of your", "every"),
      corrected: jugon,
      notice: "https://en.onepiece-cardgame.com/news/notice_op18.html",
    },
  ],
]);

export function reviewOfficialPrinting(raw: RawOPCard): RawOPCard {
  const fix = corrections.get(raw.card_set_id);
  if (!fix) return raw;
  const value = raw[fix.field]?.replaceAll("−", "-");
  if (raw.card_name !== fix.name || (value !== fix.printed && value !== fix.corrected)) {
    throw new Error(`Review ${raw.card_image_id ?? raw.card_set_id} against ${fix.notice}`);
  }
  return { ...raw, [fix.field]: fix.corrected };
}
