import { strict as assert } from "node:assert";
import test from "node:test";
import { changes, sections, tournamentSections } from "./check-sections.mjs";

const page = "01-game-concepts";
const html =
  '<article><h1 id="cr1">Intro</h1><h2 id="cr1.0">Terms</h2><div class="rule" id="cr1.0.1">1<img alt="{r}" /></div></article>';

test("only article content changes are reported and icon semantics survive", () => {
  const base = sections(page, html);
  assert.deepEqual(changes(base, sections(page, "<nav>new</nav>" + html)), []);
  assert.deepEqual(changes(base, sections(page, html.replace("{r}", "{p}"))), ["1.0"]);
  assert.deepEqual(changes(base, {}), ["1.0"]);
});

test("rejects partial, incorrect and duplicate sections", () => {
  for (const broken of [
    "<article>loading</article>",
    html.replace("</article>", ""),
    html.replace("cr1.0", "cr2.0"),
    html.replace("</article>", '<h2 id="cr1.0">Again</h2></article>'),
    html.replace('class="rule"', 'class="other"'),
  ]) {
    assert.throws(() => sections(page, broken));
  }
});

test("tracks tournament changes separately from site navigation, including policy links", () => {
  const page = "07-constructed-formats";
  const article =
    '<article><h1 id="trp7">Formats</h1><p><a href="https://example.test/a">Legality</a></p>' +
    '<h2 id="trp7.3">Blitz</h2><p>One per card</p><h2 id="trp7.4">Silver Age</h2><p>Two</p></article>';
  const before = tournamentSections(page, article);
  assert.deepEqual(tournamentSections(page, "<nav>Changed</nav>" + article), before);
  assert.deepEqual(changes(before, tournamentSections(page, article.replace("One", "Two"))), [
    "trp7.3",
  ]);
  assert.deepEqual(
    changes(before, tournamentSections(page, article.replace(".test/a", ".test/b"))),
    ["trp.07-constructed-formats"],
  );
  assert.throws(() => tournamentSections(page, article.replace("trp7.4", "trp7.3")));
  assert.throws(() => tournamentSections(page, article.replace("trp7.4", "trp8.4")));
  assert.throws(() => tournamentSections(page, article.replace("</article>", "")));
  assert.throws(() =>
    tournamentSections("preface", '<article><h1 id="preface">Start</h1></article>'),
  );
});
