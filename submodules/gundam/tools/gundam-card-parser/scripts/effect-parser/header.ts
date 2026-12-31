import type {
  AttributeFilter,
  CardColor,
  EffectCondition,
  EffectCost,
  EffectTiming,
} from "@tcg/gundam-types";
import { CARD_COLORS } from "./helpers.ts";
import { parseTargetFilter } from "./target-filter.ts";

// ─────────────────────────────────────────────────────────────────────────────
// Timing label map
// ─────────────────────────────────────────────────────────────────────────────

type ContinuousHeaderCondition = Extract<EffectCondition, { type: "duringPair" | "duringLink" }>;
type ContinuousHeaderConditionType = ContinuousHeaderCondition["type"];
type HeaderLabel = EffectTiming | ContinuousHeaderConditionType | "OncePerTurn" | "Pilot";

export const TIMING_LABEL_MAP: Record<string, HeaderLabel> = {
  burst: "burst",
  deploy: "deploy",
  attack: "attack",
  "when paired": "whenPaired",
  "during pair": "duringPair",
  "when linked": "whenLinked",
  "during link": "duringLink",
  destroyed: "destroyed",
  main: "main",
  action: "action",
  activate·main: "activate:main",
  activate·action: "activate:action",
  "once per turn": "OncePerTurn",
  pilot: "Pilot",
};

// ─────────────────────────────────────────────────────────────────────────────
// ParsedHeader interface
// ─────────────────────────────────────────────────────────────────────────────

export interface ParsedHeader {
  timings: EffectTiming[];
  conditions: EffectCondition[];
  oncePerTurn: boolean;
  developmentCount: number | undefined;
  cost: EffectCost | undefined;
  pilotName: string | undefined;
  /** Pilot color/trait restriction from composite brackets, e.g. 【During Pair·Red Pilot】 */
  pilotQualifier:
    | {
        color?: CardColor;
        hasTrait?: string;
        maxLevel?: number;
        minLevel?: number;
        filter?: AttributeFilter;
      }
    | undefined;
  /** remaining text after all 【...】 blocks */
  rest: string;
}

// ─────────────────────────────────────────────────────────────────────────────
// Header parser
// ─────────────────────────────────────────────────────────────────────────────

