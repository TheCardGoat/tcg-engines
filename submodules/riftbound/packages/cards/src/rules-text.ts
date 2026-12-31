import { formatRiftboundText } from "./display-text.ts";

export type RiftboundRulesPart =
  | { kind: "text"; text: string }
  | {
      kind: "keyword";
      raw: string;
      keyword: string;
      label: string;
      tone: "action" | "reaction" | "keyword";
      chevron?: boolean;
    }
  | { kind: "control"; raw: string; control: "badge-end" | "ability-group" | "no-text" }
  | { kind: "energy"; raw: string; amount: string; label: string }
  | { kind: "symbol"; raw: string; symbol: string; label: string; imageUrl: string };

// Canonical keys are independent of the localized badge text. These aliases also
// cover inflected Portuguese keyword mentions in the authored translation catalog.
const keywordNames: Record<string, readonly string[]> = {
  add: ["Add", "Adicione", "Adicionar", "Adicionam"],
  accelerate: ["Accelerate", "Acelerar"],
  action: ["Action", "Ação"],
  assault: ["Assault", "Assalto"],
  backline: ["Backline", "Retaguarda"],
  ambush: ["Ambush", "Emboscada"],
  buff: ["Buff", "Fortaleça", "Fortalecê"],
  burn: ["Burn", "Queimar", "Queime", "Queima"],
  deathknell: ["Deathknell", "Último Suspiro"],
  deflect: ["Deflect", "Desviar"],
  deploy: ["Deploy", "Implantar"],
  disarm: ["Disarm", "Desarmar"],
  empower: ["Empower", "Empoderar"],
  empowered: ["Empowered", "Empoderado", "Empoderada", "Empoderadas"],
  equip: ["Equip", "Equipar"],
  flow: ["Flow", "Fluxo"],
  ganking: ["Ganking"],
  hidden: ["Hidden", "Oculto"],
  hunt: ["Hunt", "Caça"],
  legion: ["Legion", "Legião"],
  level: ["Level", "Nível"],
  mighty: ["Mighty", "Poderoso", "Poderosa", "Poderosas"],
  predict: ["Predict", "Prever", "Preveja", "Prevê"],
  "quick-draw": ["Quick-Draw", "Saque Rápido"],
  reaction: ["Reaction", "Reação"],
  repeat: ["Repeat", "Repetir"],
  shield: ["Shield", "Escudo"],
  "show-off": ["Show Off", "Exibir", "Exiba"],
  stun: ["Stun", "Atordoar", "Atordoe", "Atordoá-la"],
  tank: ["Tank", "Tanque"],
  temporary: ["Temporary", "Temporário"],
  unique: ["Unique", "Único"],
  vision: ["Vision", "Visão"],
  weaponmaster: ["Weaponmaster", "Mestre de Armas"],
};
const keywordByLabel = new Map(
  Object.entries(keywordNames).flatMap(([id, labels]) =>
    labels.map((label) => [label.toLowerCase(), id] as const),
  ),
);
const symbols = new Set([
  "might",
  "exhaust",
  ...["body", "calm", "chaos", "fury", "mind", "order", "rainbow"].map(
    (domain) => `rune_${domain}`,
  ),
]);
/** Versioned copies of official Riot glyphs in the assets project. */
const glyphBase = "https://cdn.tcg.online/public/riftbound/icons/v1/";

/** Parse source tokens, never generated HTML. Unknown text and whitespace round-trip unchanged. */
export function parseRiftboundRulesText(text: string, locale = "en-US"): RiftboundRulesPart[] {
  const parts: RiftboundRulesPart[] = [];
  const pushText = (value: string) => {
    if (!value) return;
    const last = parts.at(-1);
    if (last?.kind === "text") last.text += value;
    else parts.push({ kind: "text", text: value });
  };
  let offset = 0;
  for (const match of text.matchAll(/:rb_([a-z0-9_]+):|(?<!\[)\[([^[\]\n]+)\](?!\])/gi)) {
    pushText(text.slice(offset, match.index));
    const raw = match[0];
    const symbol = match[1]?.toLowerCase();
    const label = match[2]?.trim();
    const keyword = label && keywordByLabel.get(label.replace(/\s+\d+$/, "").toLowerCase());
    if (label === ">" || label === ">>" || label === "NO TEXT") {
      const previous = parts.at(-1);
      if (label === ">" && previous?.kind === "keyword") previous.chevron = true;
      parts.push({
        kind: "control",
        raw,
        control: label === ">" ? "badge-end" : label === ">>" ? "ability-group" : "no-text",
      });
    } else if (symbol && symbols.has(symbol)) {
      parts.push({
        kind: "symbol",
        raw,
        symbol,
        imageUrl: `${glyphBase}${symbol}.svg`,
        label: formatRiftboundText(`:rb_${symbol}:`, locale).slice(1, -1),
      });
    } else if (symbol && /^energy_\d+$/.test(symbol)) {
      // Energy uses a numbered frame for every amount; no per-number images.
      // Keep digits as a string so large values never round or overflow Number.
      parts.push({
        kind: "energy",
        raw,
        amount: symbol.slice("energy_".length),
        label: formatRiftboundText(`:rb_${symbol}:`, locale).slice(1, -1),
      });
    } else if (keyword && label) {
      parts.push({
        kind: "keyword",
        raw,
        keyword,
        label,
        tone: keyword === "action" || keyword === "reaction" ? keyword : "keyword",
      });
    } else pushText(raw);
    offset = match.index + raw.length;
  }
  pushText(text.slice(offset));
  return parts;
}
