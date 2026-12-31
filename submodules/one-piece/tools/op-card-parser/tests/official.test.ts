import { expect, test } from "vite-plus/test";
import { reviewOfficialPrinting } from "../src/errata.ts";
import { normalize } from "../src/normalizer.ts";
import { readPrintings, readSeries } from "../src/scrapers/official.ts";

const selection = `<select id="series"><option value="">All</option>
<option value="123" selected>Draft [ST-99]</option></select>`;
const series = { id: "123", name: "Draft [ST-99]" };
const printing = `<dl class="modalCol" id="ST99-001_p2">
  <dt><div class="infoCol"><span>ST99-001</span><span>R</span><span>CHARACTER</span></div>
  <div class="cardName">Test &amp; Friend</div></dt>
  <dd><div class="frontCol"><img data-src="../images/cardlist/card/ST99-001_p2.png?123"></div>
  <div class="backCol">
    <div class="cost"><h3>Cost</h3>1</div><div class="attribute"><i>Strike</i></div>
    <div class="color">Red/Blue</div><div class="block"><h3>Block</h3>5</div><div class="counter">1000</div><div class="power">-</div>
    <div class="feature">Animal</div><div class="text">[On Play] Draw 1 card.<br>[Blocker]</div>
    <div class="trigger"><h3>Trigger</h3>[Trigger] Draw 1 card.</div>
  </div></dd></dl>`;

test("discovers products and preserves printed identity, zero power and separate Trigger", () => {
  expect(readSeries(selection)).toEqual([series]);
  const [raw] = readPrintings(selection + printing, series);
  expect(raw?.block_icon).toBe("5");
  expect(normalize(raw!)).toMatchObject({
    id: "ST99-001",
    name: "Test & Friend",
    color: ["red", "blue"],
    power: 0,
    cost: 1,
    counter: 1000,
    attribute: "strike",
    trigger: "Draw 1 card.",
    i18n: { en: { effect: "[On Play] Draw 1 card.\n[Blocker]" } },
    printings: [
      {
        artId: "ST99-001_p2",
        imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/ST99-001_p2.png",
      },
    ],
  });
});

test("an Event with dash cost costs zero and has no power", () => {
  const [raw] = readPrintings(
    selection + printing.replace("CHARACTER", "EVENT").replace("</h3>1", "</h3>-"),
    series,
  );
  const card = normalize(raw!);
  expect(card).toMatchObject({ cardType: "event", cost: 0 });
  expect(card).not.toHaveProperty("power");
});

test("rejects incomplete or redirected series and duplicate printings", () => {
  expect(() => readSeries("<html/>")).toThrow("Missing");
  expect(() => readPrintings(selection, series)).toThrow("Empty");
  expect(() => readPrintings(selection + printing, { ...series, id: "321" })).toThrow("Expected");
  expect(() => readPrintings(selection + printing + printing, series)).toThrow("duplicate");
  expect(() => readPrintings(selection + printing.replace('class="power"', ""), series)).toThrow(
    "Missing power",
  );
});

test("review covers both printed and corrected Jugon text on every illustration", () => {
  const [sample] = readPrintings(selection + printing, series);
  const old = "[Your Turn] This Character gains +1000 power for every [Kung Fu Jugon].";
  const updated = old.replace("every", "each of your");
  for (const image of ["OP18-005", "OP18-005_p1"]) {
    const raw = {
      ...sample!,
      set_id: "OP18",
      card_set_id: "OP18-005",
      card_image_id: image,
      card_name: "Kung Fu Jugon",
      card_text: old,
    };
    const reviewed = reviewOfficialPrinting(raw);
    expect(normalize(reviewed).i18n.en.effect).toBe(updated);
    expect(reviewed.card_image_id).toBe(image);
    expect(reviewOfficialPrinting(reviewed)).toEqual(reviewed);
    expect(raw.card_text).toBe(old);
    expect(() => reviewOfficialPrinting({ ...raw, card_name: "Otama" })).toThrow(image);
    expect(() => reviewOfficialPrinting({ ...raw, card_text: updated + " Draw 1 card." })).toThrow(
      image,
    );
    const unrelated = { ...raw, card_set_id: "OP04-005" };
    expect(reviewOfficialPrinting(unrelated)).toBe(unrelated);
  }
});

test("older errata keep Law out of Warlords searches and count either field for Otama", () => {
  const [sample] = readPrintings(selection + printing, series);
  const law = reviewOfficialPrinting({
    ...sample!,
    card_set_id: "OP14-009",
    card_name: "Trafalgar Law",
    sub_types: "The Seven Warlords of the Sea/Supernovas/Heart Pirates",
  });
  expect(normalize(law).traits).toEqual(["Supernovas", "Heart Pirates"]);
  const otama = reviewOfficialPrinting({
    ...sample!,
    card_set_id: "OP16-081",
    card_name: "Otama",
    card_text:
      "[Activate: Main] You may rest this Character: If you have a Character with a cost of 8 or more, give up to 1 of your opponent's Characters −2000 power during this turn.",
  });
  expect(otama.card_text).toContain("If there is a Character");
  expect(reviewOfficialPrinting(otama)).toEqual(otama);
  expect(reviewOfficialPrinting(law)).toEqual(law);
});
