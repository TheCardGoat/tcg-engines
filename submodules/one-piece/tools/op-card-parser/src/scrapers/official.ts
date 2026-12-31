import { load } from "cheerio";
import type { RawOPCard, RawSet } from "../types/scraper.ts";

export const officialList = "https://en.onepiece-cardgame.com/cardlist/";
export const asiaList = "https://asia-en.onepiece-cardgame.com/cardlist/";
export const regionalSeries = [
  { id: "556901", name: "Promotion card (Asia)" },
  { id: "556801", name: "Limited Product Card (Asia)" },
];
export function cardListForSeries(seriesId: string): string {
  return regionalSeries.some((s) => s.id === seriesId) ? asiaList : officialList;
}

export function readSeries(html: string): RawSet[] {
  const $ = load(html);
  const series = $("#series option[value]")
    .toArray()
    .flatMap((element) => {
      const id = $(element).attr("value");
      if (!id) return [];
      if (!/^\d+$/.test(id)) throw new Error(`Invalid Bandai series ${id}`);
      return [
        {
          id,
          name: $(element)
            .text()
            .replace(/<br[^>]*>/gi, " ")
            .trim(),
        },
      ];
    });
  if (!series.length || new Set(series.map((set) => set.id)).size !== series.length) {
    throw new Error("Missing or duplicate Bandai series");
  }
  return series;
}

export function readPrintings(html: string, series: RawSet): RawOPCard[] {
  const $ = load(html);
  if ($("#series option[selected]").attr("value") !== series.id) {
    throw new Error(`Expected Bandai series ${series.id}`);
  }
  const seen = new Set<string>();
  const base = cardListForSeries(series.id);
  const printings = $("dl.modalCol")
    .toArray()
    .filter((element) => base === officialList || $(element).attr("id")?.startsWith("P-"))
    .map((element) => {
      const row = $(element);
      const printing = row.attr("id") ?? "";
      const [id, rarity, type] = row
        .find(".infoCol span")
        .toArray()
        .map((span) => $(span).text().trim());
      const name = row.find(".cardName").text().trim();
      const image = row.find(".frontCol img").first().attr("data-src");
      if (
        !id ||
        !/^[A-Z]+\d*-\d+$/.test(id) ||
        !(printing === id || printing.startsWith(id + "_")) ||
        !/^[\w-]+$/.test(printing) ||
        seen.has(printing) ||
        !rarity ||
        !type ||
        !name ||
        !image
      ) {
        throw new Error(
          `Invalid or duplicate Bandai printing ${printing} (${id}, ${rarity}, ${type}) in ${series.id}`,
        );
      }
      seen.add(printing);
      const url = new URL(image, base);
      if (
        url.origin !== new URL(base).origin ||
        !url.pathname.startsWith("/images/cardlist/card/")
      ) {
        throw new Error(`Unexpected image source for ${printing}`);
      }
      const field = (key: string, optional = false) => {
        const box = row.find(`.backCol .${key}`).clone();
        if (!optional && box.length !== 1) throw new Error(`Missing ${key} for ${printing}`);
        box.find("h3").remove();
        box.find("br").replaceWith("\n");
        const value = box.text().trim();
        // Bandai uses a dash for a printed zero as well as inapplicable stats.
        if (value === "-" && key === "power" && type === "CHARACTER") return "0";
        if (value === "-" && key === "cost" && type === "EVENT") return "0";
        return value === "-" ? "" : value;
      };
      const block = field("block");
      if (!/^(?:X|[1-9]\d*)$/.test(block) && !(id === "OP15-096" && !block))
        throw new Error(`Invalid block icon for ${printing}`);
      const counter = field("counter");
      if (counter && !/^\+?\d+$/.test(counter)) throw new Error(`Invalid counter for ${printing}`);
      const leader = type === "LEADER";
      const attribute = row
        .find(".attribute i")
        .toArray()
        .map((item) => $(item).text().trim())
        .join("/");
      return {
        card_set_id: id,
        block_icon: block,
        set_id: id.split("-")[0]!,
        set_name: series.name,
        card_name: name,
        card_type: type,
        rarity: rarity === "SP CARD" ? "SP" : rarity,
        card_color: field("color"),
        life: leader ? field("cost") : null,
        card_cost: leader ? null : field("cost"),
        card_power: field("power") || null,
        counter_amount: counter ? Number(counter) : null,
        attribute: attribute && attribute !== "-" ? attribute : null,
        sub_types: field("feature"),
        card_text: [field("text"), field("trigger", true)].filter(Boolean).join("\n"),
        card_image_id: printing,
        card_image: url.origin + url.pathname,
      };
    });
  if (!printings.length) throw new Error(`Empty Bandai series ${series.id}`);
  return printings;
}
