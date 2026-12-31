import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { parseArgs } from "node:util";

const pages = [
  "01-game-concepts",
  "02-object-properties",
  "03-zones",
  "04-game-structure",
  "05-layers-cards-abilities",
  "06-effects",
  "07-combat",
  "08-keywords",
  "09-additional-rules",
  "glossary",
];
const tournamentPages = [
  "preface",
  "01-tournament-information",
  "02-roles-and-responsibilities",
  "03-tournament-logistics",
  "04-tournament-materials",
  "05-gameplay-logistics",
  "06-behavior-and-conduct",
  "07-constructed-formats",
  "08-limited-formats",
  "09-special-formats",
  "appendix",
];

function digest(source) {
  // Icon alt text carries cost and power symbols. Site navigation, markup and
  // tracking attributes must not create spurious changes.
  const text = source
    .replace(/<img\b[^>]*\balt="([^"]*)"[^>]*>/giu, "$1")
    .replace(/<[^>]+>/gu, " ")
    .replace(/\s+/gu, " ")
    .trim();
  if (!text) throw new Error("Missing rule text");
  return createHash("sha256").update(text).digest("hex");
}

export function sections(page, html) {
  const chapter = page === "glossary" ? "glossary" : `cr${Number(page.slice(0, 2))}`;
  const start = html.indexOf(`<h1 id="${chapter}"`);
  const end = html.indexOf("</article>", start);
  if (start < 0 || end < 0) throw new Error(`Invalid rules article for ${page}`);
  const body = html.slice(start, end);
  if (page === "glossary") {
    const terms = body.match(/<p><strong>/gu)?.length ?? 0;
    if (terms < 250) throw new Error("Incomplete glossary");
    return { glossary: { count: terms, sha256: digest(body) } };
  }
  const headers = [...body.matchAll(/<h2 id="cr(\d+\.\d+)"/gu)];
  if (!headers.length) throw new Error(`Missing sections for ${page}`);
  const entries = {};
  for (const [index, header] of headers.entries()) {
    const key = header[1];
    if (!key.startsWith(chapter.slice(2) + ".") || Object.hasOwn(entries, key)) {
      throw new Error(`Unexpected section ${key} in ${page}`);
    }
    const section = body.slice(header.index, headers[index + 1]?.index);
    const count = section.match(/<div class="(?:sub)?rule" id="cr/gu)?.length ?? 0;
    // These three General headings have no numbered rules.
    if (!count && !(["5.0", "6.0", "9.0"].includes(key) && /<\/h2>\s*$/.test(section)))
      throw new Error(`Empty rule section ${key}`);
    entries[key] = { count, sha256: digest(section) };
  }
  return entries;
}

// Tournament policy changes separately from the CR. Retain the section
// labels and hashes, including annotations and the current policy link.
export function tournamentSections(page, html) {
  const article = /<article\b[^>]*>([\s\S]*?)<\/article>/u.exec(html)?.[1];
  const prefix = page === "appendix" ? "A" : String(Number(page.slice(0, 2)));
  const start =
    page === "appendix"
      ? "<h1>Appendix</h1>"
      : page === "preface"
        ? '<h1 id="preface"'
        : `<h1 id="trp${prefix}"`;
  if (!article?.includes(start)) throw new Error(`Invalid tournament policy article for ${page}`);
  const result = {};
  if (page === "preface") {
    const links = [...html.matchAll(/href="((?:\d\d-[\w-]+|appendix))\/"/gu)].map((m) => m[1]);
    const chapters = [...new Set(links)].sort();
    if (chapters.join() !== tournamentPages.slice(1).sort().join())
      throw new Error("Tournament policy chapter list changed");
    result["trp.toc"] = { count: chapters.length, sha256: digest(chapters.join("\n")) };
  }
  const headers = [...article.matchAll(/<h2 id="trp([^"]+)"/gu)];
  if (page !== "preface" && !headers.length)
    throw new Error(`Missing tournament sections for ${page}`);
  function record(key, body) {
    if (Object.hasOwn(result, key)) throw new Error("Duplicate tournament policy section " + key);
    const count = body.match(/<(?:p|li|td|th)\b/gu)?.length ?? 0;
    const text = body.replace(/<a\b[^>]*href="(https?:\/\/[^"]+)"[^>]*>/gu, " $1 ");
    result[key] = { count, sha256: digest(text) };
  }
  record("trp." + page, article.slice(0, headers[0]?.index));
  for (const [index, header] of headers.entries()) {
    const key = header[1];
    if (!key.startsWith(prefix + "."))
      throw new Error(`Unexpected tournament section ${key} in ${page}`);
    record("trp" + key, article.slice(header.index, headers[index + 1]?.index));
  }
  return result;
}

export function changes(previous, next) {
  return [...new Set([...Object.keys(previous), ...Object.keys(next)])].filter(
    (key) =>
      previous[key]?.sha256 !== next[key]?.sha256 || previous[key]?.count !== next[key]?.count,
  );
}

if (import.meta.main) {
  const { values } = parseArgs({
    options: {
      dir: { type: "string" },
      write: { type: "boolean" },
      tournament: { type: "boolean" },
    },
  });
  const result = {};
  const { tournament } = values;
  const baseline = new URL(
    tournament ? "../indexes/tournament-sections.json" : "../indexes/comprehensive-sections.json",
    import.meta.url,
  );
  for (const page of tournament ? tournamentPages : pages) {
    const url = tournament
      ? `https://rules.fabtcg.com/en/trp/${page === "preface" ? "" : page + "/"}`
      : `https://rules.fabtcg.com/en/cr/${page}/`;
    let html;
    if (values.dir) {
      html = await readFile(join(values.dir, (tournament ? "trp-" : "") + page + ".html"), "utf8");
    } else {
      const response = await fetch(url, { signal: AbortSignal.timeout(30000) });
      if (!response.ok) throw new Error(`${url} returned ${response.status}`);
      html = await response.text();
    }
    Object.assign(result, tournament ? tournamentSections(page, html) : sections(page, html));
  }
  const previous = JSON.parse(
    await readFile(baseline, "utf8").catch((error) => {
      if (error.code === "ENOENT" && values.write) return "{}";
      throw error;
    }),
  );
  const changed = changes(previous, result);
  console.log(JSON.stringify({ sections: Object.keys(result).length, changed }));
  if (values.write) await writeFile(baseline, JSON.stringify(result, null, 2) + "\n");
  else if (changed.length) process.exitCode = 1;
}