/** Extract all consecutive 【Keyword】 blocks from the front of a segment. */
export function parseHeader(segment: string): ParsedHeader {
  const timings: EffectTiming[] = [];
  const conditions: EffectCondition[] = [];
  let oncePerTurn = false;
  let developmentCount: number | undefined;
  let pilotName: string | undefined;
  let pilotQualifier:
    | {
        color?: CardColor;
        hasTrait?: string;
        maxLevel?: number;
        minLevel?: number;
        filter?: AttributeFilter;
      }
    | undefined;
  const cost: EffectCost = {};
  let hasCost = false;
  let pos = 0;
  let restOverride: string | undefined;

  while (pos < segment.length) {
    const bracketStart = segment.indexOf("【", pos);
    if (bracketStart === -1) break;
    // Only absorb if the bracket is at the current leading position (ignoring spaces)
    if (segment.slice(pos, bracketStart).trim() !== "") break;
    const bracketEnd = segment.indexOf("】", bracketStart);
    if (bracketEnd === -1) break;
    const label = segment.slice(bracketStart + 1, bracketEnd).trim();

    // Pilot: capture the pilot name from the rest of the segment
    if (label.toLowerCase() === "pilot") {
      const nameMatch = segment.slice(bracketEnd + 1).match(/^\s*\[([^\]]+)\]/);
      if (nameMatch) pilotName = nameMatch[1];
      pos = bracketEnd + 1;
      break;
    }

    const developmentMatch = label.match(/^(.+?)[·・･]Development\s+(\d+)$/i);
    const normalizedLabel = (developmentMatch?.[1]?.trim() ?? label).replace(/[・･]/g, "·");
    if (developmentMatch) {
      developmentCount = Number.parseInt(developmentMatch[2], 10);
    }
    const mapped = TIMING_LABEL_MAP[normalizedLabel.toLowerCase()];
    if (mapped === "OncePerTurn") {
      oncePerTurn = true;
    } else if (mapped === "Pilot") {
      // handled above
    } else if (mapped === "duringPair" || mapped === "duringLink") {
      conditions.push({ type: mapped });
    } else if (mapped) {
      timings.push(mapped);
    } else {
      // Try composite: "During Pair·Red Pilot" / "When Paired·(White Base Team) Pilot"
      // Also handles level qualifiers like "During Pair·Lv.3 or Lower Pilot"
      const compositeM = label.match(/^([\w\s]+)·([\w\s()/. -]+)\s+pilot$/i);
      if (compositeM) {
        const baseLabel = compositeM[1].trim().toLowerCase();
        const qualifierText = compositeM[2].trim();
        const baseMapped = TIMING_LABEL_MAP[baseLabel];
        if (baseMapped && baseMapped !== "OncePerTurn" && baseMapped !== "Pilot") {
          if (baseMapped === "duringPair" || baseMapped === "duringLink") {
            conditions.push({ type: baseMapped });
          } else {
            timings.push(baseMapped);
          }
          // Qualifier: "(Trait Name)" | color word | "Lv.X or Lower/Higher"
          const traitM = qualifierText.match(/^\(([^)]+)\)$/);
          const traitAlternatives = Array.from(qualifierText.matchAll(/\(([^)]+)\)/g)).map((m) =>
            m[1].toLowerCase(),
          );
          if (traitAlternatives.length > 1 && qualifierText.includes("/")) {
            pilotQualifier = {
              filter: {
                attribute: "or",
                filters: traitAlternatives.map((value) => ({
                  attribute: "trait" as const,
                  comparison: "includes" as const,
                  value,
                })),
              },
            };
          } else if (traitM) {
            pilotQualifier = { hasTrait: traitM[1].toLowerCase() };
          } else {
            const lvQualM = qualifierText.match(/Lv\.?\s*(\d+)\s+or\s+(lower|higher)/i);
            if (lvQualM) {
              const lvNum = parseInt(lvQualM[1]);
              pilotQualifier =
                lvQualM[2].toLowerCase() === "lower" ? { maxLevel: lvNum } : { minLevel: lvNum };
            } else {
              const col = CARD_COLORS[qualifierText.toLowerCase()];
              if (col) pilotQualifier = { color: col };
            }
          }
        } else {
          break;
        }
      } else {
        // Unknown bracket — stop consuming header
        break;
      }
    }

    pos = bracketEnd + 1;

    // After the bracket check for cost symbols: ②, ①, etc., then ：
    const afterBracket = segment.slice(pos);
    const exileFromTrashMatch = afterBracket.match(
      /^(?:([①②③④⑤⑥]+),\s*)?Exile\s+(\d+)\s+(?:(\([^)]+\)|blue|green|red|white|purple)\s+)?(?:(Unit|Pilot|Command|Base)\s+)?cards?\s+(?:from|in) your trash(?: from the game)?[：:]\s*/i,
    );
    if (exileFromTrashMatch) {
      const resourceSymbols = exileFromTrashMatch[1];
      const qualifier = exileFromTrashMatch[3];
      const cardType = exileFromTrashMatch[4]?.toLowerCase() as
        | "unit"
        | "pilot"
        | "command"
        | "base"
        | undefined;
      cost.exileFromTrash = {
        owner: "friendly",
        zone: "trash",
        ...(cardType ? { cardType } : {}),
        count: Number.parseInt(exileFromTrashMatch[2], 10),
        ...(qualifier
          ? {
              attributeFilters: [
                qualifier.startsWith("(")
                  ? {
                      attribute: "trait",
                      comparison: "includes",
                      value: qualifier.slice(1, -1).toLowerCase(),
                    }
                  : {
                      attribute: "color",
                      comparison: "eq",
                      value: CARD_COLORS[qualifier.toLowerCase()],
                    },
              ],
            }
          : {}),
      };
      if (resourceSymbols) {
        cost.payResources = Array.from(resourceSymbols).reduce(
          (sum, symbol) => sum + ({ "①": 1, "②": 2, "③": 3, "④": 4, "⑤": 5, "⑥": 6 }[symbol] ?? 0),
          0,
        );
      }
      hasCost = true;
      pos += exileFromTrashMatch[0].length;
      break;
    }
    const restTargetMatch = afterBracket.match(/^(?:([①②③④⑤⑥]+),\s*)?[Rr]est\s+(.+?)[：:]\s*/);
    if (restTargetMatch && !/^[Rr]est this (?:Base|Card|Unit)[：:]/.test(afterBracket)) {
      if (restTargetMatch[1]) {
        const circleDigits: Record<string, number> = {
          "①": 1,
          "②": 2,
          "③": 3,
          "④": 4,
          "⑤": 5,
          "⑥": 6,
        };
        cost.payResources = Array.from(restTargetMatch[1]).reduce(
          (total, digit) => total + (circleDigits[digit] ?? 0),
          0,
        );
      }
      cost.restTarget = {
        ...parseTargetFilter(restTargetMatch[2]),
        state: "active",
      };
      hasCost = true;
      pos += restTargetMatch[0].length;
      break;
    }
    const compoundCostMatch = afterBracket.match(/^([①②③④⑤⑥]+),\s*(.+?)[：:]\s*/);
    if (compoundCostMatch) {
      const circleDigits: Record<string, number> = {
        "①": 1,
        "②": 2,
        "③": 3,
        "④": 4,
        "⑤": 5,
        "⑥": 6,
      };
      cost.payResources = Array.from(compoundCostMatch[1]).reduce(
        (total, digit) => total + (circleDigits[digit] ?? 0),
        0,
      );
      hasCost = true;
      const returnSelfM = compoundCostMatch[2].match(
        /return this (?:Unit|card) to the (top|bottom) of its owner['’]s deck/i,
      );
      if (returnSelfM) {
        cost.returnSelfToDeck = returnSelfM[1].toLowerCase() as "top" | "bottom";
        restOverride = afterBracket.slice(compoundCostMatch[0].length).trim();
      } else {
        restOverride = `${compoundCostMatch[2].trim()}. ${afterBracket.slice(compoundCostMatch[0].length).trim()}`;
      }
      pos = segment.length;
      break;
    }
    const costMatch = afterBracket.match(/^([①②③④⑤⑥]*)：/);
    if (costMatch) {
      const circleDigits: Record<string, number> = {
        "①": 1,
        "②": 2,
        "③": 3,
        "④": 4,
        "⑤": 5,
        "⑥": 6,
      };
      let total = 0;
      for (const ch of costMatch[1]) total += circleDigits[ch] ?? 0;
      if (total > 0) {
        cost.payResources = total;
        hasCost = true;
      }
      pos += costMatch[0].length;
      break; // cost colon ends the header
    }

    // "Rest this Base：" or "Rest this Card："
    const restSelfMatch = segment.slice(pos).match(/^Rest this \w+[：:]/);
    if (restSelfMatch) {
      cost.restSelf = true;
      hasCost = true;
      pos += restSelfMatch[0].length;
      break;
    }

    const destroyTokens = segment.slice(pos).match(/^Destroy (\d+) friendly Unit tokens?[：:]/i);
    if (destroyTokens) {
      cost.destroyUnits = {
        count: Number.parseInt(destroyTokens[1], 10),
        filter: { owner: "friendly", cardType: "unit", isToken: true },
      };
      hasCost = true;
      pos += destroyTokens[0].length;
      break;
    }
    const destroyTeam = segment
      .slice(pos)
      .match(
        /^Destroy (\d+) of your \(([^)]+)\) Units with unique card names that are Lv\.(\d+) and this Unit[：:]/i,
      );
    if (destroyTeam) {
      cost.destroySelf = true;
      cost.destroyUnits = {
        count: Number.parseInt(destroyTeam[1], 10),
        uniqueNames: true,
        filter: {
          owner: "friendly",
          cardType: "unit",
          excludeSource: true,
          attributeFilters: [
            { attribute: "trait", comparison: "includes", value: destroyTeam[2].toLowerCase() },
            { attribute: "level", comparison: "eq", value: Number.parseInt(destroyTeam[3], 10) },
          ],
        },
      };
      hasCost = true;
      pos += destroyTeam[0].length;
      break;
    }

    // "Destroy this Unit：" or "Destroy this card："
    const destroySelfMatch = segment.slice(pos).match(/^Destroy this (?:Unit|card)[：:]/i);
    if (destroySelfMatch) {
      cost.destroySelf = true;
      hasCost = true;
      pos += destroySelfMatch[0].length;
      break;
    }
  }

  // Also handle "Main/Action" with a slash between two bracket groups already parsed
  // e.g. "【Main】/【Action】" — absorb the slash + second bracket
  const afterTimings = segment.slice(pos);
  const slashBracket = afterTimings.match(/^\/【(\w+)】/);
  if (slashBracket) {
    const extra = TIMING_LABEL_MAP[slashBracket[1].toLowerCase()];
    if (extra && extra !== "OncePerTurn" && extra !== "Pilot") {
      if (extra === "duringPair" || extra === "duringLink") {
        conditions.push({ type: extra });
      } else {
        timings.push(extra);
      }
    }
    pos += slashBracket[0].length;
  }

  return {
    timings,
    conditions,
    oncePerTurn,
    developmentCount,
    cost: hasCost ? cost : undefined,
    pilotName,
    pilotQualifier,
    rest: restOverride ?? segment.slice(pos).trim(),
  };
}
